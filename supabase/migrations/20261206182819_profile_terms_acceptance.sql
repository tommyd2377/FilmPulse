-- The application enables this only after the owner approves the terms.
create table film_social.terms_acceptances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now()
);
alter table film_social.terms_acceptances enable row level security;
revoke all on film_social.terms_acceptances from public, anon, authenticated;

create function public.filmpulse_terms(p_action text, p_uid uuid default null, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_result jsonb;
  v_version text := p_args->>'version';
begin
  if p_uid is null then
    raise exception 'Please sign in to continue.' using errcode = 'P0401';
  end if;
  if p_action = 'status' then
    return jsonb_build_object('acceptedVersion',
      (select version from film_social.terms_acceptances where user_id = p_uid));
  end if;
  if p_action not in ('accept', 'createProfile') or v_version is null or length(v_version) not between 1 and 32 then
    raise exception 'Please accept the current FilmPulse terms to continue.' using errcode = 'P0400';
  end if;
  if p_action = 'createProfile' then
    if exists(select 1 from film_social.profiles where user_id = p_uid) then
      raise exception 'Profile already exists.' using errcode = 'P0409';
    end if;
    if p_args ? 'bio' then
      v_result := public.filmpulse_profile_bio('profile', p_uid, p_args);
    else
      v_result := public.filmpulse_social('profile', p_uid, p_args);
    end if;
  elsif not exists(select 1 from film_social.profiles where user_id = p_uid) then
    raise exception 'Create a profile to continue.' using errcode = 'P0403';
  end if;
  insert into film_social.terms_acceptances(user_id, version, accepted_at)
    values (p_uid, v_version, now())
    on conflict (user_id) do update set version = excluded.version, accepted_at = excluded.accepted_at
      where film_social.terms_acceptances.version is distinct from excluded.version;
  return coalesce(v_result, '{}'::jsonb);
end;
$$;
revoke all on function public.filmpulse_terms(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_terms(text, uuid, jsonb) to service_role;
