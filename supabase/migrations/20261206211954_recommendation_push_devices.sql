-- Device tokens are accessible only to the app server, never to clients.
create table film_social.push_devices (
  token text not null check (length(token) between 2 and 1024 and length(token) % 2 = 0 and token ~ '^[0-9a-f]+$'),
  environment text not null check (environment in ('sandbox', 'production')),
  user_id uuid not null references film_social.profiles(user_id) on delete cascade,
  registration_id uuid not null default gen_random_uuid(),
  updated_at timestamptz not null default now(),
  primary key (token, environment)
);
create index film_social_push_devices_user on film_social.push_devices(user_id);
alter table film_social.push_devices enable row level security;
revoke all on film_social.push_devices from public, anon, authenticated;

create function public.filmpulse_push_devices(
  p_action text, p_uid uuid, p_args jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := lower(p_args->>'token');
  v_environment text := p_args->>'environment';
  v_target uuid;
begin
  if p_uid is null or not exists(select 1 from film_social.profiles where user_id = p_uid) then
    raise exception 'Please sign in to continue.' using errcode = 'P0401';
  end if;
  if p_action in ('register', 'unregister', 'disable') then
    if v_token is null or length(v_token) not between 2 and 1024 or length(v_token) % 2 <> 0
       or v_token !~ '^[0-9a-f]+$' or v_environment not in ('sandbox', 'production') or v_environment is null then
      raise exception 'Invalid device registration.' using errcode = 'P0400';
    end if;
    if p_action = 'register' then
      if exists(select 1 from film_social.hidden_profiles where user_id = p_uid) then
        raise exception 'This profile is unavailable.' using errcode = 'P0403';
      end if;
      insert into film_social.push_devices(token, environment, user_id)
        values(v_token, v_environment, p_uid)
        on conflict (token, environment) do update
          set user_id = excluded.user_id, registration_id = gen_random_uuid(), updated_at = now();
    elsif p_action = 'unregister' then
      delete from film_social.push_devices
        where token = v_token and environment = v_environment and user_id = p_uid;
    else
      if coalesce(p_args->>'registrationId', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         or jsonb_typeof(p_args->'invalidatedAt') is distinct from 'number'
         or coalesce(p_args->>'invalidatedAt', '') !~ '^[0-9]{1,13}$' then
        raise exception 'Invalid device registration.' using errcode = 'P0400';
      end if;
      delete from film_social.push_devices
        where token = v_token and environment = v_environment and user_id = p_uid
          and registration_id = (p_args->>'registrationId')::uuid
          and updated_at <= to_timestamp((p_args->>'invalidatedAt')::numeric / 1000);
    end if;
    return jsonb_build_object('message', 'Saved.');
  elsif p_action = 'targets' then
    select recipient.user_id into v_target
      from film_social.profiles recipient
      join film_social.recommendations r on r.recipient = recipient.user_id
      where recipient.handle = lower(p_args->>'handle')
        and r.sender = p_uid
        and r.media_type = p_args->>'mediaType'
        and r.media_id::text = p_args->>'mediaId'
        and film_social.visible(p_uid, recipient.user_id)
        and film_social.visible(recipient.user_id, p_uid)
        and exists(select 1 from film_social.follows f where f.follower = recipient.user_id and f.followed = p_uid)
      limit 1;
    if v_target is null then return jsonb_build_object('devices', '[]'::jsonb); end if;
    return jsonb_build_object(
      'recipientUserId', v_target,
      'devices', coalesce((select jsonb_agg(jsonb_build_object(
        'token', d.token, 'environment', d.environment, 'registrationId', d.registration_id
      ) order by d.updated_at desc) from (
        select token, environment, registration_id, updated_at
        from film_social.push_devices where user_id = v_target
        order by updated_at desc limit 10
      ) d), '[]'::jsonb)
    );
  end if;
  raise exception 'Unknown device action.' using errcode = 'P0400';
end;
$$;
revoke all on function public.filmpulse_push_devices(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_push_devices(text, uuid, jsonb) to service_role;
