import { createPrivateKey, sign } from "node:crypto"
import { SocialError } from "./types"

type AppleSettings = { clientId: string; teamId: string; keyId: string; privateKey: string }
type Fetch = typeof fetch

function clientSecret(settings: AppleSettings, now: number) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url")
  const header = encode({ alg: "ES256", kid: settings.keyId, typ: "JWT" })
  const claims = encode({ iss: settings.teamId, iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: settings.clientId })
  const input = `${header}.${claims}`
  const key = createPrivateKey(settings.privateKey.replace(/\\n/g, "\n"))
  const signature = sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")
  return `${input}.${signature}`
}
function identityClaims(token: unknown) {
  if (typeof token !== "string" || token.length > 20000 || token.split(".").length !== 3) throw new SocialError("Apple could not verify the account.", 403)
  try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as Record<string, unknown> }
  catch { throw new SocialError("Apple could not verify the account.", 403) }
}

// This unverified parse is only an early mismatch check. Supabase verifies the token before deletion.
export function appleTokenSubject(token: string) {
  const subject = identityClaims(token).sub
  return typeof subject === "string" ? subject : null
}

// Authorization-code exchange and revocation happen only as a direct result of an account deletion request.
export async function revokeAppleAccount(code: string, expectedSubject: string, settings: AppleSettings, request: Fetch = fetch) {
  if (!code || code.length > 4096 || !expectedSubject || !settings.clientId || !settings.teamId || !settings.keyId || !settings.privateKey) {
    throw new SocialError("Apple account deletion is not configured.", 503)
  }
  const now = Math.floor(Date.now() / 1000)
  let secret: string
  try { secret = clientSecret(settings, now) } catch { throw new SocialError("Apple account deletion is not configured.", 503) }
  const post = async (path: string, form: URLSearchParams) => {
    try { return await request(`https://appleid.apple.com/auth/${path}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form, redirect: "error", signal: AbortSignal.timeout(10000), cache: "no-store" }) }
    catch { throw new SocialError("Apple could not complete account deletion. Please try again.", 503) }
  }
  const exchange = await post("token", new URLSearchParams({ client_id: settings.clientId, client_secret: secret, code, grant_type: "authorization_code" }))
  if (!exchange.ok) throw new SocialError("Apple could not verify the account. Please try again.", 403)
  const result = await exchange.json() as Record<string, unknown>
  // The response is received directly over TLS from Apple's token endpoint, after our authenticated code exchange.
  const claims = identityClaims(result.id_token)
  if (claims.sub !== expectedSubject || claims.aud !== settings.clientId || claims.iss !== "https://appleid.apple.com" || typeof claims.exp !== "number" || claims.exp <= now) {
    throw new SocialError("The Apple account does not match this FilmPulse account.", 403)
  }
  const appleToken = typeof result.refresh_token === "string" ? result.refresh_token : typeof result.access_token === "string" ? result.access_token : null
  if (!appleToken || appleToken.length > 20000) throw new SocialError("Apple could not complete account deletion. Please try again.", 503)
  const revoked = await post("revoke", new URLSearchParams({ client_id: settings.clientId, client_secret: secret, token: appleToken,
    token_type_hint: result.refresh_token === appleToken ? "refresh_token" : "access_token" }))
  if (!revoked.ok) throw new SocialError("Apple could not complete account deletion. Please try again.", 503)
}
