-- Profile reports and visibility controls are reachable only by the application service.
create table film_social.profile_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references film_social.profiles(user_id) on delete cascade,
  target uuid not null references film_social.profiles(user_id) on delete cascade,
  status text not null default 'open' check (status in ('open','reviewed','resolved')),
  created_at timestamptz not null default now(), reviewed_at timestamptz,
  unique (reporter, target), check (reporter <> target)
);
create index film_social_profile_reports_status on film_social.profile_reports(status, created_at desc);
create table film_social.hidden_profiles (
  user_id uuid primary key references film_social.profiles(user_id) on delete cascade,
  hidden_at timestamptz not null default now()
);
alter table film_social.profile_reports enable row level security;
alter table film_social.hidden_profiles enable row level security;
revoke all on film_social.profile_reports, film_social.hidden_profiles from public, anon, authenticated;

-- All existing public profile, film comment, feed, search, and recommendation reads use this guard.
create or replace function film_social.visible(p_viewer uuid, p_target uuid) returns boolean
language sql stable set search_path = '' as $$
  select not exists (select 1 from film_social.hidden_profiles h where h.user_id = p_target)
    and (p_viewer is null or not exists (
      select 1 from film_social.blocks b
      where (b.blocker = p_viewer and b.blocked = p_target) or (b.blocker = p_target and b.blocked = p_viewer)
    ));
$$;

-- Do not surface a hidden person as an attribution embedded in another user's activity.
create or replace function film_social.person(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('handle', p.handle, 'name', p.name,
    'followers', (select count(*) from film_social.follows f where f.followed = p.user_id),
    'following', (select count(*) from film_social.follows f where f.follower = p.user_id))
  from film_social.profiles p where p.user_id = p_id
    and not exists(select 1 from film_social.hidden_profiles h where h.user_id=p.user_id);
$$;

create function public.filmpulse_profile_reports(p_action text, p_uid uuid default null, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_target uuid; v_report uuid; v_status text; v_count integer;
begin
  if p_action='state' then
    return jsonb_build_object('accountRestricted', exists(select 1 from film_social.hidden_profiles where user_id=p_uid));
  elsif p_action='report' then
    if not exists(select 1 from film_social.profiles where user_id=p_uid) then raise exception 'Please sign in to continue.' using errcode='P0401'; end if;
    select user_id into v_target from film_social.profiles where handle=lower(p_args->>'handle');
    if v_target is null or v_target=p_uid or not film_social.visible(p_uid,v_target) then raise exception 'Profile not found.' using errcode='P0404'; end if;
    insert into film_social.profile_reports(reporter,target) values(p_uid,v_target) on conflict do nothing;
    return jsonb_build_object('message','Profile reported. Thank you.');
  elsif p_action='list' then
    v_status := coalesce(p_args->>'status','open');
    if v_status not in ('open','reviewed','resolved') then raise exception 'Unknown report status.' using errcode='P0400'; end if;
    return coalesce((select jsonb_agg(jsonb_build_object('reportId',q.id,'reporter',film_social.person(q.reporter),'target',(select jsonb_build_object('handle',p.handle,'name',p.name) from film_social.profiles p where p.user_id=q.target),'targetId',q.target,'status',q.status,'reportedAt',q.created_at,'hidden',exists(select 1 from film_social.hidden_profiles h where h.user_id=q.target)) order by q.created_at desc) from (
      select * from film_social.profile_reports where status=v_status order by created_at desc limit 100
    ) q),'[]'::jsonb);
  elsif p_action in ('hide','restore') then
    v_target := (p_args->>'targetId')::uuid;
    if not exists(select 1 from film_social.profiles where user_id=v_target) then raise exception 'Profile not found.' using errcode='P0404'; end if;
    if p_action='hide' then insert into film_social.hidden_profiles(user_id) values(v_target) on conflict do nothing;
    else delete from film_social.hidden_profiles where user_id=v_target; end if;
    update film_social.profile_reports set status='resolved', reviewed_at=now() where target=v_target and status <> 'resolved';
    return jsonb_build_object('message','Saved.');
  elsif p_action='status' then
    v_report := (p_args->>'reportId')::uuid; v_status := p_args->>'status';
    if v_status not in ('open','reviewed','resolved') then raise exception 'Unknown report status.' using errcode='P0400'; end if;
    update film_social.profile_reports set status=v_status, reviewed_at=case when v_status='open' then null else now() end where id=v_report;
    get diagnostics v_count = row_count;
    if v_count=0 then raise exception 'Report not found.' using errcode='P0404'; end if;
    return jsonb_build_object('message','Saved.');
  end if;
  raise exception 'Unknown report action.' using errcode='P0400';
end;
$$;
revoke all on function public.filmpulse_profile_reports(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_profile_reports(text,uuid,jsonb) to service_role;

-- Hidden accounts cannot queue recommendations to be revealed after restoration.
create function film_social.reject_hidden_recommendation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists(select 1 from film_social.hidden_profiles h where h.user_id = new.sender) then
    raise exception 'This profile is unavailable.' using errcode='P0403';
  end if;
  return new;
end;
$$;
create trigger film_social_no_hidden_recommendation before insert on film_social.recommendations
for each row execute function film_social.reject_hidden_recommendation();

-- Hiding is reversible, but a hidden account cannot rewrite its public identity while under review.
create function film_social.reject_hidden_profile_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists(select 1 from film_social.hidden_profiles h where h.user_id = new.user_id) then
    raise exception 'This profile is unavailable.' using errcode='P0403';
  end if;
  return new;
end;
$$;
create trigger film_social_no_hidden_profile_update before update on film_social.profiles
for each row execute function film_social.reject_hidden_profile_update();
