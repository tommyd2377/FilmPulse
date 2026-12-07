-- Keep user-created relationships while expiring copied TMDB metadata.
-- Existing rows have no trustworthy fetch timestamp, so expire them immediately.
alter table film_social.films add column tmdb_cached_at timestamptz;
alter table film_social.recommendations add column tmdb_cached_at timestamptz;

create function film_social.stamp_tmdb_cache() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_setting('filmpulse.expiring_tmdb', true) is distinct from 'true' then
    new.tmdb_cached_at := now();
  end if;
  return new;
end;
$$;

create trigger film_tmdb_cache_stamp before insert or update of title, year, poster_url, overview, director, runtime, trailer_url, watch_url
on film_social.films for each row execute function film_social.stamp_tmdb_cache();
create trigger recommendation_tmdb_cache_stamp before insert or update of title, year, poster_url
on film_social.recommendations for each row execute function film_social.stamp_tmdb_cache();

create function film_social.expire_tmdb_cache() returns void
language plpgsql set search_path = '' as $$
begin
  perform set_config('filmpulse.expiring_tmdb', 'true', true);
  update film_social.films
  set title = 'Title unavailable', year = null, poster_url = null, overview = null,
      director = null, runtime = null, trailer_url = null, watch_url = null, tmdb_cached_at = null
  where tmdb_cached_at < now() - interval '5 months'
    or (tmdb_cached_at is null and (title <> 'Title unavailable' or year is not null or poster_url is not null or overview is not null or director is not null or runtime is not null or trailer_url is not null or watch_url is not null));
  update film_social.recommendations
  set title = 'Title unavailable', year = null, poster_url = null, tmdb_cached_at = null
  where tmdb_cached_at < now() - interval '5 months'
    or (tmdb_cached_at is null and (title <> 'Title unavailable' or year is not null or poster_url is not null));
  perform set_config('filmpulse.expiring_tmdb', 'false', true);
end;
$$;
revoke all on function film_social.stamp_tmdb_cache() from public, anon, authenticated;
revoke all on function film_social.expire_tmdb_cache() from public, anon, authenticated;

select film_social.expire_tmdb_cache();

create or replace function film_social.movie(p_id bigint) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'title', f.title, 'year', f.year, 'posterUrl', f.poster_url,
    'overview', f.overview, 'director', f.director, 'runtime', f.runtime, 'trailerUrl', f.trailer_url,
    'watchUrl', f.watch_url, 'tmdbExpired', f.tmdb_cached_at is null)
  from film_social.films f where f.id = p_id;
$$;

