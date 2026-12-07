-- A daily cleanup with a one-month margin also runs when the app is idle.
create extension if not exists pg_cron;
select film_discovery.expire_tmdb_cache();
select cron.schedule(
  'filmpulse-tmdb-retention',
  '17 3 * * *',
  $job$select film_social.expire_tmdb_cache(); select film_discovery.expire_tmdb_cache();$job$
);
