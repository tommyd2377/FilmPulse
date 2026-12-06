import assert from "node:assert/strict"
import { test } from "node:test"
import { NextRequest } from "next/server"
import { GET as start } from "../app/api/social/apple/route"
import { GET as callback } from "../app/api/social/apple/callback/route"
import { safeReturnPath } from "../app/api/social/apple/shared"

test("Apple web redirects accept only known FilmPulse paths", () => {
  assert.equal(safeReturnPath("https://outside.example"), "/")
  assert.equal(safeReturnPath("//outside.example"), "/")
  assert.equal(safeReturnPath("/social/../../outside"), "/")
  assert.equal(safeReturnPath("/social?view=home"), "/?view=home")
  assert.equal(safeReturnPath("/social/film/666277?credit=maya&next=https://outside.example"), "/social/film/666277?credit=maya")
  assert.equal(safeReturnPath("/social/lineup/maya"), "/social/lineup/maya")
  assert.equal(safeReturnPath("/"), "/")
  assert.equal(safeReturnPath("/?view=search&next=https://outside.example"), "/?view=search")
  assert.equal(safeReturnPath("/?view=recommendations"), "/?view=recommendations")
})

test("Apple web PKCE starts and exchanges a code using secure cookies", async () => {
  const variables = ["FILMPULSE_SOCIAL_MODE", "FILMPULSE_WEB_APPLE_ENABLED", "FILMPULSE_WEB_ORIGIN", "FILMPULSE_SUPABASE_URL", "FILMPULSE_SUPABASE_PUBLISHABLE_KEY"] as const
  const previous = Object.fromEntries(variables.map(name => [name, process.env[name]]))
  const originalFetch = globalThis.fetch
  try {
    process.env.FILMPULSE_SOCIAL_MODE = "hosted"
    process.env.FILMPULSE_WEB_APPLE_ENABLED = "true"
    process.env.FILMPULSE_WEB_ORIGIN = "https://filmpulse.test"
    process.env.FILMPULSE_SUPABASE_URL = "https://example.invalid"
    process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-key"
    let calls = 0
    globalThis.fetch = async (input, init) => {
      calls++
      assert.equal(new URL(String(input)).origin, "https://example.invalid")
      const body = JSON.parse(String(init?.body)) as { auth_code: string; code_verifier: string }
      assert.equal(body.auth_code, "fixture-code")
      assert.ok(body.code_verifier)
      return new Response(JSON.stringify({
        access_token: "fixture-access", refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600,
        user: { id: "f6ee786c-e982-400d-b0ba-123412341234", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" },
      }), { status: 200, headers: { "Content-Type": "application/json" } })
    }
    const begin = await start(new NextRequest("https://filmpulse.test/api/social/apple?returnTo=%2Fsocial%2Ffilm%2F666277%3Fcredit%3Dmaya"))
    assert.equal(begin.status, 303)
    const authorization = new URL(begin.headers.get("location")!)
    assert.equal(authorization.origin, "https://example.invalid")
    assert.equal(authorization.searchParams.get("code_challenge_method"), "s256")
    const verifier = begin.cookies.get("filmpulse_apple_pkce")
    const returnPath = begin.cookies.get("filmpulse_apple_return")
    assert.ok(verifier?.value)
    assert.ok(returnPath?.value)
    assert.equal(verifier.httpOnly, true)
    assert.equal(verifier.sameSite, "lax")
    assert.equal(verifier.secure, true)
    const cookie = `filmpulse_apple_pkce=${encodeURIComponent(verifier.value)}; filmpulse_apple_return=${encodeURIComponent(returnPath.value)}`
    const result = await callback(new NextRequest("https://filmpulse.test/api/social/apple/callback?code=fixture-code", { headers: { cookie } }))
    assert.equal(result.status, 303)
    assert.equal(result.headers.get("location"), "https://filmpulse.test/social/film/666277?credit=maya&fpAuth=success")
    assert.equal(result.cookies.get("filmpulse_social_access")?.value, "fixture-access")
    assert.equal(result.cookies.get("filmpulse_social_access")?.httpOnly, true)
    assert.equal(result.cookies.get("filmpulse_apple_pkce")?.value, "")
    const malicious = await start(new NextRequest("https://outside.example/api/social/apple?returnTo=%2Fsocial"))
    assert.equal(malicious.status, 400)
    assert.equal(calls, 1)
  } finally {
    globalThis.fetch = originalFetch
    for (const name of variables) {
      if (previous[name] === undefined) delete process.env[name]
      else process.env[name] = previous[name]
    }
  }
})
