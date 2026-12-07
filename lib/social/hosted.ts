import { getSupabaseConnection } from "@/lib/discovery/local-supabase"
import { supabaseClient } from "@/lib/discovery/supabase-store"
import { SocialError, type Film, type SocialResponse } from "./types"
import { appleTokenSubject, revokeAppleAccount } from "./apple"
import { getCatalogFilm, listCatalogFilms, searchRecommendationMedia, getRecommendationMedia } from "./catalog"
import { recommendationTitle, splitSocialTitleId } from "./title-id"
import { normalizeProfileBio, normalizeRecommendationNote, validateComment, validateProfileText } from "./moderation"
import { requireCurrentTerms, TERMS_DOCUMENTS, TERMS_ERROR, TERMS_VERSION, termsEnabled } from "./terms"
import { apnsConfigFromEnvironment, dispatchRecommendationPush } from "./recommendation-push"

async function clients() {
  const connection = await getSupabaseConnection(false)
  return { auth: supabaseClient(connection).auth, database: supabaseClient(connection, true) }
}
async function saveFilm(film: Film) {
  const { database } = await clients()
  const { error } = await database.rpc("filmpulse_social", { p_action: "film_upsert", p_uid: null, p_args: film })
  if (error) throw new SocialError("Film information could not be saved.", 503)
}
export async function hostedUser(token?: string | null) {
  if (!token) return null
  const { auth } = await clients(); const { data, error } = await auth.getUser(token)
  if (error || !data.user || data.user.is_anonymous) throw new SocialError("Session expired. Please sign in again.", 401)
  return data.user
}
export function accountDeletionMethod(user: Awaited<ReturnType<typeof hostedUser>>): "apple" | "google" | "email" | null {
  const identities = user?.identities
  if (!Array.isArray(identities) || !identities.length) return null
  if (identities.some(identity => identity.provider === "apple")) return "apple"
  if (identities.some(identity => identity.provider === "email")) return "email"
  if (identities.some(identity => identity.provider === "google")) return "google"
  return null
}
export async function deleteVerifiedAccount(token: string, userId: string): Promise<SocialResponse> {
  const { database } = await clients()
  const revoked = await database.auth.admin.signOut(token, "global")
  if (revoked.error) throw new SocialError("Account deletion could not be completed. Please try again.", 503)
  const deleted = await database.auth.admin.deleteUser(userId)
  if (deleted.error) throw new SocialError("Account deletion could not be completed. Please sign in and try again.", 503)
  return { viewer: null, message: "Account deleted." }
}
async function rpc<T = SocialResponse>(action: string, uid: string | null, args: object, procedure = "filmpulse_social"): Promise<T> {
  const { database } = await clients()
  const { data, error } = await database.rpc(procedure, { p_action: action, p_uid: uid, p_args: args })
  if (error) {
    const status = /^P04\d\d$/.test(error.code) ? Number(error.code.slice(2)) : error.code === "23505" ? 409 : 503
    const message = action === "profile" && error.code === "23505" ? "That username is already taken." : error.message
    throw new SocialError(status === 503 ? "The social service is unavailable." : message, status)
  }
  return data as T
}
export async function hostedAvatarUpload(image: Buffer, user: NonNullable<Awaited<ReturnType<typeof hostedUser>>>): Promise<SocialResponse> {
  const { database } = await clients()
  const { data, error } = await database.rpc("filmpulse_profile_photo", { p_action: "set", p_uid: user.id, p_args: { image: image.toString("base64") } })
  if (error) {
    const status = /^P04\d\d$/.test(error.code) ? Number(error.code.slice(2)) : 503
    throw new SocialError(status === 503 ? "Your photo could not be saved. Please try again." : error.message, status)
  }
  return data as SocialResponse
}
export async function hostedAvatarGet(handle: string, token?: string | null): Promise<Buffer | null> {
  const user = await hostedUser(token)
  const { database } = await clients()
  const { data, error } = await database.rpc("filmpulse_profile_photo", { p_action: "get", p_uid: user?.id ?? null, p_args: { handle } })
  if (error) throw new SocialError("The profile photo could not be loaded.", 503)
  return typeof data?.image === "string" ? Buffer.from(data.image, "base64") : null
}
async function recommendationRpc(action: string, uid: string, args: object = {}): Promise<SocialResponse> {
  const { database } = await clients()
  const { data, error } = await database.rpc("filmpulse_recommendations", { p_action: action, p_uid: uid, p_args: args })
  if (error) {
    const status = /^P04\d\d$/.test(error.code) ? Number(error.code.slice(2)) : 503
    throw new SocialError(status === 503 ? "The recommendation service is unavailable." : error.message, status)
  }
  return data as SocialResponse
}
async function socialSession(user: Awaited<ReturnType<typeof hostedUser>>): Promise<SocialResponse> {
  const result = await rpc("session", user?.id ?? null, {})
  if (!user) return { ...result, needsProfile: false, accountRestricted: false, accountDeletionMethod: null, ...(termsEnabled() ? { termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: false } : {}) }
  const { database } = await clients()
  const { data, error } = await database.rpc("filmpulse_profile_reports", { p_action: "state", p_uid: user.id, p_args: {} })
  if (error || typeof data?.accountRestricted !== "boolean") throw new SocialError("Account status is unavailable.", 503)
  const terms = termsEnabled() ? await rpc<{ acceptedVersion: string | null }>("status", user.id, {}, "filmpulse_terms") : null
  return { ...result, accountRestricted: data.accountRestricted, needsProfile: !data.accountRestricted && !result.viewer, accountDeletionMethod: accountDeletionMethod(user), ...(terms ? { termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: !!result.viewer && terms.acceptedVersion !== TERMS_VERSION } : {}) }
}
async function ensureFilms(filmIds: number[]) {
  const { missing } = await rpc<{ missing: number[] }>("films_missing", null, { filmIds })
  // At most three catalogue lookups run concurrently during a lineup save.
  for (let index = 0; index < missing.length; index += 3) {
    await Promise.all(missing.slice(index, index + 3).map(async id => saveFilm(await getCatalogFilm(id))))
  }
}

