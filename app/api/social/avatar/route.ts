import { NextRequest, NextResponse } from "next/server"
import sharp from "sharp"
import { hostedAvatarUpload, hostedGet, hostedPost, hostedUser } from "@/lib/social/hosted"
import { localAvatarUpload } from "@/lib/social/local-avatar"
import { localGet, localPost } from "@/lib/social/local"
import { SocialError, type SocialResponse } from "@/lib/social/types"
import { TERMS_ERROR, termsEnabled } from "@/lib/social/terms"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const maxBytes = 512 * 1024
const accessCookie = "filmpulse_social_access"
const refreshCookie = "filmpulse_social_refresh"

function localMode() {
  if (process.env.FILMPULSE_SOCIAL_MODE !== "local") return false
  if (process.env.NODE_ENV === "production") throw new SocialError("Local demo mode is unavailable in production.", 503)
  return true
}

async function photoBytes(request: NextRequest) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "image/jpeg") throw new SocialError("Choose a JPEG photo.")
  const length = Number(request.headers.get("content-length") || 0)
  if (length > maxBytes) throw new SocialError("The photo is too large.", 413)
  if (!request.body) throw new SocialError("Choose a photo.")
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new SocialError("The photo is too large.", 413)
    }
    chunks.push(value)
  }
  try {
    const input = Buffer.concat(chunks)
    const image = sharp(input, { failOn: "error", limitInputPixels: 16_000_000 })
    const metadata = await image.metadata()
    if (metadata.format !== "jpeg" || !metadata.width || !metadata.height) throw new Error("Invalid image")
    const output = await image.rotate().resize(512, 512, { fit: "cover" }).jpeg({ quality: 84 }).toBuffer()
    if (output.byteLength > maxBytes) throw new Error("Image too large")
    return output
  } catch {
    throw new SocialError("The photo could not be read. Please choose another image.")
  }
}

export async function POST(request: NextRequest) {
  let session: SocialResponse["session"]
  const withRenewedCookies = (response: NextResponse) => {
    if (session) {
      const options = { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "strict" as const, path: "/" }
      response.cookies.set(accessCookie, session.accessToken, { ...options, maxAge: 3600 })
      response.cookies.set(refreshCookie, session.refreshToken, { ...options, maxAge: 60 * 60 * 24 * 30 })
    }
    return response
  }
  try {
    const origin = request.headers.get("origin")
    if (origin) {
      let url: URL
      try { url = new URL(origin) } catch { throw new SocialError("Invalid request origin.", 403) }
      if (url.host !== request.headers.get("host") || !["http:", "https:"].includes(url.protocol)) throw new SocialError("Invalid request origin.", 403)
    } else if (request.headers.get("sec-fetch-site") === "cross-site") throw new SocialError("Invalid request origin.", 403)

    const local = localMode()
    const bearer = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._~-]{1,4096})$/i)?.[1]
    if (request.headers.has("authorization") && !bearer) throw new SocialError("Please sign in to continue.", 401)
    let token = bearer ?? request.cookies.get(accessCookie)?.value ?? null
    const refresh = request.cookies.get(refreshCookie)?.value
    let verifiedUser: Awaited<ReturnType<typeof hostedUser>> = null
    const authenticate = async () => {
      if (local) {
        const result = await localGet(new URLSearchParams({ view: "session" }), token)
        if (!result.viewer) throw new SocialError("Please sign in to continue.", 401)
      } else {
        verifiedUser = await hostedUser(token)
        if (!verifiedUser) throw new SocialError("Please sign in to continue.", 401)
      }
    }
    try { await authenticate() } catch (error) {
      if (!(error instanceof SocialError) || error.status !== 401 || !refresh || request.headers.has("authorization")) throw error
      const renewal = await (local ? localPost : hostedPost)({ action: "refresh", refreshToken: refresh })
      if (!renewal.session) throw error
      session = renewal.session
      token = session.accessToken
      await authenticate()
    }
    if (termsEnabled()) {
      const account = await (local ? localGet : hostedGet)(new URLSearchParams({ view: "session" }), token)
      if (account.accountRestricted) throw new SocialError("This profile is unavailable.", 403)
      if (account.needsTerms || account.needsProfile) throw new SocialError(TERMS_ERROR, 403)
    }
    const photo = await photoBytes(request)
    const result = local ? await localAvatarUpload(photo, token) : await hostedAvatarUpload(photo, verifiedUser!)
    return withRenewedCookies(NextResponse.json(result, { headers: { "Cache-Control": "no-store" } }))
  } catch (error) {
    const status = error instanceof SocialError ? error.status : 500
    return withRenewedCookies(NextResponse.json({ error: error instanceof SocialError ? error.message : "Your photo could not be saved. Please try again." }, { status, headers: { "Cache-Control": "no-store" } }))
  }
}
