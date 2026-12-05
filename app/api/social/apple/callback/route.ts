import { NextRequest, NextResponse } from "next/server"
import { appOrigin, appleWebEnabled, oauthClient, returnCookie, safeReturnPath, verifierCookie, verifierKey } from "../shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const origin = appOrigin()
  if (!origin || request.nextUrl.origin !== origin) return NextResponse.json({ error: "Apple sign-in is unavailable." }, { status: 400, headers: { "Cache-Control": "no-store" } })
  const destination = new URL(safeReturnPath(request.cookies.get(returnCookie)?.value ?? null), origin)
  let accessToken = ""
  let refreshToken = ""
  if (appleWebEnabled()) {
    const verifier = request.cookies.get(verifierCookie)?.value
    const code = request.nextUrl.searchParams.get("code")
    if (verifier && verifier.length <= 1000 && code && code.length <= 4096) {
      try {
        const values = new Map<string, string>([[verifierKey, verifier]])
        const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
        const { data, error } = await oauthClient(storage).auth.exchangeCodeForSession(code)
        if (!error && data.session && data.user) { accessToken = data.session.access_token; refreshToken = data.session.refresh_token }
      } catch { /* Return to the app with a visible sign-in error. */ }
    }
  }
  destination.searchParams.set("fpAuth", accessToken ? "success" : "error")
  const response = NextResponse.redirect(destination, { status: 303, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
  const secure = request.nextUrl.protocol === "https:"
  response.cookies.set(verifierCookie, "", { httpOnly: true, secure, sameSite: "lax", path: "/api/social/apple", maxAge: 0 })
  response.cookies.set(returnCookie, "", { httpOnly: true, secure, sameSite: "lax", path: "/api/social/apple", maxAge: 0 })
  if (accessToken && refreshToken) {
    const cookie = { httpOnly: true, secure, sameSite: "strict" as const, path: "/" }
    response.cookies.set("filmpulse_social_access", accessToken, { ...cookie, maxAge: 3600 })
    response.cookies.set("filmpulse_social_refresh", refreshToken, { ...cookie, maxAge: 60 * 60 * 24 * 30 })
  }
  return response
}