// Expired catalogue fields are removed from storage while their social links remain.
// Rehydrate visible entries on demand and keep the placeholder if TMDB is unavailable.
async function refreshFilmIds(ids: number[]): Promise<Map<number, Film>> {
  const restored = new Map<number, Film>()
  for (let index = 0; index < ids.length; index += 10) {
    await Promise.all(ids.slice(index, index + 10).map(async id => {
      try {
        const film = await getCatalogFilm(id)
        restored.set(id, film)
        await saveFilm(film).catch(() => {})
      } catch {}
    }))
  }
  return restored
}

async function restoreExpiredTitles(result: SocialResponse, uid: string | null = null): Promise<SocialResponse> {
  const films = [
    ...(result.films ?? []), ...(result.lineup ?? []), ...(result.likes ?? []),
    ...(result.dislikes ?? []), ...(result.shared ?? []),
    ...(result.feed ?? []).flatMap(item => item.film ? [item.film] : []),
    ...(result.film ? [result.film] : []),
  ]
  const expired = [...new Set(films.filter(film => film.tmdbExpired).map(film => film.id))].slice(0, 40)
  const restored = await refreshFilmIds(expired)
  const restore = (film: Film) => restored.has(film.id) ? { ...film, ...restored.get(film.id), tmdbExpired: false } : film
  if (result.films) result.films = result.films.map(restore)
  if (result.lineup) result.lineup = result.lineup.map(restore)
  if (result.likes) result.likes = result.likes.map(restore)
  if (result.dislikes) result.dislikes = result.dislikes.map(restore)
  if (result.shared) result.shared = result.shared.map(restore)
  if (result.feed) result.feed = result.feed.map(item => item.film ? { ...item, film: restore(item.film) } : item)
  if (result.film) result.film = restore(result.film)

  const recommendations = (result.recommendations ?? []).filter(item => item.media.tmdbExpired).slice(0, 40)
  for (let index = 0; index < recommendations.length; index += 10) {
    await Promise.all(recommendations.slice(index, index + 10).map(async item => {
      try {
        const media = await getRecommendationMedia(item.media.mediaType, item.media.id)
        item.media = media
        await rpc("recommendation_refresh", uid, { id: item.id, media }, "filmpulse_tmdb_cache").catch(() => {})
      } catch {}
    }))
  }
  return result
}

