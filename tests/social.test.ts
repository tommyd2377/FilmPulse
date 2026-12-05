import assert from "node:assert/strict"
import { generateKeyPairSync } from "node:crypto"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { NextRequest } from "next/server"
import { GET, POST } from "../app/api/social/route"
import { revokeAppleAccount } from "../lib/social/apple"
import { localGet, localModerateComment, localPost } from "../lib/social/local"

const q = (values: Record<string, string>) => new URLSearchParams(values)

test("guest lineup, sign in, credited reaction and follow feed work offline", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-social-test-"))
  process.chdir(directory)
  try {
    const guest = await localGet(q({ view: "profile", handle: "maya" }))
    assert.equal(guest.viewer, null)
    assert.equal(guest.lineup?.[0].id, 666277)
    const recommended = await localGet(q({ view: "film", filmId: "666277", credit: "maya" }))
    assert.equal(recommended.recommendation?.person.handle, "maya")
    assert.equal(recommended.recommendation?.rank, 1)
    assert.equal((await localGet(q({ view: "film", filmId: "666277", credit: "julian" }))).recommendation, undefined)
    assert.equal(guest.feed, undefined)
    assert.equal(guest.likes, undefined)
    assert.equal(guest.dislikes, undefined)
    assert.equal(guest.shared, undefined)
    await assert.rejects(localGet(q({ view: "people", handle: "maya", kind: "following" })), { status: 401 })
    await assert.rejects(localPost({ action: "reaction", filmId: 666277, value: 2 }), { status: 401 })
    await assert.rejects(localPost({ action: "verifyCode", email: "julian@example.test", code: "bad" }), { status: 401 })
    const julian = await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })
    const token = julian.session!.accessToken
    await localPost({ action: "reaction", filmId: 666277, value: 2, credit: "maya" }, token)
    const film = await localGet(q({ view: "film", filmId: "666277" }), token)
    assert.equal(film.ownReaction, 2)
    const maya = await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })
    assert.deepEqual((await localGet(q({ view: "profile", handle: "maya" }), maya.session!.accessToken)).shared, [])
    const feed = await localGet(q({ view: "home" }), maya.session!.accessToken)
    assert.equal(feed.feed?.[0].person.handle, "julian")
    const picks = await localGet(q({ view: "popular", kind: "friends" }), maya.session!.accessToken)
    assert.equal(picks.films?.[0].recommendedBy?.[0].handle, "julian")
    assert.deepEqual((await localGet(q({ view: "people", handle: "maya", kind: "following" }), maya.session!.accessToken)).people?.map(person => person.handle), ["julian"])
    await localPost({ action: "reaction", filmId: 666277, value: 2 }, token)
    assert.equal((await localGet(q({ view: "home" }), maya.session!.accessToken)).feed?.length, feed.feed?.length)
    assert.equal(feed.feed?.[0].credit?.handle, "maya")
    await assert.rejects(localPost({ action: "lineup", filmIds: [666277, 666277] }, token), { status: 400 })
    await localPost({ action: "lineup", filmIds: [666277, 965150] }, token)
    assert.deepEqual((await localGet(q({ view: "profile", handle: "julian" }))).lineup?.map(item => item.id), [666277, 965150])
    await assert.rejects(localPost({ action: "comment", filmId: 666277, text: "I will kill you" }, token), { status: 400 })
    await localPost({ action: "comment", filmId: 666277, text: "A moving film." }, token)
    const postedComment = (await localGet(q({ view: "film", filmId: "666277" }))).comments?.[0]
    assert.equal(postedComment?.text, "A moving film.")
    await localPost({ action: "report", commentId: postedComment!.id }, maya.session!.accessToken)
    await localModerateComment(postedComment!.id, true)
    assert.equal((await localGet(q({ view: "film", filmId: "666277" }))).comments?.some(item => item.id === postedComment!.id), false)
    assert.equal((await localGet(q({ view: "home" }), maya.session!.accessToken)).feed?.some(item => item.text === "A moving film."), false)
    assert.equal((await localGet(q({ view: "profile", handle: "julian" }), maya.session!.accessToken)).feed?.some(item => item.text === "A moving film."), false)
    await localModerateComment(postedComment!.id, false)
    assert.equal((await localGet(q({ view: "film", filmId: "666277" }))).comments?.some(item => item.id === postedComment!.id), true)
    assert.equal((await localGet(q({ view: "search", kind: "users", q: "Julian" }))).people?.[0].handle, "julian")
    await localPost({ action: "block", handle: "julian" }, maya.session!.accessToken)
    assert.equal((await localGet(q({ view: "film", filmId: "666277", credit: "julian" }), maya.session!.accessToken)).recommendation, undefined)
    await assert.rejects(localGet(q({ view: "profile", handle: "julian" }), maya.session!.accessToken), { status: 404 })
    await localPost({ action: "signOut", refreshToken: julian.session!.refreshToken }, token)
    assert.equal((await localGet(q({ view: "session" }), token)).viewer, null)
  } finally { process.chdir(previous); await rm(directory, { recursive: true, force: true }) }
})

