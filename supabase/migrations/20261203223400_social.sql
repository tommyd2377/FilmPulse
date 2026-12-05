-- Social data is accessed only through the server after validating the user's Supabase session.
create schema if not exists film_social;
revoke all on schema film_social from public, anon, authenticated;

create table film_social.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);
create table film_social.films (
  id bigint primary key check (id > 0),
  title text not null check (length(title) between 1 and 200),
  year integer, poster_url text, overview text, director text, runtime integer, trailer_url text, watch_url text
);
create table film_social.lineup (
  user_id uuid not null references film_social.profiles(user_id) on delete cascade,
  film_id bigint not null references film_social.films(id),
  rank smallint not null check (rank between 1 and 10),
  primary key (user_id, film_id), unique (user_id, rank)
);
create table film_social.follows (
  follower uuid not null references film_social.profiles(user_id) on delete cascade,
  followed uuid not null references film_social.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followed), check (follower <> followed)
);
create index film_social_follows_followed on film_social.follows(followed);
create table film_social.blocks (
  blocker uuid not null references film_social.profiles(user_id) on delete cascade,
  blocked uuid not null references film_social.profiles(user_id) on delete cascade,
  primary key (blocker, blocked), check (blocker <> blocked)
);
create table film_social.reactions (
  user_id uuid not null references film_social.profiles(user_id) on delete cascade,
  film_id bigint not null references film_social.films(id),
  value smallint not null check (value in (-2,-1,1,2)),
  updated_at timestamptz not null default now(), primary key (user_id, film_id)
);
create index film_social_reactions_film on film_social.reactions(film_id, updated_at desc);
create table film_social.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references film_social.profiles(user_id) on delete cascade,
  film_id bigint not null references film_social.films(id),
  text text not null check (length(trim(text)) between 1 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index film_social_comments_film on film_social.comments(film_id, created_at desc);
create table film_social.activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references film_social.profiles(user_id) on delete cascade,
  film_id bigint not null references film_social.films(id),
  kind text not null check (kind in ('reaction', 'lineup', 'comment')),
  value smallint, text text, rank smallint, credit_user uuid references film_social.profiles(user_id) on delete set null,
  comment_id uuid references film_social.comments(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index film_social_activity_actor_time on film_social.activity(user_id, created_at desc, id desc);
create table film_social.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references film_social.profiles(user_id) on delete cascade,
  comment_id uuid not null references film_social.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','reviewed','resolved')),
  reviewed_at timestamptz,
  unique (reporter, comment_id)
);
create index film_social_reports_status on film_social.reports(status, created_at desc);
alter table film_social.profiles enable row level security;
alter table film_social.films enable row level security;
alter table film_social.lineup enable row level security;
alter table film_social.follows enable row level security;
alter table film_social.blocks enable row level security;
alter table film_social.reactions enable row level security;
alter table film_social.comments enable row level security;
alter table film_social.activity enable row level security;
alter table film_social.reports enable row level security;
revoke all on all tables in schema film_social from public, anon, authenticated;

create function film_social.visible(p_viewer uuid, p_target uuid) returns boolean
language sql stable set search_path = '' as $$
  select p_viewer is null or not exists (
    select 1 from film_social.blocks b
    where (b.blocker = p_viewer and b.blocked = p_target) or (b.blocker = p_target and b.blocked = p_viewer)
  );
$$;
create function film_social.person(p_id uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('handle', p.handle, 'name', p.name,
    'followers', (select count(*) from film_social.follows f where f.followed = p.user_id),
    'following', (select count(*) from film_social.follows f where f.follower = p.user_id))
  from film_social.profiles p where p.user_id = p_id;
$$;
create function film_social.movie(p_id bigint) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', f.id, 'title', f.title, 'year', f.year, 'posterUrl', f.poster_url,
    'overview', f.overview, 'director', f.director, 'runtime', f.runtime, 'trailerUrl', f.trailer_url, 'watchUrl', f.watch_url)
  from film_social.films f where f.id = p_id;
$$;

-- The server is the sole caller and must verify tokens before supplying p_uid.
create function public.filmpulse_social(p_action text, p_uid uuid default null, p_args jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_viewer jsonb := film_social.person(p_uid);
  v_target uuid; v_film bigint; v_value integer; v_old_value integer; v_text text; v_ids bigint[]; v_old bigint[]; v_changed bigint; v_credit uuid; v_comment uuid; v_cursor_id uuid; v_cursor_time timestamptz;
  v_result jsonb := '{}'::jsonb;
begin
  if p_action = 'film_upsert' then
    insert into film_social.films(id,title,year,poster_url,overview,director,runtime,trailer_url,watch_url)
    values ((p_args->>'id')::bigint,p_args->>'title',(p_args->>'year')::integer,p_args->>'posterUrl',p_args->>'overview',p_args->>'director',(p_args->>'runtime')::integer,p_args->>'trailerUrl',p_args->>'watchUrl')
    on conflict (id) do update set title=excluded.title, year=excluded.year, poster_url=excluded.poster_url,
      overview=excluded.overview, director=excluded.director, runtime=excluded.runtime, trailer_url=excluded.trailer_url, watch_url=excluded.watch_url;
    return '{}'::jsonb;
  end if;
  if p_action = 'films_missing' then
    if jsonb_typeof(p_args->'filmIds') <> 'array' or jsonb_array_length(p_args->'filmIds') > 100 then raise exception 'Invalid film list.' using errcode='P0400'; end if;
    return jsonb_build_object('missing', coalesce((select jsonb_agg(q.id) from (
      select distinct x.value::bigint as id from jsonb_array_elements_text(p_args->'filmIds') x(value)
      where not exists (select 1 from film_social.films f where f.id = x.value::bigint)
    ) q),'[]'::jsonb));
  end if;
  if p_action = 'session' then return jsonb_build_object('viewer', v_viewer); end if;
  if p_action = 'search_users' then
    return jsonb_build_object('viewer', v_viewer, 'people', coalesce((select jsonb_agg((case when p_uid is null then jsonb_build_object('handle',q.handle,'name',q.name) else film_social.person(q.user_id) end) || jsonb_build_object('topFilmTitle',(select film_social.films.title from film_social.lineup l join film_social.films on film_social.films.id=l.film_id where l.user_id=q.user_id and l.rank=1))) from (
      select p.user_id,p.handle,p.name from film_social.profiles p where length(trim(coalesce(p_args->>'q',''))) >= 1
      and (position(lower(left(trim(p_args->>'q'),100)) in lower(p.handle)) > 0
        or position(lower(left(trim(p_args->>'q'),100)) in lower(p.name)) > 0)
      and film_social.visible(p_uid,p.user_id) order by p.handle limit 20) q), '[]'::jsonb));
  elsif p_action = 'people' then
    if p_uid is null then raise exception 'Please sign in to see followers and following.' using errcode='P0401'; end if;
    select user_id into v_target from film_social.profiles where handle=lower(p_args->>'handle');
    if v_target is null or not film_social.visible(p_uid,v_target) then raise exception 'Profile not found.' using errcode='P0404'; end if;
    if p_args->>'kind' not in ('followers','following') then raise exception 'Unknown people list.' using errcode='P0400'; end if;
    return jsonb_build_object('viewer',v_viewer,'people',coalesce((select jsonb_agg(film_social.person(q.user_id)) from (
      select p.user_id from film_social.profiles p where film_social.visible(p_uid,p.user_id) and
      ((p_args->>'kind'='followers' and exists(select 1 from film_social.follows f where f.follower=p.user_id and f.followed=v_target)) or
       (p_args->>'kind'='following' and exists(select 1 from film_social.follows f where f.follower=v_target and f.followed=p.user_id)))
      order by p.handle limit 100) q),'[]'::jsonb));
  elsif p_action = 'profile_get' then
    select user_id into v_target from film_social.profiles where handle = lower(p_args->>'handle');
    if v_target is null or not film_social.visible(p_uid,v_target) then raise exception 'Profile not found.' using errcode = 'P0404'; end if;
    if p_uid is null then
      return jsonb_build_object('viewer', null, 'profile', film_social.person(v_target),
        'lineup', coalesce((select jsonb_agg(film_social.movie(l.film_id) order by l.rank) from film_social.lineup l where l.user_id=v_target),'[]'::jsonb));
    end if;
    return jsonb_build_object('viewer', v_viewer, 'profile', film_social.person(v_target),
      'following', exists(select 1 from film_social.follows where follower=p_uid and followed=v_target),
      'feed', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',a.id,'kind',a.kind,'person',film_social.person(a.user_id),'film',film_social.movie(a.film_id),'value',a.value,'text',a.text,'rank',a.rank,'createdAt',a.created_at)) order by a.created_at desc,a.id desc) from (select e.* from film_social.activity e where e.user_id=v_target and (e.kind <> 'comment' or exists(select 1 from film_social.comments c where c.id=e.comment_id and not c.hidden)) order by e.created_at desc,e.id desc limit 50) a),'[]'::jsonb),
      'likes', coalesce((select jsonb_agg(film_social.movie(r.film_id) order by r.updated_at desc) from film_social.reactions r where r.user_id=v_target and r.value>0),'[]'::jsonb),
      'dislikes', coalesce((select jsonb_agg(film_social.movie(r.film_id) order by r.updated_at desc) from film_social.reactions r where r.user_id=v_target and r.value<0),'[]'::jsonb),
      'lineup', coalesce((select jsonb_agg(film_social.movie(l.film_id) order by l.rank) from film_social.lineup l where l.user_id=v_target),'[]'::jsonb),
      'shared', coalesce((select jsonb_agg(film_social.movie(l.film_id) order by l.rank) from film_social.lineup l where l.user_id=v_target
        and exists (select 1 from film_social.lineup x where x.user_id=p_uid and x.film_id=l.film_id)),'[]'::jsonb));
  elsif p_action = 'film_get' then
    v_film := (p_args->>'filmId')::bigint;
    if not exists (select 1 from film_social.films where id=v_film) then raise exception 'Film not found.' using errcode = 'P0404'; end if;
    return jsonb_build_object('viewer', v_viewer, 'film', film_social.movie(v_film),
      'ownReaction', (select value from film_social.reactions where user_id=p_uid and film_id=v_film),
      'inLineup', exists(select 1 from film_social.lineup where user_id=p_uid and film_id=v_film),
      'comments', coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'person',film_social.person(c.user_id),'text',c.text,'createdAt',c.created_at) order by c.created_at desc) from film_social.comments c where c.film_id=v_film and not c.hidden and film_social.visible(p_uid,c.user_id)),'[]'::jsonb),
      'reactions', coalesce((select jsonb_agg(jsonb_build_object('person',film_social.person(r.user_id),'value',r.value) order by r.updated_at desc) from film_social.reactions r where r.film_id=v_film and film_social.visible(p_uid,r.user_id)),'[]'::jsonb)) ||
      coalesce((select jsonb_build_object('recommendation',jsonb_build_object('person',film_social.person(p.user_id),'rank',l.rank))
        from film_social.profiles p join film_social.lineup l on l.user_id=p.user_id and l.film_id=v_film
        where p.handle=lower(p_args->>'credit') and film_social.visible(p_uid,p.user_id)),'{}'::jsonb);
  elsif p_action = 'home' then
    if nullif(p_args->>'cursor','') is not null then
      if (p_args->>'cursor') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'Invalid feed cursor.' using errcode='P0400'; end if;
      v_cursor_id := (p_args->>'cursor')::uuid;
      select e.created_at into v_cursor_time from film_social.activity e where e.id=v_cursor_id
        and (e.user_id=p_uid or exists(select 1 from film_social.follows f where f.follower=p_uid and f.followed=e.user_id))
        and film_social.visible(p_uid,e.user_id) and (e.kind <> 'comment' or exists(select 1 from film_social.comments c where c.id=e.comment_id and not c.hidden));
      if not found then raise exception 'The feed changed. Refresh to see the latest activity.' using errcode='P0400'; end if;
    end if;
    with batch as (
      select e.* from film_social.activity e where (e.user_id=p_uid or exists(select 1 from film_social.follows f where f.follower=p_uid and f.followed=e.user_id))
        and film_social.visible(p_uid,e.user_id) and (e.kind <> 'comment' or exists(select 1 from film_social.comments c where c.id=e.comment_id and not c.hidden))
        and (v_cursor_id is null or (e.created_at,e.id) < (v_cursor_time,v_cursor_id))
      order by e.created_at desc,e.id desc limit 51
    ), page as (select * from batch order by created_at desc,id desc limit 50)
    select jsonb_build_object('viewer',v_viewer,
      'feed',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',a.id,'kind',a.kind,'person',film_social.person(a.user_id),'film',film_social.movie(a.film_id),'value',a.value,'text',a.text,'rank',a.rank,'credit',film_social.person(a.credit_user),'createdAt',a.created_at)) order by a.created_at desc,a.id desc) from page a),'[]'::jsonb),
      'nextCursor',case when (select count(*) from batch)>50 then (select id from page order by created_at asc,id asc limit 1) else null end)
    into v_result;
    return v_result;
  elsif p_action = 'popular_friends' then
    return jsonb_build_object('viewer',v_viewer,'films',coalesce((select jsonb_agg(film_social.movie(q.film_id) || jsonb_build_object('recommendedBy',coalesce((select jsonb_agg(film_social.person(r.user_id) order by r.updated_at desc) from film_social.reactions r join film_social.follows f on f.followed=r.user_id where f.follower=p_uid and r.film_id=q.film_id and r.value>0 and film_social.visible(p_uid,r.user_id)),'[]'::jsonb)) order by q.last_at desc) from (
      select r.film_id, max(r.updated_at) last_at from film_social.reactions r join film_social.follows f on f.followed=r.user_id
      where f.follower=p_uid and r.value>0 and film_social.visible(p_uid,r.user_id) group by r.film_id order by last_at desc limit 25) q),'[]'::jsonb));
  end if;
  if p_uid is null then raise exception 'Please sign in to continue.' using errcode='P0401'; end if;
  if p_action = 'profile' then
    v_text := lower(trim(coalesce(p_args->>'handle','')));
    if v_text !~ '^[a-z0-9_]{3,24}$' or length(trim(coalesce(p_args->>'name',''))) not between 1 and 80 then raise exception 'Enter a valid name and username.' using errcode='P0400'; end if;
    insert into film_social.profiles(user_id,handle,name) values (p_uid,v_text,trim(p_args->>'name'))
      on conflict(user_id) do update set handle=excluded.handle,name=excluded.name;
    return jsonb_build_object('viewer',film_social.person(p_uid),'message','Saved.');
  end if;
  if v_viewer is null then raise exception 'Create a profile to continue.' using errcode='P0403'; end if;
  if p_action = 'reaction' then
    v_film := (p_args->>'filmId')::bigint;
    if not exists(select 1 from film_social.films where id=v_film) then raise exception 'Film not found.' using errcode='P0404'; end if;
    if p_args->'value' = 'null'::jsonb then delete from film_social.reactions where user_id=p_uid and film_id=v_film;
    else
      v_value := (p_args->>'value')::integer;
      if v_value is null or v_value not in (-2,-1,1,2) then raise exception 'Choose a valid reaction.' using errcode='P0400'; end if;
      perform 1 from film_social.profiles where user_id=p_uid for update;
      select value into v_old_value from film_social.reactions where user_id=p_uid and film_id=v_film;
      if v_old_value is distinct from v_value then
        insert into film_social.reactions(user_id,film_id,value) values(p_uid,v_film,v_value)
          on conflict(user_id,film_id) do update set value=excluded.value, updated_at=now();
        select p.user_id into v_credit from film_social.profiles p join film_social.lineup l on l.user_id=p.user_id and l.film_id=v_film
          where p.handle=p_args->>'credit' and film_social.visible(p_uid,p.user_id);
        insert into film_social.activity(user_id,film_id,kind,value,credit_user) values(p_uid,v_film,'reaction',v_value,v_credit);
      end if;
    end if;
  elsif p_action = 'comment' then
    v_film := (p_args->>'filmId')::bigint; v_text := trim(coalesce(p_args->>'text',''));
    if length(v_text) not between 1 and 2000 then raise exception 'Enter a comment up to 2,000 characters.' using errcode='P0400'; end if;
    insert into film_social.comments(user_id,film_id,text) values(p_uid,v_film,v_text) returning id into v_comment;
    insert into film_social.activity(user_id,film_id,kind,text,comment_id) values(p_uid,v_film,'comment',v_text,v_comment);
  elsif p_action in ('follow','block') then
    select user_id into v_target from film_social.profiles where handle=lower(p_args->>'handle');
    if v_target is null or v_target=p_uid or (p_action='follow' and not film_social.visible(p_uid,v_target)) then raise exception 'Profile not found.' using errcode='P0404'; end if;
    if p_action='block' then
      insert into film_social.blocks(blocker,blocked) values(p_uid,v_target) on conflict do nothing;
      delete from film_social.follows where (follower=p_uid and followed=v_target) or (follower=v_target and followed=p_uid);
    elsif exists(select 1 from film_social.follows where follower=p_uid and followed=v_target) then
      delete from film_social.follows where follower=p_uid and followed=v_target;
    else insert into film_social.follows(follower,followed) values(p_uid,v_target); end if;
  elsif p_action='lineup' then
    if jsonb_typeof(p_args->'filmIds') <> 'array' or jsonb_array_length(p_args->'filmIds') > 10 then raise exception 'Choose up to ten different films.' using errcode='P0400'; end if;
    select coalesce(array_agg(value::bigint order by ord),'{}') into v_ids from jsonb_array_elements_text(p_args->'filmIds') with ordinality x(value,ord);
    if cardinality(v_ids) <> (select count(distinct n) from unnest(v_ids) n) or exists(select 1 from unnest(v_ids) n where not exists(select 1 from film_social.films where id=n)) then raise exception 'Choose up to ten different films.' using errcode='P0400'; end if;
    perform 1 from film_social.profiles where user_id=p_uid for update;
    select coalesce(array_agg(film_id order by rank),'{}') into v_old from film_social.lineup where user_id=p_uid;
    delete from film_social.lineup where user_id=p_uid;
    insert into film_social.lineup(user_id,film_id,rank) select p_uid,n,ord::smallint from unnest(v_ids) with ordinality x(n,ord);
    select n into v_changed from unnest(v_ids) with ordinality x(n,ord) where v_old[ord] is distinct from n order by ord limit 1;
    if v_changed is not null then insert into film_social.activity(user_id,film_id,kind,rank) values(p_uid,v_changed,'lineup',array_position(v_ids,v_changed)); end if;
  elsif p_action='report' then
    v_comment := (p_args->>'commentId')::uuid;
    if not exists(select 1 from film_social.comments c where c.id=v_comment and not c.hidden and film_social.visible(p_uid,c.user_id)) then raise exception 'Comment not found.' using errcode='P0404'; end if;
    insert into film_social.reports(reporter,comment_id) values(p_uid,v_comment) on conflict do nothing;
  else raise exception 'Unknown action.' using errcode='P0400'; end if;
  return jsonb_build_object('viewer',film_social.person(p_uid),'message','Saved.');
