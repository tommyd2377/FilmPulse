import { randomBytes, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { films, recommendationMedia, tvShows } from "./fixtures"
import { recommendationTitle } from "./title-id"
import { normalizeProfileBio, normalizeRecommendationNote, validateComment, validateProfileText } from "./moderation"
import { requireCurrentTerms, TERMS_DOCUMENTS, TERMS_ERROR, TERMS_VERSION, termsEnabled } from "./terms"
import { SocialError, type FeedItem, type Person, type ReactionValue, type SocialResponse, type RecommendationMedia } from "./types"

const titles = [...films, ...tvShows]
type Account = { email: string; handle: string; name: string; bio?: string; acceptedTermsVersion?: string; termsAcceptedAt?: string; lineup: number[]; following: string[]; blocked: string[]; reactions: Record<string, ReactionValue>; avatar?: { version: string; jpeg: string } }
type StoredComment = { id: string; handle: string; filmId: number; text: string; createdAt: string; hidden?: boolean }
type StoredEvent = { id: string; handle: string; filmId: number; kind: FeedItem["kind"]; value?: ReactionValue; text?: string; rank?: number; credit?: string; commentId?: string; createdAt: string }
type StoredRecommendation = { id: string; sender: string; recipient: string; media: RecommendationMedia; createdAt: string; unread?: boolean; note?: string }
type StoredPushDevice = { token: string; environment: "sandbox" | "production"; handle: string }
type UsernameReservation = { handle: string; owner: string; expiresAt: string }
type State = { usernameReservations?: UsernameReservation[]; pushDevices?: StoredPushDevice[]; profileReports?: { reporter: string; target: string; createdAt: string }[]; recommendations?: StoredRecommendation[]; accounts: Account[]; comments: StoredComment[]; events: StoredEvent[]; sessions: Record<string, string>; reports: { handle: string; commentId: string; createdAt: string; status?: "open" | "reviewed" | "resolved" }[] }
const initial: State = {
  accounts: [
    { email: "maya@example.test", handle: "maya", name: "Maya Chen", lineup: [666277, 76, 976893, 965150, 376867, 38, 120467, 329865, 496243, 157336], following: ["julian"], blocked: [], reactions: { "666277": 2 } },
    { email: "julian@example.test", handle: "julian", name: "Julian Reyes", lineup: [965150, 329865, 496243, 155], following: [], blocked: [], reactions: {} },
  ],
  comments: [{ id: "sample-comment", handle: "maya", filmId: 666277, text: "The last scene says so much with so little.", createdAt: "2026-11-29T12:00:00.000Z" }],
  events: [{ id: "sample-event", handle: "maya", filmId: 666277, kind: "reaction", value: 2, createdAt: "2026-11-29T12:00:00.000Z" }],
  sessions: {}, reports: [],
}
const directory = () => join(process.cwd(), ".filmpulse-data", "social")
let serial: Promise<unknown> = Promise.resolve()

async function load(): Promise<State> {
  try { return JSON.parse(await readFile(join(directory(), "demo.json"), "utf8")) as State }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    return structuredClone(initial)
  }
}
async function save(state: State) {
  await mkdir(directory(), { recursive: true, mode: 0o700 })
  const temp = join(directory(), `demo-${randomUUID()}.tmp`)
  await writeFile(temp, JSON.stringify(state), { mode: 0o600 })
  await rename(temp, join(directory(), "demo.json"))
}
// The demo is intended for one local Next.js process. Each mutation rereads and atomically replaces its file.
export async function localTransaction<T>(operation: (state: State) => Promise<{ result: T; changed?: boolean }> | { result: T; changed?: boolean }): Promise<T> {
  const run = serial.then(async () => {
    const state = await load()
    const { result, changed } = await operation(state)
    if (changed) await save(state)
    return result
  })
  serial = run.catch(() => undefined)
  return run
}
function viewerFor(state: State, token?: string | null) { return state.accounts.find(account => account.handle === (token ? state.sessions[token] : null)) }
export function localActive(state: State, viewer: Account | undefined, target: Account) { return !viewer || (!viewer.blocked.includes(target.handle) && !target.blocked.includes(viewer.handle)) }
const active = localActive
export function localPerson(state: State, account: Account): Person { return { handle: account.handle, name: account.name, bio: account.bio ?? "", followers: state.accounts.filter(other => other.following.includes(account.handle)).length, following: account.following.length, ...(account.avatar ? { avatarUrl: `/api/social/avatar/${account.handle}?v=${account.avatar.version}` } : {}) } }
const person = localPerson
function film(id: number) { const value = titles.find(item => item.id === id); if (!value) throw new SocialError("Film not found.", 404); return value }
function requiredAccount(account: Account | undefined) { if (!account) throw new SocialError("Please sign in to continue.", 401); return account }
function visibleRecommendations(state: State, account: Account) {
  return (state.recommendations || [])
    .filter(item => item.recipient === account.handle)
    .map(item => ({ item, sender: state.accounts.find(other => other.handle === item.sender) }))
    .filter((row): row is { item: StoredRecommendation; sender: Account } => !!row.sender && active(state, account, row.sender))
    .sort((a, b) => b.item.createdAt.localeCompare(a.item.createdAt) || b.item.id.localeCompare(a.item.id))
    .slice(0, 100)
}
function unreadRecommendationCount(state: State, account: Account) {
  return visibleRecommendations(state, account).filter(({ item }) => item.unread === true).length
}
function eventVisible(state: State, item: StoredEvent) {
  if (item.kind !== "comment") return true
  if (item.commentId) return state.comments.some(comment => comment.id === item.commentId && !comment.hidden)
  // Earlier local demo entries did not record the comment ID.
  return !state.comments.some(comment => comment.hidden && comment.handle === item.handle && comment.filmId === item.filmId && comment.text === item.text)
}
function event(state: State, account: Account, filmId: number, data: Partial<StoredEvent> & Pick<StoredEvent, "kind">) {
  state.events.unshift({ id: randomUUID(), handle: account.handle, filmId, createdAt: new Date().toISOString(), ...data })
}
export async function localGet(params: URLSearchParams, token?: string | null): Promise<SocialResponse> {
  return localTransaction<SocialResponse>(state => {
    const viewer = viewerFor(state, token)
    const base = { viewer: viewer ? person(state, viewer) : null }
    const view = params.get("view") || "session"
    if (view === "recommendationRecipients" || view === "recommendationInbox" || view === "recommendationSearch") {
      const account = requiredAccount(viewer)
      if (termsEnabled() && account.acceptedTermsVersion !== TERMS_VERSION) throw new SocialError(TERMS_ERROR, 403)
      if (view === "recommendationRecipients") return { result: { people: state.accounts.filter(other => other.following.includes(account.handle) && active(state, account, other)).map(other => person(state, other)) } }
      if (view === "recommendationInbox") return { result: { recommendations: visibleRecommendations(state, account).map(({ item, sender }) => ({ id: item.id, sender: person(state, sender), media: item.media, createdAt: item.createdAt, ...(item.note ? { note: item.note } : {}) })) } }
      const kind = params.get("kind")
      if (kind !== "movie" && kind !== "tv") throw new SocialError("Choose movies or TV.")
      const q = (params.get("q") || "").trim().toLowerCase().slice(0, 100)
      return { result: { media: q.length < 2 ? [] : recommendationMedia.filter(item => item.mediaType === kind && item.title.toLowerCase().includes(q)).slice(0, 20) } }
    }
    if (view === "session") return { result: { ...base, localDemo: true, ...(termsEnabled() ? { termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: !!viewer && viewer.acceptedTermsVersion !== TERMS_VERSION } : {}) } }
    if (view === "search") {
      const q = (params.get("q") || "").trim().toLowerCase().slice(0, 100)
      return { result: params.get("kind") === "users" ? { ...base, people: q ? state.accounts.filter(account => active(state, viewer, account) && `${account.name} ${account.handle}`.toLowerCase().includes(q)).slice(0, 20).map(account => ({ ...(viewer ? person(state, account) : { handle: account.handle, name: account.name, avatarUrl: person(state, account).avatarUrl }), topFilmTitle: account.lineup[0] ? film(account.lineup[0]).title : null })) : [] } : { ...base, films: q ? titles.filter(item => item.title.toLowerCase().includes(q)).slice(0, 20) : [] } }
    }
    if (view === "popular") {
      if (params.get("kind") === "friends" && !viewer) return { result: { ...base, films: [] } }
      if (params.get("kind") === "friends" && viewer) {
        const events = state.events.filter(item => {
          const author = state.accounts.find(account => account.handle === item.handle)
          return item.kind === "reaction" && (item.value ?? 0) > 0 && !!author && active(state, viewer, author) && viewer.following.includes(item.handle) && author.reactions[item.filmId] === item.value
        })
        const ids = [...new Set(events.map(item => item.filmId))]
        return { result: { ...base, films: ids.map(id => ({ ...film(id), recommendedBy: state.accounts.filter(account => viewer.following.includes(account.handle) && active(state, viewer, account) && (account.reactions[id] ?? 0) > 0).map(account => person(state, account)) })) } }
      }
      return { result: { ...base, films } }
    }
    if (view === "people") {
      if (!viewer) throw new SocialError("Please sign in to see followers and following.", 401)
      const target = state.accounts.find(account => account.handle === params.get("handle"))
      if (!target || !active(state, viewer, target)) throw new SocialError("Profile not found.", 404)
      const kind = params.get("kind")
      if (kind !== "followers" && kind !== "following") throw new SocialError("Unknown people list.")
      const matching = state.accounts.filter(account => active(state, viewer, account) && (kind === "followers" ? account.following.includes(target.handle) : target.following.includes(account.handle)))
      return { result: { ...base, people: matching.map(account => person(state, account)) } }
    }
    if (view === "profile") {
      const target = state.accounts.find(account => account.handle === params.get("handle"))
      if (!target || !active(state, viewer, target)) throw new SocialError("Profile not found.", 404)
      if (!viewer) return { result: { ...base, profile: person(state, target), lineup: target.lineup.map(film) } }
      const feed: FeedItem[] = state.events.filter(item => item.handle === target.handle && eventVisible(state, item)).slice(0, 50).map(item => ({ id: item.id, kind: item.kind, person: person(state, target), film: film(item.filmId), value: item.value, text: item.text, rank: item.rank, createdAt: item.createdAt }))
      return { result: { ...base, profile: person(state, target), lineup: target.lineup.map(film), following: !!viewer?.following.includes(target.handle), likes: Object.entries(target.reactions).filter(([, value]) => value > 0).map(([id]) => film(Number(id))), dislikes: Object.entries(target.reactions).filter(([, value]) => value < 0).map(([id]) => film(Number(id))), shared: viewer && viewer !== target ? target.lineup.filter(id => viewer.lineup.includes(id)).map(film) : [], feed, ...(viewer === target ? { unreadRecommendationCount: unreadRecommendationCount(state, viewer) } : {}) } }
    }
    if (view === "film") {
      const id = Number(params.get("filmId")); const item = film(id)
      const allowed = (account: Account) => active(state, viewer, account)
      const comments = state.comments.filter(comment => comment.filmId === id && !comment.hidden).map(comment => ({ comment, author: state.accounts.find(account => account.handle === comment.handle) })).filter((row): row is { comment: StoredComment; author: Account } => !!row.author && allowed(row.author)).map(({ comment, author }) => ({ id: comment.id, person: person(state, author), text: comment.text, createdAt: comment.createdAt }))
      const reactions = state.accounts.filter(account => allowed(account) && account.reactions[id]).map(account => ({ person: person(state, account), value: account.reactions[id] }))
      const recommender = state.accounts.find(account => account.handle === params.get("credit") && active(state, viewer, account) && account.lineup.includes(id))
      const recommendation = recommender ? { person: person(state, recommender), rank: recommender.lineup.indexOf(id) + 1 } : undefined
      return { result: { ...base, film: item, comments, reactions, ownReaction: viewer?.reactions[id] ?? null, inLineup: viewer?.lineup.includes(id) ?? false, ...(recommendation ? { recommendation } : {}) } }
    }
    if (view === "home") {
      const visible = state.events.filter(item => (viewer?.following.includes(item.handle) || item.handle === viewer?.handle) && eventVisible(state, item))
        .map(item => ({ item, author: state.accounts.find(account => account.handle === item.handle) }))
        .filter((row): row is { item: StoredEvent; author: Account } => !!row.author && active(state, viewer, row.author))
        .sort((a, b) => b.item.createdAt.localeCompare(a.item.createdAt) || (a.item.id < b.item.id ? 1 : a.item.id > b.item.id ? -1 : 0))
      const cursor = params.get("cursor")
      const anchor = cursor ? visible.find(({ item }) => item.id === cursor)?.item : undefined
      if (cursor && !anchor) throw new SocialError("The feed changed. Refresh to see the latest activity.")
      const remaining = anchor ? visible.filter(({ item }) => item.createdAt < anchor.createdAt || (item.createdAt === anchor.createdAt && item.id < anchor.id)) : visible
      const page = remaining.slice(0, 50)
      const feed: FeedItem[] = page.map(({ item, author }) => {
        const credit = item.credit ? state.accounts.find(account => account.handle === item.credit && active(state, viewer, account)) : undefined
        return { id: item.id, kind: item.kind, person: person(state, author), film: film(item.filmId), value: item.value, text: item.text, rank: item.rank, createdAt: item.createdAt, ...(credit ? { credit: person(state, credit) } : {}) }
      })
      return { result: { ...base, feed, nextCursor: remaining.length > 50 ? page[page.length - 1].item.id : null } }
    }
    throw new SocialError("Unknown view.")
  })
}
export async function localPost(body: Record<string, unknown>, token?: string | null): Promise<SocialResponse> {
  return localTransaction<SocialResponse>(state => {
    const viewer = viewerFor(state, token)
    const action = body.action
    if (action === "emailCode") {
      const email = String(body.email || "").trim().toLowerCase()
      if (!state.accounts.some(account => account.email === email)) throw new SocialError("Use a local demo account.")
      return { result: { message: "Demo code: 112233" } }
    }
    if (action === "verifyCode") {
      const account = state.accounts.find(item => item.email === String(body.email || "").trim().toLowerCase())
      if (!account || body.code !== "112233") throw new SocialError("The demo code is invalid.", 401)
      const accessToken = randomBytes(32).toString("base64url")
      const refreshToken = randomBytes(32).toString("base64url")
      state.sessions[accessToken] = account.handle
      state.sessions[refreshToken] = account.handle
      return { result: { viewer: person(state, account), session: { accessToken, refreshToken }, ...(termsEnabled() ? { termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: account.acceptedTermsVersion !== TERMS_VERSION } : {}) }, changed: true }
    }
    if (action === "refresh") {
      const handle = state.sessions[String(body.refreshToken || "")]
      if (!handle) throw new SocialError("Session expired.", 401)
      const accessToken = randomBytes(32).toString("base64url")
      const refreshToken = String(body.refreshToken)
      state.sessions[accessToken] = handle
      const account = state.accounts.find(account => account.handle === handle)!
      return { result: { viewer: person(state, account), session: { accessToken, refreshToken }, ...(termsEnabled() ? { termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: account.acceptedTermsVersion !== TERMS_VERSION } : {}) }, changed: true }
    }
    if (action === "apple") throw new SocialError("Apple sign-in is unavailable in the local demo.", 503)
    if (action === "signOut") { if (token) delete state.sessions[token]; if (typeof body.refreshToken === "string") delete state.sessions[body.refreshToken]; return { result: { viewer: null }, changed: true } }
    const account = requiredAccount(viewer)
    if (action === "registerPushDevice" || action === "unregisterPushDevice") {
      if (typeof body.token !== "string" || body.token.length < 2 || body.token.length > 1024 ||
          body.token.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(body.token) ||
          (body.environment !== "sandbox" && body.environment !== "production")) {
        throw new SocialError("Invalid device registration.")
      }
      if (action === "registerPushDevice" && termsEnabled() && account.acceptedTermsVersion !== TERMS_VERSION) throw new SocialError(TERMS_ERROR, 403)
      const deviceToken = body.token.toLowerCase()
      const devices = state.pushDevices ??= []
      const existing = devices.find(device => device.token === deviceToken && device.environment === body.environment)
      if (action === "registerPushDevice") {
        if (existing) existing.handle = account.handle
        else devices.push({ token: deviceToken, environment: body.environment, handle: account.handle })
      } else if (existing?.handle === account.handle) {
        devices.splice(devices.indexOf(existing), 1)
      }
      return { result: { message: "Saved." }, changed: true }
    }
    if (termsEnabled() && action === "acceptTerms") {
      requireCurrentTerms(body.termsVersion)
      const changed = account.acceptedTermsVersion !== TERMS_VERSION
      if (changed) {
        account.acceptedTermsVersion = TERMS_VERSION
        account.termsAcceptedAt = new Date().toISOString()
      }
      return { result: { viewer: person(state, account), termsVersion: TERMS_VERSION, ...TERMS_DOCUMENTS, needsTerms: false }, changed }
    }
    if (termsEnabled() && account.acceptedTermsVersion !== TERMS_VERSION && action !== "deleteAccount") throw new SocialError(TERMS_ERROR, 403)
    if (action === "sendRecommendation") {
      const note = Object.hasOwn(body, "note") ? normalizeRecommendationNote(body.note) : undefined
      const target = state.accounts.find(other => other.handle === String(body.handle || "").toLowerCase())
      if (!target || target === account || !active(state, account, target) || !target.following.includes(account.handle)) throw new SocialError("Recipient is unavailable.", 404)
      if (body.mediaType !== "movie" && body.mediaType !== "tv") throw new SocialError("Choose movies or TV.")
      if (typeof body.mediaId !== "number") throw new SocialError("Title not found.", 404)
      const title = recommendationTitle(body.mediaType, body.mediaId)
      const media = recommendationMedia.find(item => item.id === title.tmdbId && item.mediaType === title.mediaType)
      if (!media) throw new SocialError("Title not found.", 404)
      const recommendations = state.recommendations ??= []
      if (recommendations.some(item => item.sender === account.handle && item.recipient === target.handle && item.media.id === media.id && item.media.mediaType === media.mediaType)) return { result: { message: "Already recommended." } }
      if (recommendations.filter(item => item.sender === account.handle && Date.parse(item.createdAt) > Date.now() - 86400000).length >= 100) throw new SocialError("Daily recommendation limit reached.", 429)
      recommendations.unshift({ id: randomUUID(), sender: account.handle, recipient: target.handle, media, createdAt: new Date().toISOString(), unread: true, ...(note ? { note } : {}) })
      return { result: { message: "Recommendation sent." }, changed: true }
    }
    if (action === "markRecommendationsRead") {
      if (!Array.isArray(body.ids) || body.ids.length > 100 ||
          body.ids.some(id => typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
        throw new SocialError("Invalid recommendations.")
      }
      const ids = new Set(body.ids.map(id => id.toLowerCase()))
      let changed = false
      for (const item of state.recommendations || []) {
        const sender = state.accounts.find(other => other.handle === item.sender)
        if (item.recipient === account.handle && item.unread && ids.has(item.id.toLowerCase()) && sender && active(state, account, sender)) {
          item.unread = false
          changed = true
        }
      }
      return { result: { unreadRecommendationCount: unreadRecommendationCount(state, account) }, changed }
    }
    if (action === "profile") {
      const handle = String(body.handle || "").trim().toLowerCase(); const name = String(body.name || "").trim()
      if (!/^[a-z0-9_]{3,24}$/.test(handle) || !name || name.length > 80) throw new SocialError("Enter a name and a username of 3–24 letters, numbers, or underscores.")
      validateProfileText(name); validateProfileText(handle)
      const bio = Object.hasOwn(body, "bio") ? normalizeProfileBio(body.bio) : account.bio
      if (state.accounts.some(other => other !== account && other.handle === handle)) throw new SocialError("That username is already taken.", 409)
      const previous = account.handle
      if (handle !== previous) {
        const now = Date.now()
        const reservations = state.usernameReservations ??= []
        if (reservations.some(item => item.handle === handle && item.owner !== account.email && Date.parse(item.expiresAt) > now)) {
          throw new SocialError("That username is already taken.", 409)
        }
        state.usernameReservations = reservations.filter(item => item.handle !== handle && item.handle !== previous)
        state.usernameReservations.push({ handle: previous, owner: account.email, expiresAt: new Date(now + 168 * 60 * 60 * 1000).toISOString() })
      }
      for (const other of state.accounts) { other.following = other.following.map(item => item === previous ? handle : item); other.blocked = other.blocked.map(item => item === previous ? handle : item) }
      for (const comment of state.comments) if (comment.handle === previous) comment.handle = handle
      for (const item of state.events) { if (item.handle === previous) item.handle = handle; if (item.credit === previous) item.credit = handle }
      for (const report of state.reports) if (report.handle === previous) report.handle = handle
      for (const report of state.profileReports || []) { if (report.reporter === previous) report.reporter = handle; if (report.target === previous) report.target = handle }
      for (const item of state.recommendations || []) { if (item.sender === previous) item.sender = handle; if (item.recipient === previous) item.recipient = handle }
      for (const device of state.pushDevices || []) if (device.handle === previous) device.handle = handle
      for (const key of Object.keys(state.sessions)) if (state.sessions[key] === previous) state.sessions[key] = handle
      account.handle = handle; account.name = name
      if (bio !== undefined) account.bio = bio
    } else if (action === "reaction") {
      const id = Number(body.filmId); film(id)
      if (body.value !== null && ![2, 1, -1, -2].includes(Number(body.value))) throw new SocialError("Choose a valid reaction.")
      if (body.value === null) delete account.reactions[id]
      else {
        const value = Number(body.value) as ReactionValue
        const changed = account.reactions[id] !== value
        account.reactions[id] = value
        if (changed) event(state, account, id, { kind: "reaction", value, ...(typeof body.credit === "string" && state.accounts.some(a => a.handle === body.credit && a.lineup.includes(id) && active(state, account, a)) ? { credit: body.credit } : {}) })
      }
    } else if (action === "comment") {
      const id = Number(body.filmId); film(id); const text = validateComment(body.text); const commentId = randomUUID()
      state.comments.unshift({ id: commentId, handle: account.handle, filmId: id, text, createdAt: new Date().toISOString() }); event(state, account, id, { kind: "comment", text, commentId })
    } else if (action === "follow" || action === "block") {
      const handle = String(body.handle || "").toLowerCase(); const other = state.accounts.find(item => item.handle === handle)
      if (!other || other === account) throw new SocialError("Profile not found.", 404)
      if (action === "block") { if (!account.blocked.includes(handle)) account.blocked.push(handle); account.following = account.following.filter(item => item !== handle); other.following = other.following.filter(item => item !== account.handle) }
      else { if (!active(state, account, other)) throw new SocialError("Profile not found.", 404); account.following = account.following.includes(handle) ? account.following.filter(item => item !== handle) : [...account.following, handle] }
    } else if (action === "lineup") {
      if (!Array.isArray(body.filmIds) || body.filmIds.length > 10 || body.filmIds.some(id => !Number.isSafeInteger(id) || !titles.some(item => item.id === id)) || new Set(body.filmIds).size !== body.filmIds.length) throw new SocialError("Choose up to ten different films.")
      const previous = account.lineup; account.lineup = body.filmIds as number[]
      const changed = account.lineup.find((id, index) => previous[index] !== id)
      if (changed) event(state, account, changed, { kind: "lineup", rank: account.lineup.indexOf(changed) + 1 })
    } else if (action === "reportProfile") {
      const target = state.accounts.find(item => item.handle === String(body.handle || "").toLowerCase())
      if (!target || target === account || !active(state, account, target)) throw new SocialError("Profile not found.", 404)
      const reports = state.profileReports ??= []
      if (!reports.some(item => item.reporter === account.handle && item.target === target.handle)) reports.push({ reporter: account.handle, target: target.handle, createdAt: new Date().toISOString() })
      return { result: { message: "Profile reported. Thank you." }, changed: true }
    } else if (action === "report") {
      const commentId = String(body.commentId || "")
      const comment = state.comments.find(item => item.id === commentId && !item.hidden)
      const author = state.accounts.find(item => item.handle === comment?.handle)
      if (!comment || !author || !active(state, account, author)) throw new SocialError("Comment not found.", 404)
      if (!state.reports.some(item => item.handle === account.handle && item.commentId === commentId)) state.reports.push({ handle: account.handle, commentId, createdAt: new Date().toISOString(), status: "open" })
    } else if (action === "deleteAccount") {
      const removedCommentIds = new Set(state.comments.filter(item => item.handle === account.handle).map(item => item.id))
      state.reports = state.reports.filter(item => item.handle !== account.handle && !removedCommentIds.has(item.commentId))
      for (const item of state.events) if (item.credit === account.handle) delete item.credit
      state.profileReports = (state.profileReports || []).filter(item => item.reporter !== account.handle && item.target !== account.handle)
      state.recommendations = (state.recommendations || []).filter(item => item.sender !== account.handle && item.recipient !== account.handle)
      state.usernameReservations = (state.usernameReservations || []).filter(item => item.owner !== account.email)
      state.pushDevices = (state.pushDevices || []).filter(device => device.handle !== account.handle)
      state.accounts = state.accounts.filter(item => item !== account); state.comments = state.comments.filter(item => item.handle !== account.handle); state.events = state.events.filter(item => item.handle !== account.handle)
      for (const item of state.accounts) { item.following = item.following.filter(handle => handle !== account.handle); item.blocked = item.blocked.filter(handle => handle !== account.handle) }
      for (const key of Object.keys(state.sessions)) if (state.sessions[key] === account.handle) delete state.sessions[key]
      return { result: { viewer: null, message: "Account deleted." }, changed: true }
    } else throw new SocialError("Unknown action.")
    return { result: { viewer: person(state, account), message: "Saved." }, changed: true }
  })
}

// Test-only access to the local fixture store; it is never exposed through the HTTP API.
export async function localModerateComment(commentId: string, hidden: boolean) {
  return localTransaction(state => {
    const comment = state.comments.find(item => item.id === commentId)
    if (!comment) throw new SocialError("Comment not found.", 404)
    comment.hidden = hidden
    for (const report of state.reports) if (report.commentId === commentId) report.status = "resolved"
    return { result: undefined, changed: true }
  })
}