async function restoreSearchPeople(result: SocialResponse, uid: string | null): Promise<SocialResponse> {
  const handles = (result.people ?? []).filter(person => person.topFilmTitle === "Title unavailable").map(person => person.handle)
  if (!handles.length) return result
  try {
    const expired = await rpc<{ films: { handle: string; id: number }[] }>("top_films", uid, { handles }, "filmpulse_tmdb_cache")
    const films = await refreshFilmIds([...new Set(expired.films.map(film => film.id))])
    const titles = new Map(expired.films.map(film => [film.handle, films.get(film.id)?.title]))
    for (const person of result.people ?? []) {
      if (titles.has(person.handle)) person.topFilmTitle = titles.get(person.handle) ?? null
    }
  } catch {}
  return result
}

export async function hostedGet(params: URLSearchParams, token?: string | null): Promise<SocialResponse> {
  const user = await hostedUser(token); const uid = user?.id ?? null; const view = params.get("view") || "session"
  if (view === "recommendationRecipients" || view === "recommendationInbox" || view === "recommendationSearch") {
    if (!user) throw new SocialError("Please sign in to continue.", 401)
    if (termsEnabled()) {
      const session = await socialSession(user)
      if (session.accountRestricted) throw new SocialError("This profile is unavailable.", 403)
      if (session.needsTerms || session.needsProfile) throw new SocialError(TERMS_ERROR, 403)
    }
    if (view === "recommendationRecipients") return recommendationRpc("recipients", user.id)
    if (view === "recommendationInbox") return restoreExpiredTitles(await recommendationRpc("inbox", user.id), user.id)
    const kind = params.get("kind")
    if (kind !== "movie" && kind !== "tv") throw new SocialError("Choose movies or TV.")
    return { media: await searchRecommendationMedia(kind, params.get("q") || "") }
  }
  if (view === "session") return socialSession(user)
  if (view === "home") {
    const result = await rpc("home", uid, { cursor: params.get("cursor") })
    // A feed credit can identify a blocked user; their bio belongs on their profile.
    if (result.feed) result.feed = result.feed.map(item => {
      if (!item.credit) return item
      const { bio: _bio, ...credit } = item.credit
      return { ...item, credit }
    })
    return restoreExpiredTitles(result)
  }
  if (view === "profile") {
    const result = await rpc("profile_get", uid, { handle: params.get("handle") })
    if (uid && result.viewer && result.profile && result.viewer.handle === result.profile.handle) {
      const unread = await rpc<{ unreadRecommendationCount: number }>("count", uid, {}, "filmpulse_recommendation_status")
      return restoreExpiredTitles({ ...result, shared: [], unreadRecommendationCount: unread.unreadRecommendationCount })
    }
    return restoreExpiredTitles(result)
  }
  if (view === "people") return rpc("people", uid, { handle: params.get("handle"), kind: params.get("kind") })
  if (view === "film") {
    const item = await getCatalogFilm(Number(params.get("filmId")))
    await saveFilm(item)
    return { ...await rpc("film_get", uid, { filmId: item.id, credit: params.get("credit") }), film: item }
  }
  if (view === "search" && params.get("kind") === "users") {
    if (user) return restoreSearchPeople(await rpc("search_users", uid, { q: params.get("q") || "" }), uid)
    const { database } = await clients()
    const { data, error } = await database.rpc("filmpulse_profile_photo", { p_action: "guest_search", p_uid: null, p_args: { q: params.get("q") || "" } })
    if (error) throw new SocialError("The social service is unavailable.", 503)
    return restoreSearchPeople(data as SocialResponse, uid)
  }
  if (view === "popular" && params.get("kind") === "friends") return restoreExpiredTitles(await rpc("popular_friends", uid, {}))
  if (view === "search" || view === "popular") {
    const kind = view === "search" ? "search" : params.get("kind") === "theaters" ? "theaters" : "top"
    const [films, session] = await Promise.all([
      listCatalogFilms(kind, params.get("q") || ""),
      rpc("session", uid, {}),
    ])
    return { viewer: session.viewer, films }
  }
  throw new SocialError("Unknown view.")
}
export async function hostedPost(body: Record<string, unknown>, token?: string | null): Promise<SocialResponse> {
  const { auth } = await clients(); const action = body.action
  if (action === "emailCode") {
    const email = String(body.email || "").trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new SocialError("Enter a valid email address.")
    const { error } = await auth.signInWithOtp({ email })
    if (error) throw new SocialError("Unable to send a sign-in code. Please try again.", 503)
    return { message: "Check your email for a sign-in code." }
  }
  if (action === "verifyCode" || action === "apple" || action === "refresh") {
    const response = action === "verifyCode" ? await auth.verifyOtp({ email: String(body.email || "").trim().toLowerCase(), token: String(body.code || ""), type: "email" })
      : action === "apple" ? await auth.signInWithIdToken({ provider: "apple", token: String(body.idToken || ""), nonce: String(body.nonce || "") })
      : await auth.refreshSession({ refresh_token: String(body.refreshToken || "") })
    if (response.error || !response.data.session || !response.data.user) throw new SocialError("Sign-in failed. Please try again.", 401)
    const session = { accessToken: response.data.session.access_token, refreshToken: response.data.session.refresh_token }
    const result = await socialSession(response.data.user)
    return { ...result, session }
  }
  if (action === "signOut") {
    if (!token && typeof body.refreshToken === "string") {
      const refreshed = await auth.refreshSession({ refresh_token: body.refreshToken })
      token = refreshed.data.session?.access_token
    }
    if (token) {
      const { database } = await clients()
      const { error } = await database.auth.admin.signOut(token, "local")
      if (error) throw new SocialError("Sign-out failed. Please try again.", 503)
    }
    return { viewer: null }
  }
  const user = await hostedUser(token); if (!user) throw new SocialError("Please sign in to continue.", 401)
  if (action === "registerPushDevice" || action === "unregisterPushDevice") {
    if (typeof body.token !== "string" || body.token.length < 2 || body.token.length > 1024 ||
        body.token.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(body.token) ||
        (body.environment !== "sandbox" && body.environment !== "production")) {
      throw new SocialError("Invalid device registration.")
    }
    if (action === "registerPushDevice" && termsEnabled()) {
      const session = await socialSession(user)
      if (session.accountRestricted) throw new SocialError("This profile is unavailable.", 403)
      if (session.needsTerms || session.needsProfile) throw new SocialError(TERMS_ERROR, 403)
    }
    if (action === "registerPushDevice" && !apnsConfigFromEnvironment(process.env)) {
      throw new SocialError("Recommendation notifications are temporarily unavailable.", 503)
    }
    return rpc(action === "registerPushDevice" ? "register" : "unregister", user.id,
      { token: body.token.toLowerCase(), environment: body.environment }, "filmpulse_push_devices")
  }
  if (action === "deleteAccount") {
    if (!Array.isArray(user.identities) || !user.identities.length) throw new SocialError("Account identity could not be verified.", 503)
    const appleIdentity = user.identities.find(identity => identity.provider === "apple")
    if (appleIdentity) {
      const idToken = String(body.idToken || "")
      const nonce = String(body.nonce || "")
      const authorizationCode = String(body.authorizationCode || "")
      if (!idToken || !nonce || !authorizationCode) throw new SocialError("Confirm your Apple account before deleting it.", 400)
      const subject = appleIdentity.identity_data?.sub
      if (typeof subject !== "string") throw new SocialError("Apple account identity could not be verified.", 503)
      if (appleTokenSubject(idToken) !== subject) throw new SocialError("The Apple account does not match this FilmPulse account.", 403)
      const confirmation = await auth.signInWithIdToken({ provider: "apple", token: idToken, nonce })
      if (confirmation.error || confirmation.data.user?.id !== user.id) throw new SocialError("The Apple account does not match this FilmPulse account.", 403)
      await revokeAppleAccount(authorizationCode, subject, {
        clientId: process.env.FILMPULSE_APPLE_CLIENT_ID || "",
        teamId: process.env.FILMPULSE_APPLE_TEAM_ID || "",
        keyId: process.env.FILMPULSE_APPLE_KEY_ID || "",
        privateKey: process.env.FILMPULSE_APPLE_PRIVATE_KEY || "",
      })
    } else {
      if (!user.identities.some(identity => identity.provider === "email")) throw new SocialError("This account needs reauthentication before deletion.", 501)
      const email = String(body.email || "").trim().toLowerCase()
      const code = String(body.code || "").trim()
      if (!email || !code) throw new SocialError("Confirm your account with a fresh email code before deleting it.", 400)
      if (email !== user.email?.toLowerCase()) throw new SocialError("The email does not match this account.", 403)
      const confirmation = await auth.verifyOtp({ email, token: code, type: "email" })
      if (confirmation.error || confirmation.data.user?.id !== user.id) throw new SocialError("The confirmation code is invalid or expired.", 401)
    }
    return deleteVerifiedAccount(token!, user.id)
  }
  if (termsEnabled()) {
    const session = await socialSession(user)
    if (action === "acceptTerms") {
      requireCurrentTerms(body.termsVersion)
      if (!session.viewer) throw new SocialError("Create a profile to continue.", 403)
      await rpc("accept", user.id, { version: TERMS_VERSION }, "filmpulse_terms")
      return { viewer: session.viewer, termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: false }
    }
    if (action === "profile" && session.needsProfile) {
      requireCurrentTerms(body.termsVersion)
      validateProfileText(body.name); validateProfileText(body.handle)
      if (Object.hasOwn(body, "bio")) body.bio = normalizeProfileBio(body.bio)
      const result = await rpc("createProfile", user.id, { ...body, version: TERMS_VERSION }, "filmpulse_terms")
      return { ...result, termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: false }
    }
    if (session.accountRestricted) throw new SocialError("This profile is unavailable.", 403)
    if (session.needsTerms || session.needsProfile) throw new SocialError(TERMS_ERROR, 403)
  }
  if (action === "reportProfile") {
    const { database } = await clients()
    const { data, error } = await database.rpc("filmpulse_profile_reports", { p_action: "report", p_uid: user.id, p_args: { handle: String(body.handle || "") } })
    if (error) {
      const status = /^P04\d\d$/.test(error.code) ? Number(error.code.slice(2)) : 503
      throw new SocialError(status === 503 ? "The report could not be submitted." : error.message, status)
    }
    return data as SocialResponse
  }
  if (action === "profile") {
    validateProfileText(body.name); validateProfileText(body.handle)
    if (Object.hasOwn(body, "bio")) {
      body.bio = normalizeProfileBio(body.bio)
      return rpc("profile", user.id, body, "filmpulse_profile_bio")
    }
  }
  if (action === "sendRecommendation") {
    const note = Object.hasOwn(body, "note") ? normalizeRecommendationNote(body.note) : undefined
    if (body.mediaType !== "movie" && body.mediaType !== "tv") throw new SocialError("Choose movies or TV.")
    if (typeof body.mediaId !== "number") throw new SocialError("Title not found.", 404)
    const title = recommendationTitle(body.mediaType, body.mediaId)
    const media = await getRecommendationMedia(title.mediaType, title.tmdbId)
    const handle = String(body.handle || "")
    const result = await recommendationRpc("send", user.id, { handle, media, ...(note ? { note } : {}) })
    const config = apnsConfigFromEnvironment(process.env)
    if (config && result.message === "Recommendation sent.") {
      try {
        const { database } = await clients()
        await dispatchRecommendationPush(database, user.id, { handle, mediaType: title.mediaType, mediaId: title.tmdbId }, result, config)
      } catch {}
    }
    return result
  }
  if (action === "markRecommendationsRead") {
    if (!Array.isArray(body.ids) || body.ids.length > 100 ||
        body.ids.some(id => typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
      throw new SocialError("Invalid recommendations.")
    }
    return rpc("markRead", user.id, { ids: body.ids }, "filmpulse_recommendation_status")
  }
  if (action === "comment") body.text = validateComment(body.text)
  if (action === "reaction" || action === "comment") {
    if (typeof body.filmId !== "number" || !splitSocialTitleId(body.filmId)) throw new SocialError("Film not found.", 404)
    await ensureFilms([body.filmId])
  }
  if (action === "lineup") {
    const filmIds: unknown = body.filmIds
    if (!Array.isArray(filmIds) || filmIds.length > 10 || new Set(filmIds).size !== filmIds.length ||
        filmIds.some(id => typeof id !== "number" || !splitSocialTitleId(id))) {
      throw new SocialError("Choose up to ten different films.")
    }
    if (filmIds.length) await ensureFilms(filmIds)
  }
  if (!["profile", "reaction", "comment", "lineup", "follow", "block", "report"].includes(String(action))) throw new SocialError("Unknown action.")
  return rpc(String(action), user.id, body)
}
