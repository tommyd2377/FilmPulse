import { NextRequest, NextResponse } from "next/server"
import { hostedGet, hostedPost } from "@/lib/social/hosted"
import { localGet, localPost } from "@/lib/social/local"
import { SocialError, type SocialResponse } from "@/lib/social/types"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
const accessCookie = "filmpulse_social_access"
const refreshCookie = "filmpulse_social_refresh"

function isLocal() {
  if (process.env.FILMPULSE_SOCIAL_MODE !== "local") return false
  if (process.env.NODE_ENV === "production") throw new SocialError("Local demo mode is unavailable in production.", 503)
  return true
}
function token(request: NextRequest) {
  const bearer = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._~-]{1,4096})$/i)?.[1]
  return bearer ?? request.cookies.get(accessCookie)?.value ?? null
}
function checkOrigin(request: NextRequest) {
  const origin = request.headers.get("origin")
  const host = request.headers.get("host")
  if (origin) {
    let parsed: URL
    try { parsed = new URL(origin) } catch { throw new SocialError("Invalid request origin.", 403) }
    if (parsed.host !== host || !["http:", "https:"].includes(parsed.protocol)) throw new SocialError("Invalid request origin.", 403)
  } else if (request.headers.get("sec-fetch-site") === "cross-site") throw new SocialError("Invalid request origin.", 403)
}
function output(data: SocialResponse, request: NextRequest, clear = false) {
  const native = request.headers.get("x-filmpulse-client") === "ios"
  const { session, ...publicData } = data
  const response = NextResponse.json(native && session ? { ...publicData, session } : publicData, { headers: { "Cache-Control": "no-store" } })
  if (!native && session) {
    const cookie = { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict" as const, path: "/" }
    response.cookies.set(accessCookie, session.accessToken, { ...cookie, maxAge: 3600 })
    response.cookies.set(refreshCookie, session.refreshToken, { ...cookie, maxAge: 60 * 60 * 24 * 30 })
  }
  if (clear) { response.cookies.delete(accessCookie); response.cookies.delete(refreshCookie) }
  return response
}
function failure(error: unknown) {
  const status = error instanceof SocialError ? error.status : 500
  return NextResponse.json({ error: error instanceof SocialError ? error.message : "Something went wrong. Please try again." }, { status, headers: { "Cache-Control": "no-store" } })
}
export async function GET(request: NextRequest) {
  try {
    const local = isLocal()
    const get = local ? localGet : hostedGet
    const access = token(request)
    const query = request.nextUrl.searchParams
    // A web refresh cookie normally outlives its access cookie.
    const refreshToken = request.headers.has("authorization") ? undefined : request.cookies.get(refreshCookie)?.value
    if (access || !refreshToken) {
      try { return output(await get(query, access), request) }
      catch (error) {
        if (!(error instanceof SocialError) || error.status !== 401 || !refreshToken) throw error
      }
    }
    const post = local ? localPost : hostedPost
    let renewal: SocialResponse
    try { renewal = await post({ action: "refresh", refreshToken }) }
    catch (error) {
      if (!(error instanceof SocialError) || error.status !== 401) throw error
      return output(await get(query, null), request, true)
    }
    if (!renewal.session) throw new SocialError("Session could not be refreshed.", 503)
    return output({ ...await get(query, renewal.session.accessToken), session: renewal.session }, request)
  } catch (error) { return failure(error) }
}
export async function POST(request: NextRequest) {
  try {
    checkOrigin(request)
    const contentLength = Number(request.headers.get("content-length") || 0)
    if (contentLength > 16384) throw new SocialError("Request is too large.", 413)
    const raw = await request.text()
    if (Buffer.byteLength(raw) > 16384) throw new SocialError("Request is too large.", 413)
    let parsed: unknown
    try { parsed = JSON.parse(raw) } catch { throw new SocialError("Invalid request.") }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new SocialError("Invalid request.")
    const body = parsed as Record<string, unknown>
    const post = isLocal() ? localPost : hostedPost
    if ((body.action === "refresh" || body.action === "signOut") && !body.refreshToken) body.refreshToken = request.cookies.get(refreshCookie)?.value
    const clear = body.action === "signOut" || body.action === "deleteAccount"
    try { return output(await post(body, token(request)), request, clear) }
    catch (error) {
      const refreshToken = request.cookies.get(refreshCookie)?.value
      if (!(error instanceof SocialError) || error.status !== 401 || !refreshToken || request.headers.has("authorization") || ["verifyCode", "apple", "refresh", "emailCode", "deleteAccount"].includes(String(body.action))) throw error
      const renewal = await post({ action: "refresh", refreshToken })
      if (!renewal.session) throw error
      return output({ ...await post(body, renewal.session.accessToken), session: renewal.session }, request, clear)
    }
  } catch (error) { return failure(error) }
}
