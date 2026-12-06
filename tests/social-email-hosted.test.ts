import assert from "node:assert/strict"
import { test } from "node:test"
import { NextRequest } from "next/server"
import { GET, POST } from "../app/api/social/route"

test("hosted email codes handle new and returning profiles on web and iOS", async t => {
  // This test runs in its own process and replaces every network request.
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  let viewer: { handle: string; name: string } | null = null
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false, email: "maya@example.test", identities: [{ provider: "email" }] }
  let requests = 0, verifies = 0, restricted = false
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://supabase.example.test")
    const body = options?.body ? JSON.parse(String(options.body)) : {}
    if (url.pathname === "/auth/v1/otp") { requests++; assert.equal(body.email, "maya@example.test"); return Response.json({}) }
    if (url.pathname === "/auth/v1/user") return Response.json(user)
    if (url.pathname === "/auth/v1/verify") {
      verifies++
      assert.equal(body.email, "maya@example.test")
      assert.equal(body.type, "email")
      if (body.token !== "112233") return Response.json({ msg: "Token expired or invalid", error_code: "otp_expired" }, { status: 403 })
      return Response.json({ access_token: "test-access", refresh_token: "test-refresh", token_type: "bearer", expires_in: 3600, user })
    }
    if (url.pathname === "/rest/v1/rpc/filmpulse_profile_reports") return Response.json({ accountRestricted: restricted })
    if (url.pathname === "/rest/v1/rpc/filmpulse_recommendation_status") return Response.json({ unreadRecommendationCount: 0 })
    if (url.pathname === "/rest/v1/rpc/filmpulse_social") {
      assert.equal(body.p_uid, user.id)
      if (body.p_action === "profile_get") return Response.json({ viewer, profile: viewer, shared: [{ id: 1, title: "Film", year: null, posterUrl: null }] })
      assert.equal(body.p_action, "session"); return Response.json({ viewer })
    }
    throw new Error("Unexpected network request")
  })
  const request = (body: object, native: boolean) => new NextRequest("https://filmpulse.example.test/api/social", { method: "POST", headers: { "Content-Type": "application/json", ...(native ? { "X-FilmPulse-Client": "ios" } : { Origin: "https://filmpulse.example.test", Host: "filmpulse.example.test" }) }, body: JSON.stringify(body) })
  for (const native of [false, true]) {
    const sent = await POST(request({ action: "emailCode", email: "Maya@Example.Test" }, native))
    assert.equal(sent.status, 200)
    assert.equal((await sent.json()).message, "Check your email for a sign-in code.")
  }
  assert.equal(requests, 2)
  const invalid = await POST(request({ action: "verifyCode", email: "maya@example.test", code: "expired" }, false))
  assert.equal(invalid.status, 401)
  assert.equal(invalid.headers.has("set-cookie"), false)
  const beforeDelete = verifies
  const failedDeletion = await POST(new NextRequest("https://filmpulse.example.test/api/social", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://filmpulse.example.test", host: "filmpulse.example.test", cookie: "filmpulse_social_access=test-access; filmpulse_social_refresh=test-refresh" },
    body: JSON.stringify({ action: "deleteAccount", email: "maya@example.test", code: "expired" }),
  }))
  assert.equal(failedDeletion.status, 401)
  assert.equal(verifies - beforeDelete, 1)
  assert.equal(failedDeletion.headers.has("set-cookie"), false)
  const newcomer = await POST(request({ action: "verifyCode", email: "maya@example.test", code: "112233" }, true))
  const newBody = await newcomer.json()
  assert.equal(newBody.needsProfile, true)
  assert.equal(newBody.viewer, null)
  assert.deepEqual(newBody.session, { accessToken: "test-access", refreshToken: "test-refresh" })
  viewer = { handle: "maya", name: "Maya Chen" }
  const returning = await POST(request({ action: "verifyCode", email: "maya@example.test", code: "112233" }, false))
  const returningBody = await returning.json()
  assert.equal(returningBody.needsProfile, false)
  assert.deepEqual(returningBody.viewer, viewer)
  assert.equal(returningBody.session, undefined)
  assert.equal(returning.cookies.get("filmpulse_social_access")?.value, "test-access")
  assert.equal(returning.cookies.get("filmpulse_social_refresh")?.httpOnly, true)
  const ownProfile = await GET(new NextRequest("https://filmpulse.example.test/api/social?view=profile&handle=maya", { headers: { Authorization: "Bearer test-access" } }))
  assert.deepEqual((await ownProfile.json()).shared, [])
  restricted = true; viewer = null
  const restrictedSession = await GET(new NextRequest("https://filmpulse.example.test/api/social?view=session", { headers: { Authorization: "Bearer test-access" } }))
  assert.deepEqual(await restrictedSession.json(), { viewer: null, accountRestricted: true, needsProfile: false, accountDeletionMethod: "email" })
  const restrictedSignIn = await POST(request({ action: "verifyCode", email: "maya@example.test", code: "112233" }, true))
  const restrictedBody = await restrictedSignIn.json()
  assert.equal(restrictedBody.accountRestricted, true)
  assert.equal(restrictedBody.needsProfile, false)
  assert.equal(restrictedBody.viewer, null)
  assert.ok(restrictedBody.session)
})