test("HTTP cookies, native bearer sessions and origin guard work in local mode", async () => {
  const previous = process.cwd(), oldMode = process.env.FILMPULSE_SOCIAL_MODE, oldNodeEnv = process.env.NODE_ENV
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-social-route-test-"))
  process.chdir(directory)
  process.env.FILMPULSE_SOCIAL_MODE = "local"
  Object.assign(process.env, { NODE_ENV: "development" })
  const request = (path: string, options: ConstructorParameters<typeof NextRequest>[1] = {}) => new NextRequest(`http://localhost:3000/api/social${path}`, options)
  try {
    assert.equal((await GET(request("?view=profile&handle=maya"))).status, 200)
    const body = JSON.stringify({ action: "verifyCode", email: "julian@example.test", code: "112233" })
    const web = await POST(request("", { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000" }, body }))
    assert.equal(web.status, 200)
    assert.equal((await web.json()).session, undefined)
    assert.match(web.headers.get("set-cookie")!, /HttpOnly/)
    const webRefresh = web.cookies.get("filmpulse_social_refresh")!.value
    const resumed = await GET(request("?view=session", { headers: { cookie: "filmpulse_social_refresh=" + webRefresh } }))
    assert.equal((await resumed.json()).viewer.handle, "julian")
    assert.ok(resumed.cookies.get("filmpulse_social_access"))
    const signedOut = await GET(request("?view=profile&handle=maya", { headers: { cookie: "filmpulse_social_refresh=invalid" } }))
    assert.equal((await signedOut.json()).viewer, null)
    assert.equal(signedOut.status, 200)
    const native = await POST(request("", { method: "POST", headers: { "content-type": "application/json", "x-filmpulse-client": "ios" }, body }))
    const session = (await native.json()).session
    const reaction = await POST(request("", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${session.accessToken}` }, body: JSON.stringify({ action: "reaction", filmId: 666277, value: 2 }) }))
    assert.equal(reaction.status, 200)
    const denied = await POST(request("", { method: "POST", headers: { origin: "https://other.example", host: "localhost:3000" }, body: "{}" }))
    assert.equal(denied.status, 403)
    Object.assign(process.env, { NODE_ENV: "production" })
    assert.equal((await GET(request("?view=profile&handle=maya"))).status, 503)
  } finally {
    process.chdir(previous)
    if (oldMode === undefined) delete process.env.FILMPULSE_SOCIAL_MODE; else process.env.FILMPULSE_SOCIAL_MODE = oldMode
    if (oldNodeEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV"); else Object.assign(process.env, { NODE_ENV: oldNodeEnv })
    await rm(directory, { recursive: true, force: true })
  }
})

test("Apple code exchange revokes only the verified subject", async () => {
  const key = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey.export({ type: "pkcs8", format: "pem" }).toString()
  const settings = { clientId: "com.example.filmpulse", teamId: "TESTTEAM", keyId: "TESTKEY", privateKey: key }
  const jwt = (subject: string) => `e30.${Buffer.from(JSON.stringify({ sub: subject, aud: settings.clientId, iss: "https://appleid.apple.com", exp: Math.floor(Date.now() / 1000) + 300 })).toString("base64url")}.signature`
  const calls: string[] = []
  const fakeFetch: typeof fetch = async (url) => {
    calls.push(String(url))
    return new Response(calls.length === 1 ? JSON.stringify({ id_token: jwt("subject-1"), refresh_token: "fake-refresh" }) : "", { status: 200 })
  }
  await revokeAppleAccount("fake-code", "subject-1", settings, fakeFetch)
  assert.deepEqual(calls, ["https://appleid.apple.com/auth/token", "https://appleid.apple.com/auth/revoke"])
  let attempts = 0
  const wrongUser: typeof fetch = async () => { attempts++; return new Response(JSON.stringify({ id_token: jwt("other"), refresh_token: "fake-refresh" }), { status: 200 }) }
  await assert.rejects(revokeAppleAccount("fake-code", "subject-1", settings, wrongUser), { status: 403 })
  assert.equal(attempts, 1)
})

test("home feed cursors page without duplicates when new activity arrives", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-social-pages-"))
  process.chdir(directory)
  try {
    const julian = await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })
    const maya = await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })
    for (let index = 0; index < 102; index++) {
      await localPost({ action: "comment", filmId: 666277, text: `Comment ${index}` }, julian.session!.accessToken)
    }
    const first = await localGet(q({ view: "home" }), maya.session!.accessToken)
    assert.equal(first.feed?.length, 50)
    assert.ok(first.nextCursor)
    await localPost({ action: "comment", filmId: 666277, text: "Newer than the page" }, julian.session!.accessToken)
    const second = await localGet(q({ view: "home", cursor: first.nextCursor! }), maya.session!.accessToken)
    assert.equal(second.feed?.length, 50)
    assert.ok(second.nextCursor)
    const third = await localGet(q({ view: "home", cursor: second.nextCursor! }), maya.session!.accessToken)
    assert.equal(third.feed?.length, 3)
    assert.equal(third.nextCursor, null)
    const all = [...first.feed!, ...second.feed!, ...third.feed!]
    assert.equal(new Set(all.map(item => item.id)).size, 103)
    assert.equal(all.some(item => item.text === "Newer than the page"), false)
    await assert.rejects(localGet(q({ view: "home", cursor: "missing" }), maya.session!.accessToken), { status: 400 })
  } finally { process.chdir(previous); await rm(directory, { recursive: true, force: true }) }
})
