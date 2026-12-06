import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { localGet, localPost } from "../lib/social/local"
import { TERMS_VERSION } from "../lib/social/terms"
import information from "../ios/FilmPulse/Resources/FilmPulseInformation.json"

test("terms acceptance follows an account across sessions and gates social actions", async () => {
  const previousDirectory = process.cwd()
  const previousMode = process.env.FILMPULSE_SOCIAL_MODE
  const previousPreview = process.env.FILMPULSE_TERMS_PREVIEW
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-terms-"))
  process.chdir(directory)
  process.env.FILMPULSE_SOCIAL_MODE = "local"
  process.env.FILMPULSE_TERMS_PREVIEW = "1"
  try {
    const guest = await localGet(new URLSearchParams({ view: "session" }))
    assert.equal(guest.termsVersion, TERMS_VERSION)
    assert.deepEqual(guest.termsDocument, information.terms)
    assert.deepEqual(guest.privacyDocument, information.privacy)
    assert.equal(guest.needsTerms, false)
    const first = await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })
    assert.equal(first.needsTerms, true)
    assert.deepEqual(first.termsDocument, information.terms)
    assert.deepEqual(first.privacyDocument, information.privacy)
    const token = first.session!.accessToken
    await assert.rejects(localPost({ action: "reaction", filmId: 666277, value: 2 }, token), {
      status: 403,
      message: "Update FilmPulse or sign in at getfilmpulse.vercel.app to accept the current terms, then try again.",
    })
    await assert.rejects(localGet(new URLSearchParams({ view: "recommendationInbox" }), token), { status: 403 })
    await assert.rejects(localPost({ action: "acceptTerms", termsVersion: "outdated" }, token), { status: 400 })
    assert.equal((await localPost({ action: "acceptTerms", termsVersion: TERMS_VERSION }, token)).needsTerms, false)
    const second = await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })
    assert.equal(second.needsTerms, false)
    assert.deepEqual((await localPost({ action: "refresh", refreshToken: second.session!.refreshToken })).termsDocument, information.terms)
    assert.deepEqual((await localPost({ action: "refresh", refreshToken: second.session!.refreshToken })).privacyDocument, information.privacy)
    assert.equal((await localGet(new URLSearchParams({ view: "session" }), second.session!.accessToken)).needsTerms, false)
    await localPost({ action: "reaction", filmId: 666277, value: 2 }, token)
    const saved = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    const account = saved.accounts.find((item: { handle: string }) => item.handle === "maya")
    assert.equal(account.acceptedTermsVersion, TERMS_VERSION)
    assert.ok(account.termsAcceptedAt)
    await localPost({ action: "acceptTerms", termsVersion: TERMS_VERSION }, second.session!.accessToken)
    const repeated = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.equal(repeated.accounts.find((item: { handle: string }) => item.handle === "maya").termsAcceptedAt, account.termsAcceptedAt)
    await localPost({ action: "deleteAccount" }, token)
    const deleted = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.equal(deleted.accounts.some((item: { handle: string }) => item.handle === "maya"), false)
  } finally {
    process.chdir(previousDirectory)
    if (previousMode === undefined) delete process.env.FILMPULSE_SOCIAL_MODE
    else process.env.FILMPULSE_SOCIAL_MODE = previousMode
    if (previousPreview === undefined) delete process.env.FILMPULSE_TERMS_PREVIEW
    else process.env.FILMPULSE_TERMS_PREVIEW = previousPreview
    await rm(directory, { recursive: true, force: true })
  }
})
