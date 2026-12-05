-- Photos remain in the private social schema and are removed with the profile.
create table film_social.profile_photos (
  user_id uuid primary key references film_social.profiles(user_id) on delete cascade,
  image bytea not null check (octet_length(image) between 1 and 524288),
  version uuid not null default gen_random_uuid()
);
alter table film_social.profile_photos enable row level security;
revoke all on film_social.profile_photos from public, anon, authenticated;

create or replace function film_social.person(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('handle', p.handle, 'name', p.name,
    'avatarUrl', case when photo.version is not null then '/api/social/avatar/' || p.handle || '?v=' || photo.version::text end,
    'followers', (select count(*) from film_social.follows f where f.followed = p.user_id),
    'following', (select count(*) from film_social.follows f where f.follower = p.user_id))
  from film_social.profiles p
  left join film_social.profile_photos photo on photo.user_id = p.user_id
  where p.user_id = p_id
    and not exists(select 1 from film_social.hidden_profiles h where h.user_id = p.user_id);
$$;

-- The application server authenticates the upload before passing its user ID.
create function public.filmpulse_profile_photo(p_action text, p_uid uuid default null, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_image bytea;
  v_target uuid;
begin
  if p_action = 'set' then
    if p_uid is null or not exists(select 1 from film_social.profiles where user_id = p_uid) then
      raise exception 'Create a profile to add a photo.' using errcode = 'P0401';
    end if;
    if not film_social.visible(p_uid, p_uid) then
      raise exception 'This profile is unavailable.' using errcode = 'P0403';
    end if;
    begin
      v_image := decode(p_args->>'image', 'base64');
    exception when others then
      raise exception 'Invalid photo.' using errcode = 'P0400';
    end;
    if v_image is null or octet_length(v_image) < 1 or octet_length(v_image) > 524288 then
      raise exception 'Invalid photo.' using errcode = 'P0400';
    end if;
    insert into film_social.profile_photos(user_id, image, version) values(p_uid, v_image, gen_random_uuid())
    on conflict (user_id) do update set image = excluded.image, version = excluded.version;
    return jsonb_build_object('viewer', film_social.person(p_uid));
  elsif p_action = 'guest_search' then
    return jsonb_build_object('viewer', null, 'people', coalesce((select jsonb_agg(
      jsonb_build_object('handle', q.handle, 'name', q.name,
        'avatarUrl', case when photo.version is not null then '/api/social/avatar/' || q.handle || '?v=' || photo.version::text end,
        'topFilmTitle', (select f.title from film_social.lineup l join film_social.films f on f.id = l.film_id where l.user_id = q.user_id and l.rank = 1))
      order by q.handle) from (
        select p.user_id, p.handle, p.name from film_social.profiles p
        where length(trim(coalesce(p_args->>'q', ''))) >= 1
          and (position(lower(left(trim(p_args->>'q'), 100)) in lower(p.handle)) > 0
            or position(lower(left(trim(p_args->>'q'), 100)) in lower(p.name)) > 0)
          and film_social.visible(null, p.user_id)
        order by p.handle limit 20
      ) q left join film_social.profile_photos photo on photo.user_id = q.user_id), '[]'::jsonb));
  elsif p_action = 'get' then
    select user_id into v_target from film_social.profiles where handle = lower(p_args->>'handle');
    if v_target is null or not film_social.visible(p_uid, v_target) then return null; end if;
    return (select jsonb_build_object('image', encode(image, 'base64')) from film_social.profile_photos where user_id = v_target);
  end if;
  raise exception 'Unknown photo action.' using errcode = 'P0400';
end;
$$;
revoke all on function public.filmpulse_profile_photo(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_profile_photo(text,uuid,jsonb) to service_role;