exception when unique_violation then raise exception 'That username is already taken.' using errcode='P0409';
end;
$$;
revoke all on function public.filmpulse_social(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.filmpulse_social(text,uuid,jsonb) to service_role;

-- Trusted operators can review reports and hide or restore a comment. This is not
-- called by the public app API. Execute is limited to the server's service role.
create function public.filmpulse_moderation(p_action text, p_comment_id uuid default null, p_status text default 'open') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if p_action='reports' then
    if p_status not in ('open','reviewed','resolved') then raise exception 'Unknown report status.' using errcode='P0400'; end if;
    return coalesce((select jsonb_agg(jsonb_build_object('reportId',q.id,'commentId',q.comment_id,'status',q.status,'reportedAt',q.created_at,'reviewedAt',q.reviewed_at,'reporter',film_social.person(q.reporter),'author',film_social.person(q.author),'text',q.text,'hidden',q.hidden) order by q.created_at desc) from (
      select r.*, c.user_id as author, c.text, c.hidden from film_social.reports r join film_social.comments c on c.id=r.comment_id
      where r.status=p_status order by r.created_at desc limit 100) q),'[]'::jsonb);
  end if;
  if p_comment_id is null then raise exception 'Comment not found.' using errcode='P0404'; end if;
  if p_action in ('hide','restore') then
    update film_social.comments set hidden = (p_action='hide') where id=p_comment_id;
    get diagnostics v_count = row_count;
    if v_count=0 then raise exception 'Comment not found.' using errcode='P0404'; end if;
    update film_social.reports set status='resolved', reviewed_at=now() where comment_id=p_comment_id and status <> 'resolved';
  elsif p_action='status' then
    if p_status not in ('open','reviewed','resolved') then raise exception 'Unknown report status.' using errcode='P0400'; end if;
    update film_social.reports set status=p_status, reviewed_at=case when p_status='open' then null else now() end where comment_id=p_comment_id;
    get diagnostics v_count = row_count;
    if v_count=0 then raise exception 'Report not found.' using errcode='P0404'; end if;
  else raise exception 'Unknown moderation action.' using errcode='P0400'; end if;
  return jsonb_build_object('message','Saved.');
end;
$$;
revoke all on function public.filmpulse_moderation(text,uuid,text) from public, anon, authenticated;
grant execute on function public.filmpulse_moderation(text,uuid,text) to service_role;
