import { NextRequest, NextResponse } from "next/server"
import { accountDeletionMethod, hostedUser } from "@/lib/social/hosted"
import { appOrigin, enabled, oauthClient, safeReturnPath, verifierKey, verifierCookie, returnCookie, deletionCookie, cookieOptions } from "./shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }
async function begin(request: NextRequest, deleting: boolean, returnTo: string | null) {
  if (!enabled() || request.nextUrl.origin !== appOrigin()) return NextResponse.json({ error: "Google sign-in is unavailable." }, { status: 503, headers })
  let token = ""
  if (deleting) {
    if (request.headers.get("origin") !== appOrigin()) return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers })
    token = request.cookies.get("filmpulse_social_access")?.value || ""
    try {
      const user = await hostedUser(token)
      if (!user || accountDeletionMethod(user) !== "google") return NextResponse.json({ error: "Confirm your account before deleting it." }, { status: 403, headers })
    } catch { return NextResponse.json({ error: "Please sign in again before deleting your account." }, { status: 401, headers }) }
  }
  try {
    const values = new Map<string, string>()
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
    const callback = new URL("/api/social/google/web/callback", appOrigin()!).toString()
    const { data, error } = await oauthClient(storage).auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback, skipBrowserRedirect: true, ...(deleting ? { queryParams: { prompt: "select_account" } } : {}) } })
    const verifier = values.get(verifierKey)
    if (error || !data.url || !verifier || verifier.length > 1000) throw new Error("Google sign-in failed.")
    const destination = new URL(data.url)
    if (destination.origin !== new URL(process.env.FILMPULSE_SUPABASE_URL!).origin) throw new Error("Unexpected sign-in destination.")
    const response = deleting ? NextResponse.json({ url: destination.toString() }, { headers }) : NextResponse.redirect(destination, { status: 303, headers })
    response.cookies.set(verifierCookie, verifier, cookieOptions)
    response.cookies.set(returnCookie, safeReturnPath(returnTo), cookieOptions)
    response.cookies.set(deletionCookie, token, { ...cookieOptions, maxAge: deleting ? 300 : 0 })
    return response
  } catch { return NextResponse.json({ error: "Google sign-in is unavailable." }, { status: 503, headers }) }
}
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("check") === "1") return NextResponse.json({ available: enabled() && request.nextUrl.origin === appOrigin() }, { headers })
  return begin(request, false, request.nextUrl.searchParams.get("returnTo"))
}
export async function POST(request: NextRequest) {
  if (Number(request.headers.get("content-length") || 0) > 4096) return NextResponse.json({ error: "Request is too large." }, { status: 413, headers })
  try {
    const text = await request.text()
    if (Buffer.byteLength(text) > 4096) return NextResponse.json({ error: "Request is too large." }, { status: 413, headers })
    const body: unknown = JSON.parse(text)
    if (!body || typeof body !== "object" || Array.isArray(body) || (body as Record<string, unknown>).operation !== "delete") return NextResponse.json({ error: "Invalid request." }, { status: 400, headers })
    const returnTo = (body as Record<string, unknown>).returnTo
    return begin(request, true, typeof returnTo === "string" ? returnTo : null)
  } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers }) }
}
