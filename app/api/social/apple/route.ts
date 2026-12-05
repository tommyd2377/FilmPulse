import { NextRequest, NextResponse } from "next/server"
import { appOrigin, appleWebEnabled, oauthClient, returnCookie, safeReturnPath, verifierCookie, verifierKey } from "./shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get("check") === "1") return NextResponse.json({ available: appleWebEnabled() }, { headers: { "Cache-Control": "no-store" } })
  if (!appleWebEnabled()) return NextResponse.json({ error: "Apple sign-in is unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  if (request.nextUrl.origin !== appOrigin()) return NextResponse.json({ error: "Apple sign-in is unavailable." }, { status: 400 })
  try {
    const values = new Map<string, string>()
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
    const client = oauthClient(storage)
    const callback = new URL("/api/social/apple/callback", appOrigin()!).toString()
    const { data, error } = await client.auth.signInWithOAuth({ provider: "apple", options: { redirectTo: callback, skipBrowserRedirect: true } })
    const verifier = values.get(verifierKey)
    if (error || !data.url || !verifier || verifier.length > 1000) throw new Error("Apple sign-in failed.")
    const destination = new URL(data.url)
    if (destination.origin !== new URL(process.env.FILMPULSE_SUPABASE_URL!).origin) throw new Error("Unexpected sign-in destination.")
    const response = NextResponse.redirect(destination, { status: 303, headers: { "Cache-Control": "no-store" } })
    const options = { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax" as const, path: "/api/social/apple", maxAge: 300 }
    response.cookies.set(verifierCookie, verifier, options)
    response.cookies.set(returnCookie, safeReturnPath(request.nextUrl.searchParams.get("returnTo")), options)
    return response
  } catch {
    return NextResponse.json({ error: "Apple sign-in is unavailable. Please try email sign-in." }, { status: 503, headers: { "Cache-Control": "no-store" } })
  }
}
