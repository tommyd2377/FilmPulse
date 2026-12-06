import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { localGet, localPost } from "../lib/social/local"
import { hostedGet, hostedPost } from "../lib/social/hosted"

const params = (values: Record<string, string>) => new URLSearchParams(values)
const profile = (handle: string) => params({ view: "profile", handle })

test("only the recipient's new visible recommendations are unread, and stale read requests preserve newer arrivals", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-unread-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    const dbPath = join(directory, ".filmpulse-data/social/demo.json")
    const state = JSON.parse(await readFile(dbPath, "utf8"))
    state.recommendations = [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", sender: "julian", recipient: "maya", media: { id: 666277, mediaType: "movie", title: "Past Lives" }, createdAt: "2026-01-01T00:00:00.000Z" }]
    await writeFile(dbPath, JSON.stringify(state))
    assert.equal((await localGet(profile("maya"), maya)).unreadRecommendationCount, 0)

    await localPost({ action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 1396 }, julian)
    assert.equal((await localGet(profile("maya"), maya)).unreadRecommendationCount, 1)
    assert.equal((await localGet(profile("julian"), julian)).unreadRecommendationCount, 0)
    assert.equal((await localGet(profile("maya"), julian)).unreadRecommendationCount, undefined)
    assert.equal((await localGet(profile("maya"))).unreadRecommendationCount, undefined)
    const snapshot = (await localGet(params({ view: "recommendationInbox" }), maya)).recommendations!
    assert.equal(snapshot.length, 2)
    const firstId = snapshot.find(item => item.media.id === 1396)!.id
    assert.equal((await localPost({ action: "markRecommendationsRead", ids: [firstId] }, julian)).unreadRecommendationCount, 0)
    assert.equal((await localGet(profile("maya"), maya)).unreadRecommendationCount, 1)

    await localPost({ action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 1399 }, julian)
    const secondId = (await localGet(params({ view: "recommendationInbox" }), maya)).recommendations!.find(item => item.media.id === 1399)!.id
    assert.equal((await localPost({ action: "markRecommendationsRead", ids: snapshot.map(item => item.id) }, maya)).unreadRecommendationCount, 1)
    assert.equal((await localPost({ action: "markRecommendationsRead", ids: snapshot.map(item => item.id) }, maya)).unreadRecommendationCount, 1)
    await localPost({ action: "block", handle: "julian" }, maya)
    assert.equal((await localGet(profile("maya"), maya)).unreadRecommendationCount, 0)
    assert.equal((await localPost({ action: "markRecommendationsRead", ids: [secondId] }, maya)).unreadRecommendationCount, 0)
    const afterBlock = JSON.parse(await readFile(dbPath, "utf8"))
    assert.equal(afterBlock.recommendations.find((item: {id: string}) => item.id === secondId).unread, true)
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})

test("the unread count covers the same 100-item visible inbox and rejects invalid requests", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-unread-cap-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const dbPath = join(directory, ".filmpulse-data/social/demo.json")
    const state = JSON.parse(await readFile(dbPath, "utf8"))
    state.recommendations = Array.from({ length: 105 }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      sender: "julian", recipient: "maya", media: { id: 1396, mediaType: "tv", title: "Fixture" },
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(), unread: true,
    }))
    await writeFile(dbPath, JSON.stringify(state))
    const inbox = (await localGet(params({ view: "recommendationInbox" }), maya)).recommendations!
    assert.equal(inbox.length, 100)
    assert.equal((await localGet(profile("maya"), maya)).unreadRecommendationCount, 100)
    await assert.rejects(localPost({ action: "markRecommendationsRead", ids: Array(101).fill(inbox[0].id) }, maya), { status: 400 })
    await assert.rejects(localPost({ action: "markRecommendationsRead", ids: ["not-a-uuid"] }, maya), { status: 400 })
    await assert.rejects(localPost({ action: "markRecommendationsRead", ids: [inbox[0].id] }), { status: 401 })
    assert.equal((await localPost({ action: "markRecommendationsRead", ids: inbox.map(item => item.id) }, maya)).unreadRecommendationCount, 0)
    assert.equal((await localPost({ action: "markRecommendationsRead", ids: inbox.map(item => item.id) }, maya)).unreadRecommendationCount, 0)
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})

test("hosted unread actions are authenticated, owner-only, bounded and pass exact IDs", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false }
  const first = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
  const second = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
  let countCalls = 0
  const marks: string[][] = []
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json(user)
    const payload = JSON.parse(String(options?.body ?? "{}"))
    if (url.pathname === "/rest/v1/rpc/filmpulse_social" && payload.p_action === "profile_get") {
      return Response.json({ viewer: payload.p_uid ? { handle: "julian", name: "Julian" } : null,
        profile: { handle: payload.p_args.handle, name: "Profile" }, lineup: [] })
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_recommendation_status") {
      assert.equal(payload.p_uid, user.id)
      if (payload.p_action === "count") { countCalls++; return Response.json({ unreadRecommendationCount: 2 }) }
      assert.equal(payload.p_action, "markRead")
      marks.push(payload.p_args.ids)
      return Response.json({ unreadRecommendationCount: 1 })
    }
    throw new Error("Unexpected mocked request")
  })
  assert.equal((await hostedGet(profile("julian"), "fixture-access")).unreadRecommendationCount, 2)
  assert.equal((await hostedGet(profile("maya"), "fixture-access")).unreadRecommendationCount, undefined)
  assert.equal((await hostedGet(profile("julian"))).unreadRecommendationCount, undefined)
  assert.equal(countCalls, 1)
  assert.equal((await hostedPost({ action: "markRecommendationsRead", ids: [first, second] }, "fixture-access")).unreadRecommendationCount, 1)
  assert.deepEqual(marks, [[first, second]])
  await assert.rejects(hostedPost({ action: "markRecommendationsRead", ids: ["bad"] }, "fixture-access"), { status: 400 })
  await assert.rejects(hostedPost({ action: "markRecommendationsRead", ids: Array(101).fill(first) }, "fixture-access"), { status: 400 })
  await assert.rejects(hostedPost({ action: "markRecommendationsRead", ids: [first] }), { status: 401 })
  assert.equal(marks.length, 1)
})
