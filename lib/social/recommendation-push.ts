import { sign } from "node:crypto"
import { connect, constants } from "node:http2"

type PushEnvironment = "sandbox" | "production"
type PushDevice = { token: string; environment: PushEnvironment; registrationId: string }
type PushTargets = { recipientUserId: string; devices: PushDevice[] }
type PushResult = { status: number; reason?: string; timestamp?: number }
type PushTransport = (device: PushDevice, token: string, payload: string, now: number) => Promise<PushResult>
type PushDatabase = {
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>
}

export type APNsConfig = { teamId: string; keyId: string; privateKey: string }

const topic = "me.thomasdevito.filmpulse"
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function apnsConfigFromEnvironment(env: Readonly<Record<string, string | undefined>>): APNsConfig | null {
  const teamId = env.FILMPULSE_APNS_TEAM_ID
  const keyId = env.FILMPULSE_APNS_KEY_ID
  const privateKey = env.FILMPULSE_APNS_PRIVATE_KEY
  if (!teamId || !keyId || !privateKey || !/^[A-Z0-9]{10}$/i.test(teamId) || !/^[A-Z0-9]{10}$/i.test(keyId)) return null
  return { teamId, keyId, privateKey: privateKey.replace(/\\n/g, "\n") }
}

function apnsAuthorization(config: APNsConfig, now: number): string {
  const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: config.keyId })).toString("base64url")
  const claims = Buffer.from(JSON.stringify({ iss: config.teamId, iat: Math.floor(now / 1000) })).toString("base64url")
  const input = header + "." + claims
  const signature = sign("sha256", Buffer.from(input), { key: config.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")
  return input + "." + signature
}

function validDevice(device: PushDevice): boolean {
  return (device.environment === "sandbox" || device.environment === "production") &&
    typeof device.registrationId === "string" && uuid.test(device.registrationId) &&
    typeof device.token === "string" && device.token.length >= 2 && device.token.length <= 1024 &&
    device.token.length % 2 === 0 && /^[0-9a-f]+$/i.test(device.token)
}

async function boundedDatabaseCall<T>(operation: PromiseLike<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve(operation),
      new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 1500) }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export async function sendToAPNs(
  device: PushDevice, token: string, payload: string, now: number, open: typeof connect = connect,
): Promise<PushResult> {
  const host = device.environment === "sandbox" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com"
  return new Promise(resolve => {
    let settled = false
    const session = open(host)
    const finish = (result: PushResult) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      session.destroy()
      resolve(result)
    }
    const timer = setTimeout(() => finish({ status: 0 }), 4000)
    session.on("error", () => finish({ status: 0 }))
    try {
      const stream = session.request({
        [constants.HTTP2_HEADER_METHOD]: "POST",
        [constants.HTTP2_HEADER_PATH]: "/3/device/" + device.token,
        authorization: "bearer " + token,
        "apns-topic": topic,
        "apns-push-type": "alert",
        "apns-priority": "10",
        "apns-expiration": String(Math.floor(now / 1000) + 86400),
        "content-type": "application/json",
      })
      let status = 0
      let body = ""
      stream.setEncoding("utf8")
      stream.on("response", headers => { status = Number(headers[constants.HTTP2_HEADER_STATUS]) || 0 })
      stream.on("data", chunk => { if (body.length < 4096) body += String(chunk).slice(0, 4096 - body.length) })
      stream.on("end", () => {
        let reason: string | undefined
        let timestamp: number | undefined
        try {
          const parsed = JSON.parse(body)
          reason = typeof parsed.reason === "string" ? parsed.reason : undefined
          timestamp = typeof parsed.timestamp === "number" ? parsed.timestamp : undefined
        } catch {}
        finish({ status, reason, timestamp })
      })
      stream.on("error", () => finish({ status: 0 }))
      stream.end(payload)
    } catch {
      finish({ status: 0 })
    }
  })
}

/** A push failure never changes the outcome of the committed recommendation. */
export async function dispatchRecommendationPush(
  database: PushDatabase,
  senderId: string,
  recommendation: { handle: string; mediaType: "movie" | "tv"; mediaId: number },
  result: { message?: string },
  config: APNsConfig | null,
  transport: PushTransport = sendToAPNs,
  now = Date.now(),
): Promise<void> {
  if (result.message !== "Recommendation sent." || !config) return
  try {
    const response = await boundedDatabaseCall(database.rpc("filmpulse_push_devices", {
      p_action: "targets", p_uid: senderId, p_args: recommendation,
    }))
    if (!response || response.error || !response.data || typeof response.data !== "object") return
    const targets = response.data as PushTargets
    if (typeof targets.recipientUserId !== "string" || !uuid.test(targets.recipientUserId) || !Array.isArray(targets.devices)) return

    const token = apnsAuthorization(config, now)
    const payload = JSON.stringify({
      aps: { alert: { title: "FilmPulse", body: "You have a new recommendation." }, sound: "default" },
      type: "recommendation",
      recipientUserId: targets.recipientUserId,
    })
    await Promise.all(targets.devices.filter(validDevice).slice(0, 10).map(async device => {
      try {
        const delivery = await transport(device, token, payload, now)
        if (delivery.status === 410 && delivery.reason === "Unregistered" &&
            Number.isSafeInteger(delivery.timestamp) && delivery.timestamp! > 0 && delivery.timestamp! <= now + 4000) {
          await boundedDatabaseCall(database.rpc("filmpulse_push_devices", {
            p_action: "disable", p_uid: targets.recipientUserId,
            p_args: { token: device.token, environment: device.environment, registrationId: device.registrationId, invalidatedAt: delivery.timestamp },
          }))
        }
      } catch {}
    }))
  } catch {}
}
