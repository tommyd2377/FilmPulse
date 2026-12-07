-- Existing rows have no recorded fetch time, so expire their metadata on the
-- first cleanup. The movie IDs continue to anchor favorites and round history.
alter table film_discovery.movies
  add column metadata_cached_at timestamptz not null default '-infinity'::timestamptz;
alter table film_discovery.movies alter column metadata_cached_at set default now();

create or replace function film_discovery.put_movies(p_movies jsonb, p_update boolean default true)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if jsonb_typeof(p_movies) <> 'array' or jsonb_array_length(p_movies) > 100000 then raise exception 'Invalid movie batch'; end if;
  insert into film_discovery.movies(movie_id, title, release_year, genres, popularity, vote_average, vote_count, data, metadata_cached_at)
  select (m->>'tmdbId')::bigint, m->>'title', (m->>'releaseYear')::integer,
    array(select jsonb_array_elements_text(m->'genreIds')::integer),
    (m->>'popularity')::double precision, (m->>'voteAverage')::double precision,
    (m->>'voteCount')::bigint, m - array['availableOn', 'reason', 'sample', 'relations'], now()
  from jsonb_array_elements(p_movies) m
  on conflict (movie_id) do update set title = excluded.title, release_year = excluded.release_year,
    genres = excluded.genres, popularity = excluded.popularity, vote_average = excluded.vote_average,
    vote_count = excluded.vote_count, data = excluded.data, metadata_cached_at = excluded.metadata_cached_at
  where p_update or coalesce((film_discovery.movies.data->>'metadataExpired')::boolean, false);
end;
$$;

-- Keep a month of margin for missed daily runs. Expired metadata is replaced by
-- an ID-only placeholder so foreign keys and users' selections remain intact.
create or replace function film_discovery.expire_tmdb_cache()
returns void language plpgsql security invoker set search_path = '' as $$
begin
  delete from film_discovery.catalogs where active_run in (
    select run_id from film_discovery.catalog_runs
    where source = 'tmdb' and checked_at <= now() - interval '5 months'
  );
  delete from film_discovery.catalog_runs
  where source = 'tmdb' and checked_at <= now() - interval '5 months';

  update film_discovery.movies set
    title = 'Film temporarily unavailable', release_year = null, genres = '{}',
    popularity = 0, vote_average = 0, vote_count = 0,
    data = jsonb_build_object('tmdbId', movie_id, 'title', 'Film temporarily unavailable',
      'releaseYear', null, 'posterPath', null, 'overview', '', 'genreIds', '[]'::jsonb,
      'popularity', 0, 'voteAverage', 0, 'voteCount', 0, 'originalLanguage', '', 'metadataExpired', true),
    metadata_cached_at = 'infinity'::timestamptz
  where metadata_cached_at <= now() - interval '5 months';

  -- Rounds are usable for 24 hours. Their snapshots may include metadata that
  -- was already nearly five months old when the round was saved.
  update film_discovery.rounds set data = jsonb_set(
    jsonb_set(jsonb_set(jsonb_set(data, '{movies}', '[]'::jsonb), '{seed}',
      case when jsonb_typeof(data->'seed') = 'object' and data->'seed' ? 'tmdbId'
        then jsonb_build_object('tmdbId', data->'seed'->'tmdbId', 'title', 'Film temporarily unavailable',
          'releaseYear', null, 'posterPath', null, 'overview', '', 'genreIds', '[]'::jsonb,
          'popularity', 0, 'voteAverage', 0, 'voteCount', 0, 'originalLanguage', '', 'metadataExpired', true)
        else 'null'::jsonb end),
      '{catalogs}', '[]'::jsonb), '{missingCatalogs}', '[]'::jsonb)
  where created_at <= now() - interval '24 hours'
    and (data->'movies' <> '[]'::jsonb or (data->'seed' <> 'null'::jsonb and coalesce((data->'seed'->>'metadataExpired')::boolean, false) = false)
      or data->'catalogs' <> '[]'::jsonb or data->'missingCatalogs' <> '[]'::jsonb);
end;
$$;
revoke all on function film_discovery.expire_tmdb_cache() from public, anon, authenticated;
