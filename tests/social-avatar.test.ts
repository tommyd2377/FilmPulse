import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import sharp from "sharp"
import { NextRequest } from "next/server"
import { POST as uploadPhoto } from "../app/api/social/avatar/route"
import { GET as getPhoto } from "../app/api/social/avatar/[handle]/route"
import { localAvatarGet, localAvatarUpload } from "../lib/social/local-avatar"
import { localGet, localPost } from "../lib/social/local"

test("profile photos persist, follow profile changes, and are removed with the account", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-avatar-"))
  process.chdir(directory)
  try {
    const firstPhoto = Buffer.from("synthetic first jpeg")
    const secondPhoto = Buffer.from("synthetic second jpeg")
    await assert.rejects(localAvatarUpload(firstPhoto), { status: 401 })
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    const first = await localAvatarUpload(firstPhoto, maya)
    assert.match(first.viewer!.avatarUrl!, /^\/api\/social\/avatar\/maya\?v=/)
    assert.deepEqual(await localAvatarGet("maya"), firstPhoto)
    assert.equal(await localAvatarGet("julian"), null)
    assert.equal((await localGet(new URLSearchParams({ view: "profile", handle: "maya" }), julian)).profile?.avatarUrl, first.viewer!.avatarUrl)
    assert.equal((await localGet(new URLSearchParams({ view: "session" }), maya)).viewer?.avatarUrl, first.viewer!.avatarUrl)
    await localPost({ action: "block", handle: "julian" }, maya)
    assert.equal(await localAvatarGet("maya", julian), null)
    assert.deepEqual(await localAvatarGet("maya"), firstPhoto)
    const second = await localAvatarUpload(secondPhoto, maya)
    assert.notEqual(second.viewer!.avatarUrl, first.viewer!.avatarUrl)
    assert.deepEqual(await localAvatarGet("maya"), secondPhoto)
    await localPost({ action: "profile", handle: "mayachen", name: "Maya Chen" }, maya)
    assert.equal(await localAvatarGet("maya"), null)
    assert.deepEqual(await localAvatarGet("mayachen"), secondPhoto)
    await localPost({ action: "deleteAccount" }, maya)
    assert.equal(await localAvatarGet("mayachen"), null)
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})

test("avatar HTTP upload validates requests and serves a sanitized, persistent photo", async () => {
  const previous = process.cwd()
  const previousMode = process.env.FILMPULSE_SOCIAL_MODE
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-avatar-http-"))
  process.chdir(directory)
  process.env.FILMPULSE_SOCIAL_MODE = "local"
  const endpoint = "http://localhost:3100/api/social/avatar"
  try {
    const jpeg = await sharp({ create: { width: 32, height: 24, channels: 3, background: "#35a51c" } })
      .jpeg().withMetadata().toBuffer()
    const secondJpeg = await sharp({ create: { width: 24, height: 32, channels: 3, background: "#125daa" } })
      .jpeg().toBuffer()
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const send = (body: Buffer, headers: Record<string, string> = {}) => uploadPhoto(new NextRequest(endpoint, {
      method: "POST",
      headers: { host: "localhost:3100", "content-type": "image/jpeg", ...headers },
      body: new Uint8Array(body),
    }))
    assert.equal((await send(jpeg)).status, 401)
    assert.equal((await send(jpeg, { authorization: `Bearer ${maya}`, origin: "https://attacker.example" })).status, 403)
    assert.equal((await send(jpeg, { authorization: `Bearer ${maya}`, "sec-fetch-site": "cross-site" })).status, 403)
    assert.equal((await send(Buffer.from("not a jpeg"), { authorization: `Bearer ${maya}` })).status, 400)
    assert.equal((await send(jpeg, { authorization: `Bearer ${maya}`, "content-type": "image/png" })).status, 400)
    assert.equal((await send(Buffer.alloc(512 * 1024 + 1), { authorization: `Bearer ${maya}` })).status, 413)
    const saved = await send(jpeg, { authorization: `Bearer ${maya}`, origin: "http://localhost:3100" })
    assert.equal(saved.status, 200)
    const firstUrl = (await saved.json()).viewer.avatarUrl as string
    assert.match(firstUrl, /^\/api\/social\/avatar\/maya\?v=/)
    const read = () => getPhoto(new NextRequest(new URL(firstUrl, endpoint)), { params: Promise.resolve({ handle: "maya" }) })
    const photo = await read()
    assert.equal(photo.status, 200)
    assert.equal(photo.headers.get("content-type"), "image/jpeg")
    assert.equal(photo.headers.get("cache-control"), "no-store")
    const photoBytes = Buffer.from(await photo.arrayBuffer())
    const metadata = await sharp(photoBytes).metadata()
    assert.equal(metadata.width, 512)
    assert.equal(metadata.height, 512)
    assert.equal(metadata.exif, undefined)
    assert.equal((await localGet(new URLSearchParams({ view: "profile", handle: "maya" }))).profile?.avatarUrl, firstUrl)
    const replacement = await send(secondJpeg, { authorization: `Bearer ${maya}` })
    assert.equal(replacement.status, 200)
    assert.notEqual((await replacement.json()).viewer.avatarUrl, firstUrl)
    const replacementBytes = Buffer.from(await (await read()).arrayBuffer())
    assert.notDeepEqual(replacementBytes, photoBytes)
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    await localPost({ action: "block", handle: "julian" }, maya)
    const blocked = await getPhoto(new NextRequest(new URL(firstUrl, endpoint), { headers: { authorization: `Bearer ${julian}` } }), { params: Promise.resolve({ handle: "maya" }) })
    assert.equal(blocked.status, 404)
    assert.equal((await read()).status, 200)
  } finally {
    process.chdir(previous)
    if (previousMode === undefined) delete process.env.FILMPULSE_SOCIAL_MODE
    else process.env.FILMPULSE_SOCIAL_MODE = previousMode
    await rm(directory, { recursive: true, force: true })
  }
})
