import assert from "node:assert/strict"
import { test } from "node:test"
import { hostedGet, hostedPost } from "../lib/social/hosted"

test("hosted TV titles preserve their ID through social actions and private recommendations", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  process.env.TMDB_API_KEY = "fixture-key"
  const tvId = 4294967296 + 47101
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false }
  const saved = new Map<number, string>()
  const actions: { action: string; id?: number; ids?: number[] }[] = []
  let recommendation: { id: number; mediaType: string; title: string } | undefined

  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    if (url.origin === "https://api.themoviedb.org") {
      if (url.pathname === "/3/tv/47101") return Response.json({ id: 47101, name: "Fixture Show", first_air_date: "2024-03-04" })
      if (url.pathname === "/3/movie/47101") return Response.json({ id: 47101, title: "Fixture Film", release_date: "2023-01-02" })
      throw new Error("Unexpected mocked catalog request")
    }
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json(user)
    const payload = JSON.parse(String(options?.body ?? "{}"))
    if (url.pathname === "/rest/v1/rpc/filmpulse_recommendations") {
      assert.equal(payload.p_action, "send")
      recommendation = payload.p_args.media
      return Response.json({ message: "Sent." })
    }
    assert.equal(url.pathname, "/rest/v1/rpc/filmpulse_social")
    const { p_action: action, p_args: args } = payload
    if (action === "films_missing") return Response.json({ missing: args.filmIds.filter((id: number) => !saved.has(id)) })
    if (action === "film_upsert") {
      saved.set(args.id, args.title)
      return Response.json({})
    }
    if (action === "film_get") {
      actions.push({ action, id: args.filmId })
      return Response.json({ comments: [], reactions: [] })
    }
    if (["reaction", "comment", "lineup"].includes(action)) {
      actions.push({ action, id: args.filmId, ids: args.filmIds })
      return Response.json({ message: "Saved." })
    }
    throw new Error(`Unexpected mocked RPC: ${action}`)
  })

  const movie = await hostedGet(new URLSearchParams({ view: "film", filmId: "47101" }))
  const tv = await hostedGet(new URLSearchParams({ view: "film", filmId: String(tvId) }))
  assert.equal(movie.film?.title, "Fixture Film")
  assert.equal(tv.film?.title, "Fixture Show")
  assert.equal(tv.film?.id, tvId)
  assert.deepEqual([...saved.entries()], [[47101, "Fixture Film"], [tvId, "Fixture Show"]])

  await hostedPost({ action: "reaction", filmId: tvId, value: 2 }, "fixture-access")
  await hostedPost({ action: "comment", filmId: tvId, text: "A great series." }, "fixture-access")
  await hostedPost({ action: "lineup", filmIds: [47101, tvId] }, "fixture-access")
  await hostedPost({ action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 47101 }, "fixture-access")
  assert.deepEqual(recommendation, { id: 47101, mediaType: "tv", title: "Fixture Show", year: 2024, posterUrl: null })
  // Build 4 and cached older web pages send the social ID with a movie type.
  await hostedPost({ action: "sendRecommendation", handle: "maya", mediaType: "movie", mediaId: tvId }, "fixture-access")
  assert.deepEqual(recommendation, { id: 47101, mediaType: "tv", title: "Fixture Show", year: 2024, posterUrl: null })
  await hostedPost({ action: "sendRecommendation", handle: "maya", mediaType: "movie", mediaId: 47101 }, "fixture-access")
  assert.deepEqual(recommendation, { id: 47101, mediaType: "movie", title: "Fixture Film", year: 2023, posterUrl: null })
  assert.deepEqual(actions, [
    { action: "film_get", id: 47101 },
    { action: "film_get", id: tvId },
    { action: "reaction", id: tvId, ids: undefined },
    { action: "comment", id: tvId, ids: undefined },
    { action: "lineup", id: undefined, ids: [47101, tvId] },
  ])
})