create function public.filmpulse_tmdb_cache(p_action text, p_uid uuid, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if p_action = 'top_films' then
    if jsonb_typeof(p_args->'handles') <> 'array' or jsonb_array_length(p_args->'handles') > 20 then
      raise exception 'Invalid profiles.' using errcode = 'P0400';
    end if;
    return jsonb_build_object('films', coalesce((select jsonb_agg(jsonb_build_object('handle', p.handle, 'id', f.id))
      from film_social.profiles p
      join film_social.lineup l on l.user_id = p.user_id and l.rank = 1
      join film_social.films f on f.id = l.film_id and f.tmdb_cached_at is null
      where p.handle in (select jsonb_array_elements_text(p_args->'handles'))
        and film_social.visible(p_uid, p.user_id)), '[]'::jsonb));
  elsif p_action = 'recommendation_refresh' then
    if p_uid is null then raise exception 'Please sign in.' using errcode = 'P0401'; end if;
    update film_social.recommendations r
    set title = p_args->'media'->>'title', year = (p_args->'media'->>'year')::integer,
        poster_url = p_args->'media'->>'posterUrl'
    where r.id = (p_args->>'id')::uuid and r.recipient = p_uid and r.tmdb_cached_at is null
      and r.media_id = (p_args->'media'->>'id')::bigint
      and r.media_type = p_args->'media'->>'mediaType'
      and film_social.visible(p_uid, r.sender);
    return '{}'::jsonb;
  end if;
  raise exception 'Unknown action.' using errcode = 'P0400';
end;
$$;
revoke all on function public.filmpulse_tmdb_cache(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_tmdb_cache(text, uuid, jsonb) to service_role;

-- Include expiry status without changing the recommendation or its note.
create or replace function public.filmpulse_recommendations(p_action text, p_uid uuid, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_target uuid; v_media jsonb; v_type text; v_id bigint; v_note text;
begin
  if p_uid is null or not exists(select 1 from film_social.profiles where user_id = p_uid) then
    raise exception 'Please sign in to continue.' using errcode='P0401';
  end if;
  if p_action = 'recipients' then
    return jsonb_build_object('people', coalesce((select jsonb_agg(film_social.person(q.follower) order by q.created_at desc) from (
      select f.follower, f.created_at from film_social.follows f
      where f.followed = p_uid and film_social.visible(p_uid, f.follower)
      order by f.created_at desc
    ) q), '[]'::jsonb));
  elsif p_action = 'inbox' then
    return jsonb_build_object('recommendations', coalesce((select jsonb_agg(
      jsonb_build_object(
        'id', q.id, 'sender', film_social.person(q.sender),
        'media', jsonb_build_object('id', q.media_id, 'mediaType', q.media_type, 'title', q.title, 'year', q.year, 'posterUrl', q.poster_url, 'tmdbExpired', q.tmdb_cached_at is null),
        'createdAt', q.created_at)
      || case when q.note is null then '{}'::jsonb else jsonb_build_object('note', q.note) end
      order by q.created_at desc, q.id desc) from (
      select r.* from film_social.recommendations r where r.recipient = p_uid and film_social.visible(p_uid, r.sender)
      order by r.created_at desc, r.id desc limit 100
    ) q), '[]'::jsonb));
  elsif p_action = 'send' then
    select user_id into v_target from film_social.profiles where handle = lower(p_args->>'handle');
    if v_target is null or v_target = p_uid or not film_social.visible(p_uid, v_target)
       or not exists(select 1 from film_social.follows where follower = v_target and followed = p_uid) then
      raise exception 'Recipient is unavailable.' using errcode='P0404';
    end if;
    v_media := p_args->'media'; v_type := v_media->>'mediaType';
    if v_type not in ('movie','tv') or coalesce(v_media->>'id','') !~ '^[0-9]{1,10}$'
       or length(trim(coalesce(v_media->>'title',''))) not between 1 and 200 then
      raise exception 'Title not found.' using errcode='P0400';
    end if;
    v_id := (v_media->>'id')::bigint;
    if v_id not between 1 and 2147483647 then raise exception 'Title not found.' using errcode='P0400'; end if;
    if p_args ? 'note' and jsonb_typeof(p_args->'note') <> 'string' then
      raise exception 'Enter a note up to 250 characters.' using errcode='P0400';
    end if;
    v_note := nullif(regexp_replace(
      replace(replace(p_args->>'note', E'\r\n', E'\n'), E'\r', E'\n'),
      '^[[:space:]]+|[[:space:]]+$', '', 'g'
    ), '');
    if char_length(v_note) > 250 then
      raise exception 'Enter a note up to 250 characters.' using errcode='P0400';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_uid::text, 0));
    if exists(select 1 from film_social.recommendations where sender = p_uid and recipient = v_target and media_type = v_type and media_id = v_id) then
      return jsonb_build_object('message', 'Already recommended.');
    end if;
    if (select count(*) from film_social.recommendations where sender = p_uid and created_at > now() - interval '1 day') >= 100 then
      raise exception 'Daily recommendation limit reached.' using errcode='P0429';
    end if;
    insert into film_social.recommendations(sender, recipient, media_type, media_id, title, year, poster_url, note)
      values(p_uid, v_target, v_type, v_id, v_media->>'title', (v_media->>'year')::integer, v_media->>'posterUrl', v_note);
    return jsonb_build_object('message', 'Recommendation sent.');
  end if;
  raise exception 'Unknown action.' using errcode='P0400';
end;
$$;
revoke all on function public.filmpulse_recommendations(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_recommendations(text, uuid, jsonb) to service_role;
