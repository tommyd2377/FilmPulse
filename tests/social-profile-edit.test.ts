import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { localGet, localPost } from "../lib/social/local"

test("renaming a profile preserves its session, relationships and reports", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-profile-edit-"))
  process.chdir(directory)
  try {
    await assert.rejects(localPost({ action: "profile", name: "New Name", handle: "new_name" }), { status: 401 })
    const mayaSession = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    await assert.rejects(localPost({ action: "profile", name: "Maya", handle: "julian" }, mayaSession.accessToken), { status: 409 })
    await localPost({ action: "report", commentId: "sample-comment" }, julian)
    await localPost({ action: "reportProfile", handle: "julian" }, mayaSession.accessToken)
    await localPost({ action: "sendRecommendation", handle: "maya", mediaType: "tv", mediaId: 1396 }, julian)
    const updated = await localPost({ action: "profile", name: "  Maya New  ", handle: "  MAYA_NEW  " }, mayaSession.accessToken)
    assert.equal(updated.viewer?.handle, "maya_new")
    assert.equal(updated.viewer?.name, "Maya New")
    assert.equal((await localGet(new URLSearchParams({ view: "session" }), mayaSession.accessToken)).viewer?.handle, "maya_new")
    assert.equal((await localPost({ action: "refresh", refreshToken: mayaSession.refreshToken })).viewer?.handle, "maya_new")
    assert.equal((await localGet(new URLSearchParams({ view: "profile", handle: "maya_new" }), julian)).profile?.name, "Maya New")
    assert.equal((await localGet(new URLSearchParams({ view: "recommendationInbox" }), mayaSession.accessToken)).recommendations?.length, 1)
    const state = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.equal(state.profileReports[0].reporter, "maya_new")
    assert.equal(state.recommendations[0].recipient, "maya_new")
    assert.equal(state.comments.find((comment: {id: string}) => comment.id === "sample-comment").handle, "maya_new")
    assert.ok(state.accounts.find((account: {handle: string}) => account.handle === "maya_new").following.includes("julian"))
    await localPost({ action: "deleteAccount" }, mayaSession.accessToken)
    assert.equal((await localGet(new URLSearchParams({ view: "session" }), mayaSession.accessToken)).viewer, null)
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})

test("renaming a comment reporter keeps its existing report attached", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-report-rename-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    await localPost({ action: "comment", filmId: 666277, text: "A film comment" }, julian)
    const comments = (await localGet(new URLSearchParams({ view: "film", filmId: "666277" }), maya)).comments!
    const comment = comments.find(item => item.person.handle === "julian")!
    await localPost({ action: "report", commentId: comment.id }, maya)
    await localPost({ action: "profile", name: "Maya New", handle: "maya_new" }, maya)
    await localPost({ action: "report", commentId: comment.id }, maya)
    const state = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.deepEqual(state.reports.map((report: {handle: string}) => report.handle), ["maya_new"])
    await localPost({ action: "deleteAccount" }, maya)
    const after = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.equal(after.reports.length, 0)
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})

test("profile bio is normalized, moderated, visible and preserved for legacy clients", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-profile-bio-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    const profile = { action: "profile", name: "Maya Chen", handle: "maya" }
    await assert.rejects(localPost({ ...profile, bio: "hello" }), { status: 401 })
    await assert.rejects(localPost({ ...profile, bio: "😀".repeat(151) }, maya), { status: 400 })
    await assert.rejects(localPost({ ...profile, bio: "I will kill you" }, maya), { status: 400 })
    await assert.rejects(localPost({ ...profile, bio: null }, maya), { status: 400 })
    const bio = `🎬\n${"😀".repeat(148)}`
    const saved = await localPost({ ...profile, bio: `  🎬\r\n${"😀".repeat(148)}  ` }, maya)
    assert.equal(saved.viewer?.bio, bio)
    assert.equal((await localGet(new URLSearchParams({ view: "profile", handle: "maya" }))).profile?.bio, bio)
    assert.equal((await localGet(new URLSearchParams({ view: "profile", handle: "maya" }), julian)).profile?.bio, bio)
    assert.equal((await localPost(profile, maya)).viewer?.bio, bio)
    await localPost({ action: "block", handle: "julian" }, maya)
    await assert.rejects(localGet(new URLSearchParams({ view: "profile", handle: "maya" }), julian), { status: 404 })
    assert.equal((await localPost({ ...profile, bio: " \r\n " }, maya)).viewer?.bio, "")
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})
