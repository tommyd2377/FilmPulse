-- Existing recommendations are considered read. Future inserts default to unread.
alter table film_social.recommendations add column read_at timestamptz default now();
alter table film_social.recommendations alter column read_at drop default;

create function public.filmpulse_recommendation_status(
  p_action text, p_uid uuid, p_args jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if p_uid is null or not exists(select 1 from film_social.profiles where user_id = p_uid) then
    raise exception 'Please sign in to continue.' using errcode = 'P0401';
  end if;
  if exists(select 1 from film_social.hidden_profiles where user_id = p_uid) then
    raise exception 'This profile is unavailable.' using errcode = 'P0403';
  end if;

  if p_action = 'markRead' then
    if jsonb_typeof(p_args->'ids') is distinct from 'array' then
      raise exception 'Invalid recommendations.' using errcode = 'P0400';
    end if;
    if jsonb_array_length(p_args->'ids') > 100 then
      raise exception 'Invalid recommendations.' using errcode = 'P0400';
    end if;
    if exists (
      select 1 from jsonb_array_elements(p_args->'ids') id
      where jsonb_typeof(id) <> 'string'
         or (id #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ) then
      raise exception 'Invalid recommendations.' using errcode = 'P0400';
    end if;
    update film_social.recommendations r
      set read_at = now()
      where r.recipient = p_uid and r.read_at is null
        and film_social.visible(p_uid, r.sender)
        and r.id in (select (entry.value #>> '{}')::uuid from jsonb_array_elements(p_args->'ids') as entry(value));
  elsif p_action <> 'count' then
    raise exception 'Unknown recommendation action.' using errcode = 'P0400';
  end if;

  select count(*) into v_count from (
    select r.read_at from film_social.recommendations r
    where r.recipient = p_uid and film_social.visible(p_uid, r.sender)
    order by r.created_at desc, r.id desc limit 100
  ) visible where visible.read_at is null;
  return jsonb_build_object('unreadRecommendationCount', v_count);
end;
$$;
revoke all on function public.filmpulse_recommendation_status(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_recommendation_status(text, uuid, jsonb) to service_role;
