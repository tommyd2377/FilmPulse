import { createClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"
import { hostedGet, hostedUser, accountDeletionMethod, deleteVerifiedAccount } from "@/lib/social/hosted"
import { SocialError } from "@/lib/social/types"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const headers = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }
const callback = "filmpulse://oauth/google"
const storageKey = "filmpulse-native-google"
const challengePattern = /^[A-Za-z0-9_-]{43}$/
const verifierPattern = /^[A-Za-z0-9._~-]{43,128}$/
const codePattern = /^[A-Za-z0-9._~-]{1,2048}$/

function configuration() {
  if (process.env.FILMPULSE_SOCIAL_MODE === "local" || process.env.FILMPULSE_NATIVE_GOOGLE_ENABLED !== "true") return null
  const publicKey = process.env.FILMPULSE_SUPABASE_PUBLISHABLE_KEY
  const url = process.env.FILMPULSE_SUPABASE_URL
  if (!url || !publicKey || !process.env.FILMPULSE_SUPABASE_SECRET_KEY) return null
  try {
    const project = new URL(url)
    if (project.protocol !== "https:" || project.username || project.password ||
        project.pathname !== "/" || project.search || project.hash) return null
    return { origin: project.origin, publicKey }
  } catch {
    return null
  }
}

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers })
}

export function GET(request: NextRequest) {
  return reply({ available: request.nextUrl.protocol === "https:" && configuration() !== null })
}

async function handle(request: NextRequest, deleting: boolean) {
  const config = configuration()
  if (!config || request.nextUrl.protocol !== "https:") return reply({ error: "Google sign-in is unavailable." }, 503)
  if (request.headers.get("x-filmpulse-client") !== "ios" || request.headers.get("origin") ||
      request.headers.get("sec-fetch-site") === "cross-site") return reply({ error: "Invalid sign-in request." }, 403)
  if (Number(request.headers.get("content-length") || 0) > 4096) return reply({ error: "Sign-in request is too large." }, 413)

  let body: Record<string, unknown>
  try {
    const text = await request.text()
    if (Buffer.byteLength(text) > 4096) return reply({ error: "Sign-in request is too large." }, 413)
    const parsed: unknown = JSON.parse(text)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply({ error: "Invalid sign-in request." }, 400)
    body = parsed as Record<string, unknown>
  } catch {
    return reply({ error: "Invalid sign-in request." }, 400)
  }
  if (typeof body.state !== "string" || !challengePattern.test(body.state)) return reply({ error: "Invalid sign-in state." }, 400)

  if ("challenge" in body && !deleting) {
    if (typeof body.challenge !== "string" || !challengePattern.test(body.challenge)) return reply({ error: "Invalid sign-in challenge." }, 400)
    const destination = new URL("/auth/v1/authorize", config.origin)
    const returnTo = new URL(callback)
    returnTo.searchParams.set("state", body.state)
    destination.search = new URLSearchParams({
      provider: "google",
      redirect_to: returnTo.toString(),
      code_challenge: body.challenge,
      code_challenge_method: "s256",
    }).toString()
    if (body.operation === "delete") destination.searchParams.set("prompt", "select_account")
    return reply({ url: destination.toString() })
  }

  if (typeof body.code !== "string" || !codePattern.test(body.code) ||
      typeof body.verifier !== "string" || !verifierPattern.test(body.verifier)) {
    return reply({ error: "Invalid Google sign-in confirmation." }, 400)
  }

  try {
    const authorization = request.headers.get("authorization") || ""
    const token = /^Bearer ([^\s]+)$/i.exec(authorization)?.[1]
    const current = deleting ? await hostedUser(token) : null
    if (deleting && (!token || !current || accountDeletionMethod(current) !== "google")) {
      return reply({ error: "Confirm the Google account associated with this FilmPulse account." }, 403)
    }
    const values = new Map([[storageKey + "-code-verifier", JSON.stringify(body.verifier)]])
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value) },
      removeItem: (key: string) => { values.delete(key) },
    }
    const client = createClient(config.origin, config.publicKey, {
      auth: { flowType: "pkce", storageKey, storage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, options) => {
          const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url)
          if (url.origin !== config.origin) throw new Error("Unexpected authentication origin.")
          return fetch(input, {
            ...options,
            redirect: "error",
            signal: options?.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
          })
        },
      },
    })
    const { data, error } = await client.auth.exchangeCodeForSession(body.code)
    if (error || !data.session || data.user?.is_anonymous ||
        !data.user?.identities?.some(identity => identity.provider === "google")) {
      return reply({ error: "Google sign-in could not be verified. Please try again." }, 401)
    }
    if (deleting) {
      const originalSubjects = current!.identities?.filter(identity => identity.provider === "google").map(identity => identity.identity_data?.sub).filter((value): value is string => typeof value === "string" && value.length > 0) || []
      const confirmedSubjects = data.user.identities?.filter(identity => identity.provider === "google").map(identity => identity.identity_data?.sub) || []
      if (data.user.id !== current!.id || !originalSubjects.some(subject => confirmedSubjects.includes(subject))) {
        return reply({ error: "The Google account does not match this FilmPulse account." }, 403)
      }
      return reply(await deleteVerifiedAccount(token!, current!.id))
    }
    const { access_token: accessToken, refresh_token: refreshToken } = data.session
    const profile = await hostedGet(new URLSearchParams({ view: "session" }), accessToken)
    return reply({ ...profile, session: { accessToken, refreshToken } })
  } catch (error) {
    if (error instanceof SocialError) return reply({ error: error.message }, error.status)
    return reply({ error: "Google sign-in could not be completed. Please try again." }, 503)
  }
}

export async function POST(request: NextRequest) { return handle(request, false) }
export async function DELETE(request: NextRequest) { return handle(request, true) }
