import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { localGet, localPost } from "../lib/social/local"

const q = (values: Record<string, string>) => new URLSearchParams(values)
test("private recommendations enforce follower direction, visibility and deletion", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-recommendations-"))
  process.chdir(directory)
  try {
    await assert.rejects(localGet(q({ view: "recommendationInbox" })), { status: 401 })
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    assert.deepEqual((await localGet(q({ view: "recommendationRecipients" }), julian)).people?.map(p => p.handle), ["maya"])
    assert.deepEqual((await localGet(q({ view: "recommendationRecipients" }), maya)).people, [])
    assert.equal((await localGet(q({ view: "recommendationSearch", kind: "tv", q: "breaking" }), julian)).media?.[0].id, 1396)
    await assert.rejects(localPost({ action: "sendRecommendation", handle: "julian", mediaType: "movie", mediaId: 666277 }, maya), { status: 404 })
    await assert.rejects(localPost({ action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 999999 }, julian), { status: 404 })
    const feedBefore = (await localGet(q({ view: "home" }), maya)).feed
    const payload = { action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 1396 }
    await localPost(payload, julian)
    await localPost(payload, julian)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), maya)).recommendations?.length, 1)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), julian)).recommendations?.length, 0)
    assert.deepEqual((await localGet(q({ view: "home" }), maya)).feed, feedBefore)
    await localPost({ action: "block", handle: "julian" }, maya)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), maya)).recommendations?.length, 0)
    await assert.rejects(localPost(payload, julian), { status: 404 })
    await localPost({ action: "deleteAccount" }, julian)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), maya)).recommendations?.length, 0)
  } finally { process.chdir(previous); await rm(directory, { recursive: true, force: true }) }
})
