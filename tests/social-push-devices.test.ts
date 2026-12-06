import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { localPost } from "../lib/social/local"
import { hostedPost } from "../lib/social/hosted"

test("hosted notification opt-in reports a missing provider and still permits opting out", async t => {
  process.env.FILMPULSE_SOCIAL_MODE = "hosted"
  process.env.FILMPULSE_SUPABASE_URL = "https://supabase.example.test"
  process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY = "fixture-publishable"
  process.env.FILMPULSE_SUPABASE_SECRET_KEY = "fixture-secret"
  delete process.env.FILMPULSE_APNS_TEAM_ID
  delete process.env.FILMPULSE_TERMS_ENFORCEMENT_VERSION
  const deviceActions: string[] = []
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    assert.equal(url.origin, "https://supabase.example.test")
    if (url.pathname === "/auth/v1/user") return Response.json({ id: "00000000-0000-0000-0000-000000000001" })
    assert.equal(url.pathname, "/rest/v1/rpc/filmpulse_push_devices")
    deviceActions.push(JSON.parse(String(options?.body)).p_action)
    return Response.json({ message: "Saved." })
  })
  const registration = { token: "abcd", environment: "sandbox" }
  await assert.rejects(hostedPost({ action: "registerPushDevice", ...registration }, "fixture-access"), { status: 503 })
  await hostedPost({ action: "unregisterPushDevice", ...registration }, "fixture-access")
  assert.deepEqual(deviceActions, ["unregister"])
})

test("local push registration follows the account and cannot be removed by another user", async () => {
  const previous = process.cwd()
  const directory = await mkdtemp(join(tmpdir(), "filmpulse-push-device-"))
  process.chdir(directory)
  try {
    const maya = (await localPost({ action: "verifyCode", email: "maya@example.test", code: "112233" })).session!.accessToken
    const julian = (await localPost({ action: "verifyCode", email: "julian@example.test", code: "112233" })).session!.accessToken
    const registration = { token: "ABCD12", environment: "sandbox" }
    const readDevices = async () => JSON.parse(await readFile(join(directory, ".filmpulse-data/social/demo.json"), "utf8")).pushDevices
    await assert.rejects(localPost({ action: "registerPushDevice", ...registration }), { status: 401 })
    await assert.rejects(localPost({ action: "registerPushDevice", token: "zz", environment: "sandbox" }, maya), { status: 400 })
    await assert.rejects(localPost({ action: "registerPushDevice", token: "abc", environment: "sandbox" }, maya), { status: 400 })
    await assert.rejects(localPost({ action: "registerPushDevice", token: "abcd", environment: "invalid" }, maya), { status: 400 })
    await localPost({ action: "registerPushDevice", ...registration }, maya)
    assert.deepEqual(await readDevices(), [{ token: "abcd12", environment: "sandbox", handle: "maya" }])
    await localPost({ action: "unregisterPushDevice", ...registration }, julian)
    assert.equal((await readDevices()).length, 1)
    await localPost({ action: "registerPushDevice", ...registration }, julian)
    assert.deepEqual(await readDevices(), [{ token: "abcd12", environment: "sandbox", handle: "julian" }])
    await localPost({ action: "unregisterPushDevice", ...registration }, maya)
    assert.equal((await readDevices()).length, 1)
    await localPost({ action: "profile", handle: "julian_new", name: "Julian" }, julian)
    assert.equal((await readDevices())[0].handle, "julian_new")
    await localPost({ action: "deleteAccount" }, julian)
    assert.deepEqual(await readDevices(), [])
  } finally {
    process.chdir(previous)
    await rm(directory, { recursive: true, force: true })
  }
})
