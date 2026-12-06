import test from "node:test"
import assert from "node:assert/strict"
import { generateKeyPairSync, verify } from "node:crypto"
import { EventEmitter } from "node:events"
import { connect } from "node:http2"
import { apnsConfigFromEnvironment, dispatchRecommendationPush, sendToAPNs } from "../lib/social/recommendation-push"

const sender = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa"
const recipient = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb"
const registrationId = "cccccccc-cccc-4ccc-cccc-cccccccccccc"
const device = { token: "abcd12", environment: "production" as const, registrationId }
const recommendation = { handle: "friend", mediaType: "tv" as const, mediaId: 52 }
const sent = { message: "Recommendation sent." }
const now = 1_800_000_000_000
const pair = generateKeyPairSync("ec", { namedCurve: "P-256", privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } })
const config = { teamId: "ABCDEFGHIJ", keyId: "1234567890", privateKey: pair.privateKey }

function database() {
  const calls: Array<Record<string, unknown>> = []
  return {
    calls,
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, ...args })
      return { data: args.p_action === "targets" ? { recipientUserId: recipient, devices: [device] } : {}, error: null }
    },
  }
}

test("a new recommendation sends one generic, properly signed notification", async () => {
  const db = database()
  const deliveries: Array<{ token: string; payload: string; target: typeof device }> = []
  await dispatchRecommendationPush(db, sender, recommendation, sent, config, async (target, token, payload) => {
    deliveries.push({ target: target as typeof device, token, payload })
    return { status: 200 }
  }, now)
  assert.equal(deliveries.length, 1)
  assert.equal(deliveries[0].target.environment, "production")
  assert.deepEqual(JSON.parse(deliveries[0].payload), {
    aps: { alert: { title: "FilmPulse", body: "You have a new recommendation." }, sound: "default" },
    type: "recommendation",
    recipientUserId: recipient,
  })
  const [header, claims, signature] = deliveries[0].token.split(".")
  assert.deepEqual(JSON.parse(Buffer.from(header, "base64url").toString()), { alg: "ES256", kid: config.keyId })
  assert.deepEqual(JSON.parse(Buffer.from(claims, "base64url").toString()), { iss: config.teamId, iat: now / 1000 })
  assert.ok(verify("sha256", Buffer.from(header + "." + claims), { key: pair.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")))
  assert.equal(db.calls.length, 1)
})

test("duplicates and incomplete configuration never look up or send a push", async () => {
  const db = database()
  let count = 0
  const transport = async () => { count++; return { status: 200 } }
  await dispatchRecommendationPush(db, sender, recommendation, { message: "Already recommended." }, config, transport, now)
  await dispatchRecommendationPush(db, sender, recommendation, sent, null, transport, now)
  assert.equal(count, 0)
  assert.equal(db.calls.length, 0)
  assert.equal(apnsConfigFromEnvironment({ FILMPULSE_APNS_TEAM_ID: "bad" }), null)
})

test("only an authoritative APNs 410 with timestamp disables the exact registration", async () => {
  for (const status of [
    { status: 400, reason: "BadDeviceToken" },
    { status: 403, reason: "ExpiredProviderToken" },
    { status: 410, reason: "Unregistered" },
    { status: 410, reason: "Unregistered", timestamp: now + 4001 },
  ]) {
    const db = database()
    await dispatchRecommendationPush(db, sender, recommendation, sent, config, async () => status, now)
    assert.equal(db.calls.length, 1)
  }
  const db = database()
  await dispatchRecommendationPush(db, sender, recommendation, sent, config,
    async () => ({ status: 410, reason: "Unregistered", timestamp: now - 1000 }), now)
  assert.deepEqual(db.calls[1], {
    name: "filmpulse_push_devices", p_action: "disable", p_uid: recipient,
    p_args: { token: device.token, environment: device.environment, registrationId, invalidatedAt: now - 1000 },
  })
})

test("failed provider delivery and failed token removal remain isolated from the recommendation", async () => {
  const db = database()
  await assert.doesNotReject(() => dispatchRecommendationPush(db, sender, recommendation, sent, config, async () => { throw new Error("transport failure") }, now))
  const invalidKey = { ...config, privateKey: "invalid synthetic key" }
  await assert.doesNotReject(() => dispatchRecommendationPush(db, sender, recommendation, sent, invalidKey, async () => ({ status: 200 }), now))
  const failedDisable = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      if (args.p_action === "disable") throw new Error("database failure")
      return db.rpc(name, args)
    },
  }
  await assert.doesNotReject(() => dispatchRecommendationPush(failedDisable, sender, recommendation, sent, config,
    async () => ({ status: 410, reason: "Unregistered", timestamp: now - 1000 }), now))
})

test("a stalled target lookup cannot hold the recommendation response open", async () => {
  const stalled = { rpc: () => new Promise<{ data: unknown; error: unknown }>(() => {}) }
  let sends = 0
  await dispatchRecommendationPush(stalled, sender, recommendation, sent, config, async () => {
    sends++
    return { status: 200 }
  }, now)
  assert.equal(sends, 0)
})

test("APNs transport uses the matching endpoint, fixed topic and alert headers", async () => {
  for (const environment of ["production", "sandbox"] as const) {
    let host = ""
    let headers: Record<string, unknown> = {}
    let body = ""
    const fakeConnect = ((url: string) => {
      host = url
      const session = new EventEmitter() as EventEmitter & { request: (value: Record<string, unknown>) => EventEmitter; destroy: () => void }
      session.destroy = () => {}
      session.request = value => {
        headers = value
        const stream = new EventEmitter() as EventEmitter & { setEncoding: () => void; end: (value: string) => void }
        stream.setEncoding = () => {}
        stream.end = value => {
          body = value
          queueMicrotask(() => { stream.emit("response", { ":status": 200 }); stream.emit("end") })
        }
        return stream
      }
      return session
    }) as unknown as typeof connect
    const response = await sendToAPNs({ ...device, environment }, "synthetic-provider-token", "{}", now, fakeConnect)
    assert.equal(response.status, 200)
    assert.equal(host, environment === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com")
    assert.equal(headers[":path"], "/3/device/" + device.token)
    assert.equal(headers["apns-topic"], "me.thomasdevito.filmpulse")
    assert.equal(headers["apns-push-type"], "alert")
    assert.equal(headers["apns-expiration"], String(now / 1000 + 86400))
    assert.equal(body, "{}")
  }
})
