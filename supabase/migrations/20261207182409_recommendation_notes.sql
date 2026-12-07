-- Notes belong to the private recommendation, not the public title.
alter table film_social.recommendations
  add column note text check (note is null or char_length(note) between 1 and 250);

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
        'media', jsonb_build_object('id', q.media_id, 'mediaType', q.media_type, 'title', q.title, 'year', q.year, 'posterUrl', q.poster_url),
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
