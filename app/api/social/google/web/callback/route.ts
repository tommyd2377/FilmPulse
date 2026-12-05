import { NextRequest, NextResponse } from "next/server"
import { accountDeletionMethod, deleteVerifiedAccount, hostedUser } from "@/lib/social/hosted"
import { appOrigin, enabled, oauthClient, safeReturnPath, verifierKey, verifierCookie, returnCookie, deletionCookie, cookieOptions } from "../shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export async function GET(request: NextRequest) {
  const origin = appOrigin()
  if (!origin || request.nextUrl.origin !== origin) return NextResponse.json({ error: "Google sign-in is unavailable." }, { status: 400, headers: { "Cache-Control": "no-store" } })
  const destination = new URL(safeReturnPath(request.cookies.get(returnCookie)?.value ?? null), origin)
  const deleteToken = request.cookies.get(deletionCookie)?.value || ""
  const deleting = !!deleteToken
  let accessToken = "", refreshToken = "", success = false
  const verifier = request.cookies.get(verifierCookie)?.value
  const code = request.nextUrl.searchParams.get("code")
  if (enabled() && verifier && verifier.length <= 1000 && code && code.length <= 4096) {
    try {
      const current = deleting ? await hostedUser(deleteToken) : null
      if (deleting && (!current || accountDeletionMethod(current) !== "google")) throw new Error("Invalid account.")
      const values = new Map<string, string>([[verifierKey, verifier]])
      const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
      const { data, error } = await oauthClient(storage).auth.exchangeCodeForSession(code)
      if (error || !data.session || !data.user || data.user.is_anonymous || !data.user.identities?.some(identity => identity.provider === "google")) throw new Error("Invalid confirmation.")
      if (deleting) {
        const subjects = current!.identities?.filter(identity => identity.provider === "google").map(identity => identity.identity_data?.sub).filter((value): value is string => typeof value === "string" && value.length > 0) || []
        if (data.user.id !== current!.id || !data.user.identities.some(identity => identity.provider === "google" && subjects.includes(identity.identity_data?.sub))) throw new Error("Wrong account.")
        await deleteVerifiedAccount(deleteToken, current!.id)
      } else {
        accessToken = data.session.access_token
        refreshToken = data.session.refresh_token
      }
      success = true
    } catch { /* Return to FilmPulse with a visible error. */ }
  }
  destination.searchParams.set(deleting ? "fpDelete" : "fpAuth", success ? "success" : "error")
  const response = NextResponse.redirect(destination, { status: 303, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } })
  for (const name of [verifierCookie, returnCookie, deletionCookie]) response.cookies.set(name, "", { ...cookieOptions, maxAge: 0 })
  if (deleting && success) {
    response.cookies.set("filmpulse_social_access", "", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 0 })
    response.cookies.set("filmpulse_social_refresh", "", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 0 })
  } else if (accessToken && refreshToken) {
    const cookie = { httpOnly: true, secure: true, sameSite: "strict" as const, path: "/" }
    response.cookies.set("filmpulse_social_access", accessToken, { ...cookie, maxAge: 3600 })
    response.cookies.set("filmpulse_social_refresh", refreshToken, { ...cookie, maxAge: 60 * 60 * 24 * 30 })
  }
  return response
}
