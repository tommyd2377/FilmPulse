import assert from "node:assert/strict"
import { test } from "node:test"
import { NextRequest } from "next/server"
import { GET, POST, DELETE } from "../app/api/social/google/route"

const state = "S".repeat(43)
const challenge = "C".repeat(43)
const verifier = "V".repeat(43)
const endpoint = "https://filmpulse.example.test/api/social/google"
const project = "https://supabase.example.test"

function nativeRequest(body: object, headers: Record<string, string> = {}) {
  return new NextRequest(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-FilmPulse-Client": "ios", ...headers },
    body: JSON.stringify(body),
  })
}

test("native Google sign-in is disabled for local demos and uses a fixed PKCE callback", async () => {
  // This test file runs in its own process and the auth transport is mocked below.
  process.env.FILMPULSE_NATIVE_GOOGLE_ENABLED = "true"
  process.env.FILMPULSE_SUPABASE_URL = project
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable-key"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-server-key"
  process.env.FILMPULSE_SOCIAL_MODE = "local"
  assert.deepEqual(await GET(new NextRequest(endpoint)).json(), { available: false })
  assert.equal((await POST(nativeRequest({ challenge, state }))).status, 503)

  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  assert.deepEqual(await GET(new NextRequest(endpoint)).json(), { available: true })
  assert.equal((await POST(nativeRequest({ challenge: "wrong", state }))).status, 400)
  assert.equal((await POST(nativeRequest({ challenge, state }, { Origin: "https://outside.example.test" }))).status, 403)

  const response = await POST(nativeRequest({ challenge, state, redirectTo: "https://outside.example.test" }))
  const destination = new URL((await response.json()).url)
  assert.equal(destination.origin + destination.pathname, project + "/auth/v1/authorize")
  assert.equal(destination.searchParams.get("provider"), "google")
  assert.equal(destination.searchParams.get("code_challenge"), challenge)
  assert.equal(destination.searchParams.get("code_challenge_method"), "s256")
  assert.equal(destination.searchParams.get("redirect_to"), "filmpulse://oauth/google?state=" + state)
  const deleting = await POST(nativeRequest({ challenge, state, operation: "delete" }))
  assert.equal(new URL((await deleting.json()).url).searchParams.get("prompt"), "select_account")
})

test("native Google exchanges the code and verifier and returns the existing app session", async t => {
  const profile = { handle: "maya", name: "Maya Chen" }
  const providerUser = { id: "person-id", is_anonymous: false, identities: [{ provider: "google" }] }
  const paths: string[] = []
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, project)
    paths.push(url.pathname)
    if (url.pathname === "/auth/v1/token") {
      assert.equal(url.searchParams.get("grant_type"), "pkce")
      assert.deepEqual(JSON.parse(String(init?.body)), { auth_code: "fixture-code", code_verifier: verifier })
      return Response.json({ access_token: "fixture-access", refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, user: providerUser })
    }
    if (url.pathname === "/auth/v1/user") return Response.json(providerUser)
    if (url.pathname === "/rest/v1/rpc/filmpulse_profile_reports") return Response.json({ accountRestricted: false })
    if (url.pathname === "/rest/v1/rpc/filmpulse_social") {
      assert.equal(JSON.parse(String(init?.body)).p_uid, providerUser.id)
      return Response.json({ viewer: profile })
    }
    throw new Error("Unexpected mock request.")
  })
  assert.equal((await POST(nativeRequest({ code: "fixture-code", verifier: "short", state }))).status, 400)
  const response = await POST(nativeRequest({ code: "fixture-code", verifier, state }))
  assert.equal(response.status, 200)
  assert.equal(response.headers.has("set-cookie"), false)
  assert.deepEqual(await response.json(), {
    viewer: profile,
    needsProfile: false,
    accountDeletionMethod: "google",
    accountRestricted: false,
    session: { accessToken: "fixture-access", refreshToken: "fixture-refresh" },
  })
  assert.deepEqual(paths, ["/auth/v1/token", "/auth/v1/user", "/rest/v1/rpc/filmpulse_social", "/rest/v1/rpc/filmpulse_profile_reports"])
  providerUser.identities = [{ provider: "apple" }]
  assert.equal((await POST(nativeRequest({ code: "fixture-code", verifier, state }))).status, 401)
})


test("Google deletion requires current Google account and matched fresh identity", async t => {
  const userId = "00000000-0000-0000-0000-000000000001"
  const google = { provider: "google", identity_data: { sub: "google-subject" } }
  let current = { id: userId, is_anonymous: false, identities: [google] }
  let confirmed = structuredClone(current)
  const calls: string[] = []
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    calls.push((init?.method || "GET") + " " + url.pathname)
    if (url.pathname === "/auth/v1/user") return Response.json(current)
    if (url.pathname === "/auth/v1/token") return Response.json({ access_token: "new-access", refresh_token: "new-refresh", token_type: "bearer", expires_in: 3600, user: confirmed })
    if (url.pathname === "/auth/v1/logout") return new Response(null, { status: 204 })
    if (url.pathname === "/auth/v1/admin/users/" + userId) return init?.method === "DELETE" ? new Response(null, { status: 204 }) : Response.json(current)
    throw new Error("Unexpected request: " + url.pathname)
  })
  const request = (headers: Record<string, string> = {}) => new NextRequest(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json", "X-FilmPulse-Client": "ios", ...headers }, body: JSON.stringify({ code: "fixture-code", verifier, state }) })
  assert.equal((await DELETE(request())).status, 403)
  confirmed = { ...confirmed, id: "00000000-0000-0000-0000-000000000002" }
  assert.equal((await DELETE(request({ Authorization: "Bearer current-token" }))).status, 403)
  assert.equal(calls.some(call => call.includes("/logout")), false)
  confirmed = { ...confirmed, id: userId, identities: [{ provider: "google", identity_data: { sub: "different" } }] }
  assert.equal((await DELETE(request({ Authorization: "Bearer current-token" }))).status, 403)
  current = { ...current, identities: [google, { provider: "apple", identity_data: { sub: "apple" } }] }
  assert.equal((await DELETE(request({ Authorization: "Bearer current-token" }))).status, 403)
  current = { ...current, identities: [google, { provider: "email", identity_data: { sub: "email" } }] }
  assert.equal((await DELETE(request({ Authorization: "Bearer current-token" }))).status, 403)
  current = { ...current, identities: [google] }; confirmed = structuredClone(current)
  const response = await DELETE(request({ Authorization: "Bearer current-token" }))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { viewer: null, message: "Account deleted." })
  assert.equal(response.headers.has("set-cookie"), false)
  assert.equal(calls.filter(call => call.includes("/logout")).length, 1)
  assert.equal(calls.filter(call => call.startsWith("DELETE ")).length, 1)
})
