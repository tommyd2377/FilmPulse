import { NextRequest, NextResponse } from "next/server"
import { hostedAvatarGet } from "@/lib/social/hosted"
import { localAvatarGet } from "@/lib/social/local-avatar"
import { SocialError } from "@/lib/social/types"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: NextRequest, context: { params: Promise<{ handle: string }> }) {
  try {
    const { handle } = await context.params
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) throw new SocialError("Profile not found.", 404)
    const local = process.env.FILMPULSE_SOCIAL_MODE === "local"
    if (local && process.env.NODE_ENV === "production") throw new SocialError("Local demo mode is unavailable in production.", 503)
    const bearer = request.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9._~-]{1,4096})$/i)?.[1]
    if (request.headers.has("authorization") && !bearer) throw new SocialError("Session expired. Please sign in again.", 401)
    const token = bearer ?? request.cookies.get("filmpulse_social_access")?.value ?? null
    const image = local ? await localAvatarGet(handle, token) : await hostedAvatarGet(handle, token)
    if (!image) throw new SocialError("Profile photo not found.", 404)
    return new NextResponse(new Uint8Array(image), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } })
  } catch (error) {
    const status = error instanceof SocialError ? error.status : 500
    return NextResponse.json({ error: error instanceof SocialError ? error.message : "The profile photo could not be loaded." }, { status, headers: { "Cache-Control": "no-store" } })
  }
}
