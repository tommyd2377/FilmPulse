import assert from "node:assert/strict"
import { test } from "node:test"
import { NextRequest } from "next/server"
import { GET, POST } from "../app/api/social/google/web/route"
import { GET as callback } from "../app/api/social/google/web/callback/route"

const base = "https://filmpulse.test"
const uid = "00000000-0000-0000-0000-000000000001"
const google = { provider: "google", identity_data: { sub: "google-subject" } }
const tokenUser = { id: uid, aud: "authenticated", is_anonymous: false, identities: [google] }
const names = ["FILMPULSE_SOCIAL_MODE", "FILMPULSE_WEB_GOOGLE_ENABLED", "FILMPULSE_WEB_ORIGIN", "FILMPULSE_SUPABASE_URL", "FILMPULSE_SUPABASE_PUBLISHABLE_KEY", "FILMPULSE_SUPABASE_SECRET_KEY"] as const

test("Google browser PKCE and private deletion reauthentication", async t => {
  for (const [key, value] of Object.entries({ FILMPULSE_SOCIAL_MODE: "hosted", FILMPULSE_WEB_GOOGLE_ENABLED: "true", FILMPULSE_WEB_ORIGIN: base, FILMPULSE_SUPABASE_URL: "https://supabase.example.test", FILMPULSE_SUPABASE_PUBLISHABLE_KEY: "fixture-key", FILMPULSE_SUPABASE_SECRET_KEY: "fixture-secret" })) process.env[key] = value
  t.after(() => { for (const name of names) delete process.env[name] })
  let current = structuredClone(tokenUser), confirmed = structuredClone(tokenUser)
  let deletes = 0
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json(current)
    if (url.pathname === "/auth/v1/token") return Response.json({ access_token: "new-access", refresh_token: "new-refresh", token_type: "bearer", expires_in: 3600, user: confirmed })
    if (url.pathname === "/auth/v1/logout") return new Response(null, { status: 204 })
    if (url.pathname === "/auth/v1/admin/users/" + uid) {
      if (options?.method === "DELETE") { deletes++; return new Response(null, { status: 204 }) }
      return Response.json(current)
    }
    throw new Error("Unexpected request")
  })
  assert.deepEqual(await (await GET(new NextRequest(base + "/api/social/google/web?check=1"))).json(), { available: true })
  const start = await GET(new NextRequest(base + "/api/social/google/web?returnTo=%2Fsocial%2Ffilm%2F666277"))
  assert.equal(start.status, 303)
  assert.equal(new URL(start.headers.get("location")!).searchParams.get("provider"), "google")
  assert.ok(start.cookies.get("filmpulse_google_web_pkce")?.httpOnly)
  const cookie = (...keys: string[]) => keys.map(key => `${key}=${encodeURIComponent(start.cookies.get(key)?.value || "")}`).join("; ")
  const logged = await callback(new NextRequest(base + "/api/social/google/web/callback?code=test-code", { headers: { cookie: cookie("filmpulse_google_web_pkce", "filmpulse_google_web_return") } }))
  assert.match(logged.headers.get("location")!, /fpAuth=success/)
  assert.equal(logged.cookies.get("filmpulse_social_access")?.value, "new-access")
  const request = (origin: string) => new NextRequest(base + "/api/social/google/web", { method: "POST", headers: { origin, cookie: "filmpulse_social_access=current-token", "content-type": "application/json" }, body: JSON.stringify({ operation: "delete", returnTo: "/social" }) })
  assert.equal((await POST(request("https://outside.test"))).status, 403)
  const deletion = await POST(request(base))
  assert.equal(deletion.status, 200)
  assert.equal(new URL((await deletion.json()).url).searchParams.get("prompt"), "select_account")
  const deleteCookie = ["filmpulse_google_web_pkce", "filmpulse_google_web_return", "filmpulse_google_web_delete"].map(key => `${key}=${encodeURIComponent(deletion.cookies.get(key)?.value || "")}`).join("; ")
  confirmed = { ...confirmed, identities: [{ provider: "google", identity_data: { sub: "different" } }] }
  const mismatch = await callback(new NextRequest(base + "/api/social/google/web/callback?code=test-code", { headers: { cookie: deleteCookie } }))
  assert.match(mismatch.headers.get("location")!, /fpDelete=error/)
  assert.equal(deletes, 0)
  confirmed = structuredClone(current)
  const removed = await callback(new NextRequest(base + "/api/social/google/web/callback?code=test-code", { headers: { cookie: deleteCookie } }))
  assert.match(removed.headers.get("location")!, /fpDelete=success/)
  assert.equal(deletes, 1)
  assert.equal(removed.cookies.get("filmpulse_social_access")?.value, "")
  current = { ...current, identities: [google, { provider: "apple", identity_data: { sub: "apple" } }] }
  assert.equal((await POST(request(base))).status, 403)
})
