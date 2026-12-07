import assert from "node:assert/strict"
import { test } from "node:test"
import { hostedGet } from "../lib/social/hosted"

test("expired social title metadata is refreshed while user content is preserved", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  process.env.TMDB_API_KEY = "fixture-key"
  const saved: number[] = []
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false }
  const expiredFilm = { id: 8023, title: "Title unavailable", year: null, posterUrl: null, tmdbExpired: true }

  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    if (url.origin === "https://api.themoviedb.org") {
      if (url.pathname === "/3/movie/8023") return Response.json({ id: 8023, title: "Fresh Film", release_date: "2024-01-01", poster_path: "/fresh.jpg" })
      if (url.pathname === "/3/tv/8024") return Response.json({ id: 8024, name: "Fresh Show", first_air_date: "2023-01-01" })
      throw new Error("Unexpected mocked catalog request")
    }
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json(user)
    const payload = JSON.parse(String(options?.body ?? "{}"))
    if (url.pathname === "/rest/v1/rpc/filmpulse_social" && payload.p_action === "profile_get") {
      return Response.json({ profile: { name: "Maya", handle: "maya" }, lineup: [expiredFilm, { id: 8025, title: "Title unavailable", year: 2025, posterUrl: null, tmdbExpired: false }], likes: [expiredFilm], feed: [{ id: "event", film: expiredFilm }] })
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_social" && payload.p_action === "film_upsert") {
      saved.push(payload.p_args.id)
      return Response.json({})
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_profile_photo" && payload.p_action === "guest_search") {
      return Response.json({ people: [{ handle: "maya", name: "Maya", topFilmTitle: "Title unavailable" }] })
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_tmdb_cache" && payload.p_action === "top_films") {
      return Response.json({ films: [{ handle: "maya", id: 8023 }] })
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_recommendations" && payload.p_action === "inbox") {
      return Response.json({ recommendations: [{ id: "recommendation", sender: { name: "Maya", handle: "maya" }, media: { id: 8024, mediaType: "tv", title: "Title unavailable", year: null, posterUrl: null, tmdbExpired: true }, note: "Watch this", createdAt: "2026-01-01T00:00:00Z" }] })
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_tmdb_cache" && payload.p_action === "recommendation_refresh") {
      assert.equal(payload.p_uid, user.id)
      assert.equal(payload.p_args.id, "recommendation")
      assert.equal(payload.p_args.media.title, "Fresh Show")
      return Response.json({})
    }
    throw new Error(`Unexpected mocked request: ${url.pathname}`)
  })

  const profile = await hostedGet(new URLSearchParams({ view: "profile", handle: "maya" }))
  assert.equal(profile.lineup?.[0].title, "Fresh Film")
  assert.deepEqual(profile.lineup?.map(film => film.id), [8023, 8025])
  assert.equal(profile.likes?.[0].title, "Fresh Film")
  assert.equal(profile.feed?.[0].film.title, "Fresh Film")
  assert.equal(profile.lineup?.[1].title, "Title unavailable")
  assert.deepEqual(saved, [8023])
  const inbox = await hostedGet(new URLSearchParams({ view: "recommendationInbox" }), "fixture-access")
  assert.equal(inbox.recommendations?.[0].media.title, "Fresh Show")
  assert.equal(inbox.recommendations?.[0].note, "Watch this")
  const search = await hostedGet(new URLSearchParams({ view: "search", kind: "users", q: "maya" }))
  assert.equal(search.people?.[0].topFilmTitle, "Fresh Film")
})

test("expired metadata stays unavailable when the catalog cannot refresh it", async t => {
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  process.env.TMDB_API_KEY = "fixture-key"
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    if (url.origin === "https://api.themoviedb.org") return new Response("", { status: 503 })
    return Response.json({ lineup: [{ id: 9001, title: "Title unavailable", year: null, posterUrl: null, tmdbExpired: true }] })
  })
  const profile = await hostedGet(new URLSearchParams({ view: "profile", handle: "maya" }))
  assert.equal(profile.lineup?.[0].title, "Title unavailable")
  assert.equal(profile.lineup?.[0].tmdbExpired, true)
})
