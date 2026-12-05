import { createClient, type SupportedStorage } from "@supabase/supabase-js"

export const verifierCookie = "filmpulse_apple_pkce"
export const returnCookie = "filmpulse_apple_return"
export const storageKey = "filmpulse-apple-oauth"
export const verifierKey = `${storageKey}-code-verifier`

// A redirect is always restricted to a FilmPulse page, including when a cookie is tampered with.
export function safeReturnPath(value: string | null): string {
  if (!value || value.length > 500 || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/social"
  const url = new URL(value, "https://filmpulse.invalid")
  if (url.origin !== "https://filmpulse.invalid") return "/social"
  if (!/^\/social(?:\/(?:lineup\/[a-zA-Z0-9_]{1,24}|film\/[1-9][0-9]{0,12}))?\/?$/.test(url.pathname)) return "/social"
  const query = new URLSearchParams()
  const credit = url.searchParams.get("credit")
  const view = url.searchParams.get("view")
  if (credit && /^[a-zA-Z0-9_]{1,24}$/.test(credit)) query.set("credit", credit)
  if (view && ["home", "popular", "search", "profile", "comments"].includes(view)) query.set("view", view)
  return url.pathname + (query.size ? `?${query}` : "")
}

export function appOrigin(): string | null {
  try {
    const raw = process.env.FILMPULSE_WEB_ORIGIN
    if (!raw) return null
    const url = new URL(raw)
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null
    return url.origin
  } catch { return null }
}
export function appleWebEnabled(): boolean {
  return process.env.FILMPULSE_SOCIAL_MODE !== "local" && process.env.FILMPULSE_WEB_APPLE_ENABLED === "true" && !!appOrigin() && !!process.env.FILMPULSE_SUPABASE_URL && !!process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY
}

export function oauthClient(storage: SupportedStorage) {
  const url = process.env.FILMPULSE_SUPABASE_URL
  const publishableKey = process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !publishableKey || new URL(url).protocol !== "https:") throw new Error("Apple sign-in is not configured.")
  const origin = new URL(url).origin
  return createClient(url, publishableKey, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey, storage },
    global: { fetch: (input, options) => {
      const target = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
      if (target.origin !== origin) throw new Error("Unexpected authentication destination.")
      return fetch(input, { ...options, redirect: "error", signal: options?.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) })
    } },
  })
}
