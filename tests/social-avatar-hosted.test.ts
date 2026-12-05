import assert from "node:assert/strict"
import { test } from "node:test"
import sharp from "sharp"
import { NextRequest } from "next/server"
import { POST } from "../app/api/social/avatar/route"

test("hosted photo upload preserves rotated cookies on errors and authenticates once", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false, email: "maya@example.test", identities: [{ provider: "email" }] }
  const viewer = { handle: "maya", name: "Maya Chen" }
  let userRequests = 0, uploads = 0
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://supabase.example.test")
    const body = options?.body ? JSON.parse(String(options.body)) : {}
    if (url.pathname === "/auth/v1/user") {
      userRequests++
      const headers = new Headers(options?.headers)
      return headers.get("authorization") === "Bearer expired" ? Response.json({ msg: "Expired" }, { status: 401 }) : Response.json(user)
    }
    if (url.pathname === "/auth/v1/token") return Response.json({ access_token: "new-access", refresh_token: "new-refresh", token_type: "bearer", expires_in: 3600, user })
    if (url.pathname === "/rest/v1/rpc/filmpulse_social") return Response.json({ viewer })
    if (url.pathname === "/rest/v1/rpc/filmpulse_profile_reports") return Response.json({ accountRestricted: false })
    if (url.pathname === "/rest/v1/rpc/filmpulse_profile_photo") {
      uploads++
      assert.equal(body.p_uid, user.id)
      assert.equal(body.p_action, "set")
      return Response.json({ viewer })
    }
    throw new Error("Unexpected network request")
  })
  const makeRequest = (body: Buffer, cookie: string) => new NextRequest("https://filmpulse.example.test/api/social/avatar", {
    method: "POST",
    headers: { host: "filmpulse.example.test", origin: "https://filmpulse.example.test", "content-type": "image/jpeg", cookie },
    body: new Uint8Array(body),
  })
  const invalid = await POST(makeRequest(Buffer.from("not a jpeg"), "filmpulse_social_access=expired; filmpulse_social_refresh=old-refresh"))
  assert.equal(invalid.status, 400)
  assert.equal(invalid.cookies.get("filmpulse_social_access")?.value, "new-access")
  assert.equal(invalid.cookies.get("filmpulse_social_refresh")?.value, "new-refresh")
  assert.equal(uploads, 0)

  const jpeg = await sharp({ create: { width: 24, height: 24, channels: 3, background: "#35a51c" } }).jpeg().toBuffer()
  userRequests = 0
  const valid = await POST(makeRequest(jpeg, "filmpulse_social_access=new-access; filmpulse_social_refresh=new-refresh"))
  assert.equal(valid.status, 200)
  assert.equal(userRequests, 1)
  assert.equal(uploads, 1)
})
