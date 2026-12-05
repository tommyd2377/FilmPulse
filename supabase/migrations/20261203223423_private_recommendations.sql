-- Private recommendations are accessible only through the authenticated application server.
create table film_social.recommendations (
  id uuid primary key default gen_random_uuid(),
  sender uuid not null references film_social.profiles(user_id) on delete cascade,
  recipient uuid not null references film_social.profiles(user_id) on delete cascade,
  media_type text not null check (media_type in ('movie', 'tv')),
  media_id bigint not null check (media_id between 1 and 2147483647),
  title text not null check (length(title) between 1 and 200),
  year integer, poster_url text,
  created_at timestamptz not null default now(),
  check (sender <> recipient),
  unique (sender, recipient, media_type, media_id)
);
create index film_social_recommendations_recipient_time on film_social.recommendations(recipient, created_at desc, id desc);
create index film_social_recommendations_sender_time on film_social.recommendations(sender, created_at desc);
alter table film_social.recommendations enable row level security;
revoke all on film_social.recommendations from public, anon, authenticated;

create function public.filmpulse_recommendations(p_action text, p_uid uuid, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_target uuid; v_media jsonb; v_type text; v_id bigint;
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
    return jsonb_build_object('recommendations', coalesce((select jsonb_agg(jsonb_build_object(
      'id', q.id, 'sender', film_social.person(q.sender),
      'media', jsonb_build_object('id', q.media_id, 'mediaType', q.media_type, 'title', q.title, 'year', q.year, 'posterUrl', q.poster_url),
      'createdAt', q.created_at) order by q.created_at desc, q.id desc) from (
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
    perform pg_advisory_xact_lock(hashtextextended(p_uid::text, 0));
    if exists(select 1 from film_social.recommendations where sender = p_uid and recipient = v_target and media_type = v_type and media_id = v_id) then
      return jsonb_build_object('message', 'Already recommended.');
    end if;
    if (select count(*) from film_social.recommendations where sender = p_uid and created_at > now() - interval '1 day') >= 100 then
      raise exception 'Daily recommendation limit reached.' using errcode='P0429';
    end if;
    insert into film_social.recommendations(sender, recipient, media_type, media_id, title, year, poster_url)
      values(p_uid, v_target, v_type, v_id, v_media->>'title', (v_media->>'year')::integer, v_media->>'posterUrl');
    return jsonb_build_object('message', 'Recommendation sent.');
  end if;
  raise exception 'Unknown action.' using errcode='P0400';
end;
$$;
revoke all on function public.filmpulse_recommendations(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_recommendations(text, uuid, jsonb) to service_role;
