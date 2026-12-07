import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { localGet, localPost } from "../lib/social/local"
import { normalizeRecommendationNote } from "../lib/social/moderation"

const q = (values: Record<string, string>) => new URLSearchParams(values)
test("private recommendation notes normalize line endings and reject invalid text", () => {
  assert.equal(normalizeRecommendationNote("  First\r\nsecond\rthird  "), "First\nsecond\nthird")
  assert.equal(normalizeRecommendationNote(" \r\n "), undefined)
  assert.throws(() => normalizeRecommendationNote("hello\0world"), { status: 400 })
  assert.throws(() => normalizeRecommendationNote(null), { status: 400 })
  assert.throws(() => normalizeRecommendationNote("I will kill you"), { status: 400 })
})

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
    const note = "🎬".repeat(250)
    for (const invalid of [note + "!", 7, { text: "private" }]) {
      await assert.rejects(localPost({ ...payload, note: invalid }, julian), { status: 400 })
    }
    assert.equal((await localPost({ ...payload, note: " " + note + " " }, julian)).message, "Recommendation sent.")
    assert.equal((await localPost({ ...payload, note: "Duplicate" }, julian)).message, "Already recommended.")
    const movie = { ...payload, mediaType: "movie", mediaId: 666277 }
    await localPost({ ...movie, note: " \n " }, julian)
    const inbox = (await localGet(q({ view: "recommendationInbox" }), maya)).recommendations!
    assert.equal(inbox.length, 2)
    assert.equal(inbox.find(item => item.media.mediaType === "tv")?.note, note)
    assert.equal(inbox.find(item => item.media.mediaType === "movie")?.note, undefined)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), julian)).recommendations?.length, 0)
    assert.deepEqual((await localGet(q({ view: "home" }), maya)).feed, feedBefore)
    assert.ok(!JSON.stringify(await localGet(q({ view: "profile", handle: "julian" }))).includes(note))
    await localPost({ action: "block", handle: "julian" }, maya)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), maya)).recommendations?.length, 0)
    await assert.rejects(localPost(payload, julian), { status: 404 })
    await localPost({ action: "deleteAccount" }, julian)
    assert.equal((await localGet(q({ view: "recommendationInbox" }), maya)).recommendations?.length, 0)
  } finally { process.chdir(previous); await rm(directory, { recursive: true, force: true }) }
})
