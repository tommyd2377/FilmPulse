import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { localGet, localPost } from "../lib/social/local"

const weekMs = 168 * 60 * 60 * 1000

test("old usernames are reserved for a week, reclaimable by their owner, and released on expiry or deletion", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-username-reservation-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    const path = join(directory, ".filmpulse-data/social/demo.json")
    const before = Date.now()
    await localPost({ action: "profile", handle: "maya_new", name: "Maya" }, maya)
    const after = Date.now()
    const firstState = JSON.parse(await readFile(path, "utf8"))
    const firstHold = firstState.usernameReservations.find((entry: {handle: string}) => entry.handle === "maya")
    assert.ok(firstHold)
    assert.equal(firstHold.owner, "maya@example.test")
    assert.ok(Date.parse(firstHold.expiresAt) >= before + weekMs)
    assert.ok(Date.parse(firstHold.expiresAt) <= after + weekMs)
    await assert.rejects(localPost({ action: "profile", handle: "maya", name: "Julian" }, julian), { status: 409 })
    assert.equal((await localPost({ action: "profile", handle: "MAYA", name: "Maya" }, maya)).viewer?.handle, "maya")
    await assert.rejects(localPost({ action: "profile", handle: "maya_new", name: "Julian" }, julian), { status: 409 })

    await localPost({ action: "profile", handle: "maya_two", name: "Maya" }, maya)
    await localPost({ action: "profile", handle: "maya_three", name: "Maya" }, maya)
    await assert.rejects(localPost({ action: "profile", handle: "maya_two", name: "Julian" }, julian), { status: 409 })
    await assert.rejects(localPost({ action: "profile", handle: "maya", name: "Julian" }, julian), { status: 409 })
    const state = JSON.parse(await readFile(path, "utf8"))
    state.usernameReservations.find((entry: {handle: string}) => entry.handle === "maya_new").expiresAt = new Date(Date.now() - 1).toISOString()
    await writeFile(path, JSON.stringify(state))
    assert.equal((await localPost({ action: "profile", handle: "maya_new", name: "Julian" }, julian)).viewer?.handle, "maya_new")
    await assert.rejects(localPost({ action: "profile", handle: "maya_new", name: "Maya" }, maya), { status: 409 })
    await localPost({ action: "deleteAccount" }, maya)
    const afterDelete = JSON.parse(await readFile(path, "utf8"))
    assert.ok(afterDelete.usernameReservations.every((entry: {owner: string}) => entry.owner !== "maya@example.test"))
    assert.equal((await localPost({ action: "profile", handle: "maya_two", name: "Julian" }, julian)).viewer?.handle, "maya_two")
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})

test("simultaneous username claims have one winner while display names can match", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-username-race-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    const results = await Promise.allSettled([
      localPost({ action: "profile", handle: "shared_handle", name: "Same Name" }, maya),
      localPost({ action: "profile", handle: "shared_handle", name: "Same Name" }, julian),
    ])
    assert.equal(results.filter(result => result.status === "fulfilled").length, 1)
    const rejected = results.find(result => result.status === "rejected")
    assert.ok(rejected && rejected.status === "rejected")
    assert.equal(rejected.reason.status, 409)
    const winner = (await localGet(new URLSearchParams({ view: "profile", handle: "shared_handle" }))).profile!
    assert.equal(winner.name, "Same Name")
    const losingToken = winner.handle === (await localGet(new URLSearchParams({ view: "session" }), maya)).viewer?.handle ? julian : maya
    const loser = await localGet(new URLSearchParams({ view: "session" }), losingToken)
    await localPost({ action: "profile", handle: loser.viewer!.handle, name: "Same Name" }, losingToken)
    assert.equal((await localGet(new URLSearchParams({ view: "session" }), losingToken)).viewer?.name, "Same Name")
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})
