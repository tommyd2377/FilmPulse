-- Existing profiles receive an empty optional bio.
alter table film_social.profiles add column bio text not null default '' check (char_length(bio) <= 150);

create or replace function film_social.person(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('handle', p.handle, 'name', p.name, 'bio', p.bio,
    'avatarUrl', case when photo.version is not null then '/api/social/avatar/' || p.handle || '?v=' || photo.version::text end,
    'followers', (select count(*) from film_social.follows f where f.followed = p.user_id),
    'following', (select count(*) from film_social.follows f where f.follower = p.user_id))
  from film_social.profiles p
  left join film_social.profile_photos photo on photo.user_id = p.user_id
  where p.user_id = p_id
    and not exists(select 1 from film_social.hidden_profiles h where h.user_id = p.user_id);
$$;

-- A separate entry point prevents a pre-migration database from silently
-- ignoring a bio, and keeps profile and bio updates in one transaction.
create function public.filmpulse_profile_bio(p_action text, p_uid uuid default null, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_result jsonb;
  v_bio text;
begin
  if p_uid is null then
    raise exception 'Please sign in to continue.' using errcode = 'P0401';
  end if;
  if p_action <> 'profile' or not (p_args ? 'bio') or jsonb_typeof(p_args->'bio') <> 'string' then
    raise exception 'Enter a bio up to 150 characters.' using errcode = 'P0400';
  end if;
  v_bio := replace(replace(p_args->>'bio', E'\r\n', E'\n'), E'\r', E'\n');
  if char_length(v_bio) > 150 then
    raise exception 'Enter a bio up to 150 characters.' using errcode = 'P0400';
  end if;

  v_result := public.filmpulse_social(p_action, p_uid, p_args);
  update film_social.profiles set bio = v_bio where user_id = p_uid;
  return v_result || jsonb_build_object('viewer', film_social.person(p_uid));
end;
$$;
revoke all on function public.filmpulse_profile_bio(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_profile_bio(text, uuid, jsonb) to service_role;
