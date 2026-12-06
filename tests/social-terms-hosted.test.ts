import assert from "node:assert/strict"
import { test } from "node:test"
import { hostedGet, hostedPost } from "../lib/social/hosted"
import { TERMS_VERSION } from "../lib/social/terms"
import information from "../ios/FilmPulse/Resources/FilmPulseInformation.json"

test("hosted profile creation requires the current accepted terms when enabled", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  process.env.FILMPULSE_TERMS_ENFORCEMENT_VERSION = TERMS_VERSION
  const user = { id: "00000000-0000-0000-0000-000000000001", is_anonymous: false }
  let viewer: { handle: string; name: string } | null = null
  let acceptedVersion: string | null = null
  let accountRestricted = false
  let creations = 0
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json(user)
    const body = JSON.parse(String(options?.body || "{}"))
    if (url.pathname === "/rest/v1/rpc/filmpulse_social" && body.p_action === "session") return Response.json({ viewer })
    if (url.pathname === "/rest/v1/rpc/filmpulse_profile_reports") return Response.json({ accountRestricted })
    if (url.pathname === "/rest/v1/rpc/filmpulse_terms") {
      if (body.p_action === "status") return Response.json({ acceptedVersion })
      if (body.p_action === "createProfile") {
        creations++
        viewer = { handle: body.p_args.handle, name: body.p_args.name }
        acceptedVersion = body.p_args.version
        return Response.json({ viewer })
      }
      if (body.p_action === "accept") {
        acceptedVersion = body.p_args.version
        return Response.json({})
      }
    }
    throw new Error("Unexpected network request")
  })
  try {
    const session = await hostedGet(new URLSearchParams({ view: "session" }), "test-access")
    assert.equal(session.needsProfile, true)
    assert.equal(session.termsVersion, TERMS_VERSION)
    assert.deepEqual(session.termsDocument, information.terms)
    assert.deepEqual(session.privacyDocument, information.privacy)
    const profile = { action: "profile", name: "New Person", handle: "new_person" }
    await assert.rejects(hostedPost(profile, "test-access"), { status: 400 })
    await assert.rejects(hostedPost({ ...profile, termsVersion: "old" }, "test-access"), { status: 400 })
    assert.equal(creations, 0)
    const created = await hostedPost({ ...profile, termsVersion: TERMS_VERSION }, "test-access")
    assert.equal(created.needsTerms, false)
    assert.deepEqual(created.termsDocument, information.terms)
    assert.deepEqual(created.privacyDocument, information.privacy)
    assert.equal(creations, 1)
    assert.equal((await hostedGet(new URLSearchParams({ view: "session" }), "test-access")).needsTerms, false)
    acceptedVersion = "old"
    assert.equal((await hostedGet(new URLSearchParams({ view: "session" }), "test-access")).needsTerms, true)
    await assert.rejects(hostedPost({ action: "reaction", filmId: 666277, value: 2 }, "test-access"), { status: 403 })
    await assert.rejects(hostedPost({ action: "acceptTerms" }, "test-access"), { status: 400 })
    assert.equal((await hostedPost({ action: "acceptTerms", termsVersion: TERMS_VERSION }, "test-access")).needsTerms, false)
    accountRestricted = true
    await assert.rejects(hostedPost({ action: "reaction", filmId: 666277, value: 2 }, "test-access"), {
      status: 403,
      message: "This profile is unavailable.",
    })
    accountRestricted = false
    process.env.FILMPULSE_TERMS_ENFORCEMENT_VERSION = "old"
    await assert.rejects(hostedPost({ action: "reaction", filmId: 666277, value: 2 }, "test-access"), { status: 503 })
    delete process.env.FILMPULSE_TERMS_ENFORCEMENT_VERSION
    const disabled = await hostedGet(new URLSearchParams({ view: "session" }), "test-access")
    assert.equal(disabled.termsVersion, undefined)
    assert.equal(disabled.termsDocument, undefined)
    assert.equal(disabled.privacyDocument, undefined)
  } finally {
    delete process.env.FILMPULSE_TERMS_ENFORCEMENT_VERSION
  }
})
