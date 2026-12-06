import assert from "node:assert/strict"
import { test } from "node:test"
import { hostedGet, hostedPost } from "../lib/social/hosted"

test("hosted profile edits authenticate the owner and report taken usernames", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false }
  let bioAvailable = false
  let oldProfileWrites = 0
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json(user)
    if (url.pathname === "/rest/v1/rpc/filmpulse_social" || url.pathname === "/rest/v1/rpc/filmpulse_profile_bio") {
      const body = JSON.parse(String(options?.body))
      assert.equal(body.p_uid, user.id)
      if (body.p_action === "home") return Response.json({ feed: [{ id: "entry", kind: "reaction", credit: { handle: "blocked", name: "Blocked", bio: "private from viewer" } }] })
      assert.equal(body.p_action, "profile")
      if (url.pathname.endsWith("filmpulse_social")) oldProfileWrites++
      if (body.p_args.handle === "taken") return Response.json({ code: "23505", message: "duplicate key value violates unique constraint" }, { status: 409 })
      if (body.p_args.bio !== undefined) {
        assert.equal(url.pathname, "/rest/v1/rpc/filmpulse_profile_bio")
        assert.equal(body.p_args.bio, "Film fan\nNew York")
        if (!bioAvailable) return Response.json({ code: "PGRST202", message: "Function not found" }, { status: 404 })
      }
      return Response.json({ viewer: { handle: "maya_new", name: "Maya New" }, message: "Saved." })
    }
    throw new Error("Unexpected network request")
  })
  await assert.rejects(hostedPost({ action: "profile", name: "Maya New", handle: "taken" }, "test-access"), { status: 409, message: "That username is already taken." })
  assert.deepEqual((await hostedPost({ action: "profile", name: "Maya New", handle: "maya_new" }, "test-access")).viewer, { handle: "maya_new", name: "Maya New" })
  const before = oldProfileWrites
  await assert.rejects(hostedPost({ action: "profile", name: "Maya New", handle: "maya_new", bio: " Film fan\r\nNew York " }, "test-access"), { status: 503 })
  assert.equal(oldProfileWrites, before)
  bioAvailable = true
  await hostedPost({ action: "profile", name: "Maya New", handle: "maya_new", bio: " Film fan\r\nNew York " }, "test-access")
  await assert.rejects(hostedPost({ action: "profile", name: "Maya New", handle: "maya_new", bio: "😀".repeat(151) }, "test-access"), { status: 400 })
  assert.equal((await hostedGet(new URLSearchParams({ view: "home" }), "test-access")).feed?.[0].credit?.bio, undefined)
})
