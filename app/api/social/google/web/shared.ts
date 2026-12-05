import { appOrigin, oauthClient, safeReturnPath, verifierKey } from "../../apple/shared"
export { appOrigin, oauthClient, safeReturnPath, verifierKey }
export const verifierCookie = "filmpulse_google_web_pkce"
export const returnCookie = "filmpulse_google_web_return"
export const deletionCookie = "filmpulse_google_web_delete"
export const cookiePath = "/api/social/google/web"
export function enabled() {
  return process.env.FILMPULSE_SOCIAL_MODE !== "local" && process.env.FILMPULSE_WEB_GOOGLE_ENABLED === "true" && !!appOrigin() && !!process.env.FILMPULSE_SUPABASE_URL && !!process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY
}
export const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: cookiePath, maxAge: 300 }
