import assert from "node:assert/strict"
import { test } from "node:test"
import { parseCatalogFilm } from "../lib/social/catalog"
import { GET as appAssociation } from "../app/.well-known/apple-app-site-association/route"
import { socialTitleId, splitSocialTitleId } from "../lib/social/title-id"

test("social IDs keep films and TV shows with the same catalog ID separate", () => {
  const movie = socialTitleId("movie", 22221)!
  const television = socialTitleId("tv", 22221)!
  assert.equal(movie, 22221)
  assert.equal(television, 4294967296 + 22221)
  assert.deepEqual(splitSocialTitleId(movie), { mediaType: "movie", tmdbId: 22221 })
  assert.deepEqual(splitSocialTitleId(television), { mediaType: "tv", tmdbId: 22221 })
  assert.equal(socialTitleId("tv", 0), null)
  assert.equal(socialTitleId("tv", 2147483648), null)
  assert.equal(socialTitleId("tv", 4294967296), null)
  assert.equal(splitSocialTitleId(4294967296), null)
  assert.equal(splitSocialTitleId(-1), null)
})

test("title search and detail keep movies and TV distinct and filter people", async t => {
  const { listCatalogFilms, getCatalogFilm } = await import("../lib/social/catalog")
  process.env.TMDB_API_KEY = "fixture-key"
  const calls: string[] = []
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://api.themoviedb.org")
    calls.push(url.pathname)
    if (url.pathname === "/3/search/multi") {
      assert.equal(url.searchParams.get("include_adult"), "false")
      return Response.json({ results: [
        { id: 22221, media_type: "movie", title: "Fixture Film", release_date: "2023-01-02" },
        { id: 22221, media_type: "tv", name: "Fixture Show", first_air_date: "2024-03-04" },
        { id: 55, media_type: "person", name: "Fixture Person" },
        { id: 56, media_type: "tv", name: "Adult Show", adult: true },
        { id: 22221, media_type: "movie", title: "Duplicate" },
      ] })
    }
    if (url.pathname === "/3/movie/22221") return Response.json({ id: 22221, title: "Fixture Film", release_date: "2023-01-02" })
    if (url.pathname === "/3/tv/22221") return Response.json({ id: 22221, name: "Fixture Show", first_air_date: "2024-03-04" })
    return new Response(null, { status: 404 })
  })
  const result = await listCatalogFilms("search", "Fixture multi test")
  assert.deepEqual(result.map(item => [item.id, item.title]), [
    [22221, "Fixture Film"], [4294989517, "Fixture Show"],
  ])
  const movie = await getCatalogFilm(22221)
  const tv = await getCatalogFilm(4294989517)
  assert.equal(movie.title, "Fixture Film")
  assert.equal(tv.title, "Fixture Show")
  assert.equal(tv.year, 2024)
  assert.deepEqual(calls, ["/3/search/multi", "/3/movie/22221", "/3/tv/22221"])
})

test("movie details preserve the poster and only publish known trailer and provider URLs", () => {
  const film = parseCatalogFilm({
    id: 666277, title: "Past Lives", release_date: "2023-06-02", poster_path: "/poster.jpg",
    credits: { crew: [{ job: "Writer", name: "Writer Name" }, { job: "Director", name: "Celine Song" }] },
    videos: { results: [
      { site: "YouTube", type: "Trailer", key: "0123456789A" },
      { site: "YouTube", type: "Trailer", key: "abcdefghijk", official: true },
    ] },
    "watch/providers": { results: { US: { link: "https://www.themoviedb.org/movie/666277/watch" } } },
  })
  assert.equal(film?.director, "Celine Song")
  assert.equal(film?.year, 2023)
  assert.equal(film?.posterUrl, "https://image.tmdb.org/t/p/w500/poster.jpg")
  assert.equal(film?.trailerUrl, "https://www.youtube.com/watch?v=abcdefghijk")
  assert.equal(film?.watchUrl, "https://www.themoviedb.org/movie/666277/watch")
  assert.equal(parseCatalogFilm({ id: 10, title: "Unavailable", adult: true }), null)
  assert.equal(parseCatalogFilm({
    id: 1, title: "Film", "watch/providers": { results: { US: { link: "https://example.test" } } },
  })?.watchUrl, undefined)
})

test("shared URL association uses the FilmPulse identifier only on its canonical host", async () => {
  const configured = process.env.FILMPULSE_IOS_APP_IDENTIFIER
  const canonical = new Request("https://getfilmpulse.vercel.app/.well-known/apple-app-site-association")
  const otherHost = new Request("https://preview.example.test/.well-known/apple-app-site-association")
  try {
    delete process.env.FILMPULSE_IOS_APP_IDENTIFIER
    assert.equal(appAssociation(otherHost).status, 404)
    assert.deepEqual(await appAssociation(canonical).json(), {
      applinks: { details: [{ appIDs: ["VV282BA3AF.me.thomasdevito.filmpulse"], components: [{ "/": "/social/lineup/*" }, { "/": "/social/film/*" }] }] },
    })
    process.env.FILMPULSE_IOS_APP_IDENTIFIER = "TESTTEAM12.test.filmpulse"
    assert.deepEqual(await appAssociation(otherHost).json(), {
      applinks: { details: [{ appIDs: ["TESTTEAM12.test.filmpulse"], components: [{ "/": "/social/lineup/*" }, { "/": "/social/film/*" }] }] },
    })
    assert.deepEqual(await appAssociation(canonical).json(), await appAssociation(otherHost).json())
    process.env.FILMPULSE_IOS_APP_IDENTIFIER = "invalid"
    assert.equal(appAssociation(canonical).status, 404)
    process.env.FILMPULSE_IOS_APP_IDENTIFIER = ""
    assert.equal(appAssociation(canonical).status, 404)
  } finally {
    if (configured === undefined) delete process.env.FILMPULSE_IOS_APP_IDENTIFIER
    else process.env.FILMPULSE_IOS_APP_IDENTIFIER = configured
  }
})

test("recommendation catalog distinguishes TV and film titles without live requests", async t => {
  const { searchRecommendationMedia, getRecommendationMedia } = await import("../lib/social/catalog")
  process.env.TMDB_API_KEY = "fixture-key"
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://api.themoviedb.org")
    if (url.pathname === "/3/search/tv") return Response.json({ results: [{ id: 1396, name: "Breaking Bad", first_air_date: "2008-01-20", poster_path: "/tv.jpg" }, { id: 11, name: "Blocked adult", adult: true }] })
    if (url.pathname === "/3/tv/1396") return Response.json({ id: 1396, name: "Breaking Bad", first_air_date: "2008-01-20", poster_path: "/tv.jpg" })
    if (url.pathname === "/3/movie/1396") return Response.json({ id: 1396, title: "Another title", release_date: "2001-01-01" })
    return new Response(null, { status: 404 })
  })
  const tv = await searchRecommendationMedia("tv", "Breaking")
  assert.deepEqual(tv, [{ id: 1396, mediaType: "tv", title: "Breaking Bad", year: 2008, posterUrl: "https://image.tmdb.org/t/p/w500/tv.jpg" }])
  assert.equal((await getRecommendationMedia("tv", 1396)).title, "Breaking Bad")
  assert.equal((await getRecommendationMedia("movie", 1396)).title, "Another title")
  await assert.rejects(getRecommendationMedia("tv", 999), { status: 404 })
})
