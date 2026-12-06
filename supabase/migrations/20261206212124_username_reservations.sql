-- A former username is reserved only for its owner during the next 168 hours.
create table film_social.username_reservations (
  handle text primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index film_social_username_reservations_owner on film_social.username_reservations(owner);
alter table film_social.username_reservations enable row level security;
revoke all on film_social.username_reservations from public, anon, authenticated;

create function film_social.reserve_former_username() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_current_time timestamptz;
begin
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'This profile cannot be reassigned.' using errcode = 'P0403';
  end if;
  if tg_op = 'UPDATE' and new.handle is not distinct from old.handle then
    return new;
  end if;

  -- Sort the two locks so simultaneous changes acquire shared usernames in the same order.
  if tg_op = 'UPDATE' and old.handle < new.handle then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.handle, 792047));
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.handle, 792047));
  elsif tg_op = 'UPDATE' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.handle, 792047));
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(old.handle, 792047));
  else
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.handle, 792047));
  end if;

  v_current_time := pg_catalog.clock_timestamp();
  if exists(select 1 from film_social.username_reservations r
    where r.handle = new.handle and r.owner <> new.user_id and r.expires_at > v_current_time) then
    raise exception 'That username is already taken.' using errcode = 'P0409';
  end if;
  delete from film_social.username_reservations where handle = new.handle;
  if tg_op = 'UPDATE' then
    insert into film_social.username_reservations(handle, owner, expires_at)
      values(old.handle, old.user_id, v_current_time + interval '168 hours')
      on conflict (handle) do update set owner = excluded.owner, expires_at = excluded.expires_at;
  end if;
  return new;
end;
$$;
revoke all on function film_social.reserve_former_username() from public, anon, authenticated;
create trigger film_social_username_reservation before insert or update of handle, user_id on film_social.profiles
for each row execute function film_social.reserve_former_username();
