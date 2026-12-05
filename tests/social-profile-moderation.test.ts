import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { test } from "node:test"
import { localGet, localPost } from "../lib/social/local"

test("profile reports are private, deduplicated, and screen harmful profile text", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-profile-report-"))
  process.chdir(directory)
  try {
    await assert.rejects(localPost({ action: "reportProfile", handle: "julian" }), { status: 401 })
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    await assert.rejects(localPost({ action: "reportProfile", handle: "maya" }, maya), { status: 404 })
    await assert.rejects(localPost({ action: "profile", name: "I will kill you", handle: "maya" }, maya), { status: 400 })
    await assert.rejects(localPost({ action: "profile", name: "Maya", handle: "test_nigger" }, maya), { status: 400 })
    assert.equal((await localPost({ action: "reportProfile", handle: "julian" }, maya)).message, "Profile reported. Thank you.")
    await localPost({ action: "reportProfile", handle: "julian" }, maya)
    const stored = JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8"))
    assert.equal(stored.profileReports.length, 1)
    const publicProfile = await localGet(new URLSearchParams({ view: "profile", handle: "julian" }))
    assert.equal("profileReports" in publicProfile, false)
    await localPost({ action: "block", handle: "julian" }, maya)
    await assert.rejects(localPost({ action: "reportProfile", handle: "julian" }, maya), { status: 404 })
  } finally { process.chdir(previous); await rm(directory, { recursive: true, force: true }) }
})
