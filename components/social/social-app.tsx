"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { flushSync } from "react-dom"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faApple, faGoogle } from "@fortawesome/free-brands-svg-icons"
import { ArrowLeft, Camera, Check, ChevronDown, ChevronRight, ChevronUp, CircleUserRound, Clapperboard, Home, MessageCircle, MoreHorizontal, Search, Settings, Share2, ThumbsDown, ThumbsUp, Users, X } from "lucide-react"
import { FilmPulseInformation, type InformationDocument } from "@/components/filmpulse-information"
import { socialTitleId, splitSocialTitleId } from "@/lib/social/title-id"
import "./social.css"

type Film = { id: number; title: string; year: number | null; posterUrl: string | null; overview?: string; director?: string; runtime?: number; trailerUrl?: string; watchUrl?: string; recommendedBy?: Person[] }
type Person = { handle: string; name: string; bio?: string | null; avatarUrl?: string | null; followers?: number; following?: number; topFilmTitle?: string | null }
type Media = { id: number; mediaType: "movie" | "tv"; title: string; year?: number | null; posterUrl?: string | null }
type Recommendation = { id: string; sender: Person; media: Media; createdAt: string; note?: string | null }
type Reaction = { person: Person; value: number }
type Comment = { id: string; person: Person; text: string; createdAt: string }
type FeedItem = { id: string; kind: "lineup" | "reaction" | "comment"; person: Person; film: Film; value?: number; text?: string; rank?: number; createdAt: string; credit?: Person }
type Envelope = { accountRestricted?: boolean; accountDeletionMethod?: "apple" | "google" | "email" | null; localDemo?: boolean; recommendations?: Recommendation[]; unreadRecommendationCount?: number; media?: Media[]; viewer?: Person | null; profile?: Person; film?: Film; recommendation?: { person: Person; rank: number }; films?: Film[]; people?: Person[]; feed?: FeedItem[]; comments?: Comment[]; reactions?: Reaction[]; lineup?: Film[]; following?: boolean; shared?: Film[]; likes?: Film[]; dislikes?: Film[]; needsProfile?: boolean; needsTerms?: boolean; termsVersion?: string; termsDocument?: InformationDocument | null; privacyDocument?: InformationDocument | null; ownReaction?: number | null; inLineup?: boolean; nextCursor?: string | null; message?: string; error?: string }
type View = "welcome" | "home" | "popular" | "search" | "profile" | "film" | "comments" | "edit" | "settings" | "editProfile" | "privacy" | "support" | "terms" | "people" | "recommendations"
type Location = { view: View; handle?: string; filmId?: number; credit?: string; kind?: "followers" | "following" }
type Modal = "auth" | "terms" | "rate" | "replace" | "filmOptions" | "personOptions" | "delete" | "recommend" | "recommendDetail" | "changeUsername"
type Pending = { action: string; [key: string]: unknown }

const labels: Record<number, string> = { 2: "Two thumbs up", 1: "Thumbs up", [-1]: "Thumbs down", [-2]: "Two thumbs down" }
const navItems = ["home", "popular", "search", "profile"] as const

function DoubleThumbs({ down = false }: { down?: boolean }) {
  return <span className={down ? "social-two-thumbs social-two-thumbs-down" : "social-two-thumbs"} aria-hidden="true" />
}

function validTermsDocument(value: InformationDocument | null | undefined): value is InformationDocument {
  return !!value && typeof value.title === "string" && value.title.trim().length > 0 && Array.isArray(value.sections) && value.sections.length > 0 && value.sections.every(section => !!section && typeof section.heading === "string" && Array.isArray(section.paragraphs) && section.paragraphs.every(paragraph => typeof paragraph === "string")) && value.sections.some(section => section.paragraphs.some(paragraph => paragraph.trim().length > 0))
}

class SocialRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

async function getData(query: Record<string, string>, signal?: AbortSignal): Promise<Envelope> {
  const response = await fetch(`/api/social?${new URLSearchParams(query)}`, { signal, cache: "no-store" })
  const body = await response.json() as Envelope
  if (!response.ok || body.error) throw new SocialRequestError(body.error || "Something went wrong. Please try again.", response.status)
  return body
}
async function postData(data: Pending): Promise<Envelope> {
  const response = await fetch("/api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
  const body = await response.json() as Envelope
  if (!response.ok || body.error) throw new Error(body.error || "Something went wrong. Please try again.")
  return body
}
function locationPath(location: Location): string {
  if (location.view === "people" && location.handle) return `/social/lineup/${encodeURIComponent(location.handle)}?view=${location.kind}`
  if (location.view === "profile" && location.handle) return `/social/lineup/${encodeURIComponent(location.handle)}`
  if ((location.view === "film" || location.view === "comments") && location.filmId) {
    const query = new URLSearchParams()
    if (location.credit) query.set("credit", location.credit)
    if (location.view === "comments") query.set("view", "comments")
    const suffix = query.toString()
    return `/social/film/${location.filmId}${suffix ? `?${suffix}` : ""}`
  }
  return location.view === "welcome" ? "/" : `/?view=${location.view}`
}
function safeWebUrl(value?: string | null): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value, "https://filmpulse.invalid")
    return url.protocol === "https:" || url.protocol === "http:" ? value : undefined
  } catch { return undefined }
}
function Heartbeat({ label, compact = false }: { label: string; compact?: boolean }) {
  return <span className={compact ? "social-heartbeat compact" : "social-heartbeat"} role="status" aria-label={label}><img src="/filmpulse-icon.svg" alt="" /><span className="social-sr-only">{label}</span></span>
}
function Poster({ film, className = "", onAvailabilityChange }: { film: Film; className?: string; onAvailabilityChange?: (available: boolean) => void }) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const posterUrl = safeWebUrl(film.posterUrl)
  const failed = !posterUrl || failedUrl === posterUrl
  const pending = !!posterUrl && !failed && loadedUrl !== posterUrl
  useEffect(() => {
    onAvailabilityChange?.(!!posterUrl && !failed && !pending)
  }, [posterUrl, failed, pending, onAvailabilityChange])
  return <span className={`social-poster ${className}${failed ? " social-poster-placeholder" : ""}`}>
    {!failed && <img className={pending ? "social-poster-image pending" : "social-poster-image"} src={posterUrl} alt="" onLoad={() => setLoadedUrl(posterUrl)} onError={() => setFailedUrl(posterUrl)} />}
    {pending && <Heartbeat compact label={`Loading poster for ${film.title}`} />}
    {failed && <><Clapperboard size={22} /><span>{film.title}</span></>}
  </span>
}

function DetailPoster({ film, onRate }: { film: Film; onRate: (trigger: HTMLButtonElement | null) => void }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const enlarged = useRef<HTMLButtonElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const singleTap = useRef<ReturnType<typeof setTimeout> | null>(null)
  const close = useRef<() => void>(() => {})
  const [open, setOpen] = useState(false)
  const [posterAvailable, setPosterAvailable] = useState(false)

  useEffect(() => () => {
    if (singleTap.current) clearTimeout(singleTap.current)
  }, [])

  useLayoutEffect(() => {
    if (!open || !trigger.current || !dialog.current || !enlarged.current || !veil.current) return
    const source = trigger.current
    const viewer = dialog.current
    const image = enlarged.current
    const backdrop = veil.current
    const previousOverflow = document.documentElement.style.overflow
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let imageMotion: Animation | null = null
    let backdropMotion: Animation | null = null
    let closing = false

    const stop = () => {
      if (imageMotion) { imageMotion.onfinish = null; imageMotion.cancel(); imageMotion = null }
      if (backdropMotion) { backdropMotion.cancel(); backdropMotion = null }
    }
    const thumbnailTransform = () => {
      const origin = source.getBoundingClientRect()
      const target = image.getBoundingClientRect()
      return `translate(${origin.left - target.left}px, ${origin.top - target.top}px) scale(${origin.width / target.width}, ${origin.height / target.height})`
    }
    const animate = (from: string, to: string, fromOpacity: number, toOpacity: number, finish: () => void) => {
      const timing = { duration: 800, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" as const }
      imageMotion = image.animate([{ transform: from }, { transform: to }], timing)
      backdropMotion = backdrop.animate([{ opacity: fromOpacity }, { opacity: toOpacity }], timing)
      imageMotion.onfinish = finish
    }
    const finishClose = () => {
      stop()
      source.style.visibility = ""
      if (viewer.open) viewer.close()
      document.documentElement.style.overflow = previousOverflow
      setOpen(false)
      source.focus({ preventScroll: true })
    }

    const originalImage = source.querySelector("img")
    if (originalImage?.naturalWidth && originalImage.naturalHeight) {
      image.style.setProperty("--poster-ratio", String(originalImage.naturalWidth / originalImage.naturalHeight))
    }
    document.documentElement.style.overflow = "hidden"
    viewer.showModal()
    source.style.visibility = "hidden"
    image.focus({ preventScroll: true })
    if (!reducedMotion) animate(thumbnailTransform(), "none", 0, 1, stop)
    close.current = () => {
      if (closing) return
      closing = true
      if (reducedMotion) { finishClose(); return }
      const from = getComputedStyle(image).transform
      const opacity = Number(getComputedStyle(backdrop).opacity)
      stop()
      animate(from, thumbnailTransform(), opacity, 0, finishClose)
    }
    const onResize = () => { if (closing) finishClose(); else stop() }
    window.addEventListener("resize", onResize)
    return () => {
      window.removeEventListener("resize", onResize)
      stop()
      source.style.visibility = ""
      document.documentElement.style.overflow = previousOverflow
      if (viewer.open) viewer.close()
      close.current = () => {}
    }
  }, [open])

  const activate = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) {
      if (singleTap.current) { clearTimeout(singleTap.current); singleTap.current = null }
      setOpen(true)
      return
    }
    if (singleTap.current) {
      clearTimeout(singleTap.current)
      singleTap.current = null
      onRate(trigger.current)
      return
    }
    singleTap.current = setTimeout(() => { singleTap.current = null; setOpen(true) }, 350)
  }

  return <>
    <button ref={trigger} type="button" className="social-detail-poster-trigger" onClick={activate} disabled={!posterAvailable} aria-label={`Enlarge poster for ${film.title}`}>
      <Poster film={film} className="social-large-poster" onAvailabilityChange={setPosterAvailable} />
    </button>
    <dialog ref={dialog} className="social-poster-viewer" aria-label={`Poster for ${film.title}`} onCancel={event => { event.preventDefault(); close.current() }} onClick={event => { if (event.target === event.currentTarget) close.current() }}>
      <div ref={veil} className="social-poster-viewer-veil" />
      <button ref={enlarged} type="button" className="social-poster-viewer-image" aria-label="Close enlarged poster" onClick={() => close.current()}>
        <Poster film={film} />
      </button>
    </dialog>
  </>
}
function Avatar({ person }: { person: Person }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const avatarUrl = safeWebUrl(person.avatarUrl)
  return <span className="social-avatar">{avatarUrl && avatarUrl !== failedUrl ? <img src={avatarUrl} alt="" onError={() => setFailedUrl(avatarUrl)} /> : person.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}</span>
}

function ProfileBio({ text }: { text: string }) {
  const content = useRef<HTMLParagraphElement>(null)
  const [expanded, setExpanded] = useState(false)
  const [truncated, setTruncated] = useState(false)
  useEffect(() => {
    setExpanded(false)
  }, [text])
  useEffect(() => {
    const element = content.current
    if (!element || expanded) return
    const measure = () => setTruncated(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [text, expanded])
  return <div className="social-profile-bio">
    <p ref={content} className={expanded ? "" : "social-profile-bio-clamped"}>{text}</p>
    {truncated && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? "Less" : "More"}</button>}
  </div>
}

async function prepareProfilePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024) throw new Error("Choose an image smaller than 20 MB.")
  const imageUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = imageUrl
    await image.decode()
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    if (!side) throw new Error("This image could not be opened.")
    const canvas = document.createElement("canvas")
    canvas.width = 512
    canvas.height = 512
    const context = canvas.getContext("2d")
    if (!context) throw new Error("This image could not be prepared.")
    context.fillStyle = "#fff"
    context.fillRect(0, 0, 512, 512)
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 512, 512)
    const photo = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.82))
    if (!photo || photo.type !== "image/jpeg" || photo.size > 512 * 1024) throw new Error("This image could not be prepared. Try another photo.")
    return photo
  } catch (reason) {
    if (reason instanceof Error && reason.message.startsWith("This image")) throw reason
    throw new Error("This image could not be opened. Try another photo.")
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}

function EditableAvatar({ person, onUpdated, onBusyChange, disabled = false }: { person: Person; onUpdated: (person: Person) => void; onBusyChange: (busy: boolean) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  async function upload(file?: File) {
    if (!file || uploading || disabled) return
    setUploading(true)
    onBusyChange(true)
    setError("")
    try {
      const photo = await prepareProfilePhoto(file)
      const response = await fetch("/api/social/avatar", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: photo })
      const result = await response.json() as Envelope
      if (!response.ok || result.error || !result.viewer) throw new Error(result.error || "Could not save your photo. Please try again.")
      onUpdated(result.viewer)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your photo. Please try again.")
    } finally {
      setUploading(false)
      onBusyChange(false)
      if (input.current) input.current.value = ""
    }
  }
  return <div className="social-profile-photo">
    <button type="button" className="social-profile-photo-button" aria-label={person.avatarUrl ? "Change profile photo" : "Add profile photo"} disabled={uploading || disabled} onClick={() => input.current?.click()}>
      <Avatar person={person} />
      <span className="social-profile-photo-camera"><Camera size={15} aria-hidden="true" /></span>
    </button>
    <input ref={input} className="social-sr-only" type="file" accept="image/*" tabIndex={-1} onChange={event => void upload(event.target.files?.[0])} />
    {uploading && <Heartbeat compact label="Saving profile photo" />}
    {error && <span className="social-profile-photo-error" role="alert">{error}</span>}
  </div>
}
function elapsed(value: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(value)) / 60000)
  if (!Number.isFinite(minutes) || minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m`
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h`
  return `${Math.floor(minutes / 1440)}d`
}

function RecommendationComposer({ initialMedia, onSent }: { initialMedia: Media | null; onSent: () => void }) {
  const [media, setMedia] = useState<Media | null>(initialMedia)
  const [kind, setKind] = useState<"movie" | "tv">("movie")
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Media[]>([])
  const [recipients, setRecipients] = useState<Person[]>([])
  const [recipient, setRecipient] = useState("")
  const [note, setNote] = useState("")
  const [recipientsLoading, setRecipientsLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const busy = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    getData({ view: "recommendationRecipients" }, controller.signal).then(result => setRecipients(result.people || [])).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load followers.") }).finally(() => { if (!controller.signal.aborted) setRecipientsLoading(false) })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (media || !query.trim()) { setResults([]); setSearching(false); return }
    const controller = new AbortController()
    setSearching(true)
    const timer = window.setTimeout(() => {
      getData({ view: "recommendationSearch", kind, q: query.trim() }, controller.signal).then(result => setResults(result.media || [])).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Search failed.") }).finally(() => { if (!controller.signal.aborted) setSearching(false) })
    }, 250)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [media, kind, query])
  async function send(event: React.FormEvent) {
    event.preventDefault()
    if (busy.current || !media || !recipient) return
    busy.current = true; setSending(true); setError("")
    const trimmedNote = note.trim()
    try { await postData({ action: "sendRecommendation", handle: recipient, mediaType: media.mediaType, mediaId: media.id, ...(trimmedNote ? { note: trimmedNote } : {}) }); onSent() }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not send the recommendation.") }
    finally { busy.current = false; setSending(false) }
  }
  return <form className="social-recommend-compose" onSubmit={send}>
    <p>Choose a film or TV show and one of your followers. Only they can see your recommendation.</p>
    {media ? <div className="social-recommend-selection"><strong>{media.title}</strong><span>{media.mediaType === "tv" ? "TV" : "Film"}{media.year ? ` · ${media.year}` : ""}</span><button type="button" onClick={() => setMedia(null)}>Change title</button></div> : <><div className="social-segment" aria-label="Recommendation media type"><button type="button" aria-pressed={kind === "movie"} onClick={() => { if (kind !== "movie") { setSearching(!!query.trim()); setKind("movie") } }}>Films</button><button type="button" aria-pressed={kind === "tv"} onClick={() => { if (kind !== "tv") { setSearching(!!query.trim()); setKind("tv") } }}>TV</button></div><label className="social-search"><Search size={20} /><input aria-label="Search films or TV" type="search" value={query} onChange={event => { setSearching(!!event.target.value.trim()); setQuery(event.target.value) }} placeholder={kind === "movie" ? "Search films" : "Search TV shows"} /></label>{searching ? <Heartbeat compact label="Searching titles" /> : results.map(item => <button className="social-film-row" type="button" key={`${item.mediaType}-${item.id}`} onClick={() => { setMedia(item); setResults([]) }}><Poster film={{ ...item, year: item.year ?? null, posterUrl: item.posterUrl ?? null }} /><span className="social-row-label"><strong>{item.title}</strong><small>{item.year ?? (item.mediaType === "tv" ? "TV" : "Film")}</small></span></button>)}</>}
    <label htmlFor="social-recommend-recipient">Send to a follower</label>
    {recipientsLoading ? <Heartbeat compact label="Loading followers" /> : <select id="social-recommend-recipient" value={recipient} onChange={event => setRecipient(event.target.value)} required><option value="">Choose a follower</option>{recipients.map(person => <option key={person.handle} value={person.handle}>{person.name} (@{person.handle})</option>)}</select>}
    {!recipientsLoading && !recipients.length && <p>When someone follows you, you can recommend a title to them here.</p>}
    <label htmlFor="social-recommend-note">Note (optional)</label>
    <textarea id="social-recommend-note" rows={3} value={note} onChange={event => setNote(Array.from(event.target.value.replace(/\r\n?/g, "\n")).slice(0, 250).join(""))} aria-describedby="social-recommend-note-count" />
    <small id="social-recommend-note-count">{Array.from(note).length} / 250</small>
    {error && <p role="alert" className="social-auth-error">{error}</p>}
    <button className="social-button primary" disabled={!media || !recipient || sending}>{sending ? <Heartbeat compact label="Sending recommendation" /> : "Send recommendation"}</button>
  </form>
}

export function SocialApp({ initialView, initialHandle, initialFilmId, initialCredit, initialKind, supportEmail }: { initialView: View; initialHandle?: string; initialFilmId?: number; initialCredit?: string; initialKind?: "followers" | "following"; supportEmail?: string }) {
  const { theme, setTheme } = useTheme()
  const [appearanceReady, setAppearanceReady] = useState(false)
  useEffect(() => setAppearanceReady(true), [])
  const [location, setLocation] = useState<Location>({ view: initialView, handle: initialHandle, filmId: initialFilmId, credit: initialCredit, kind: initialKind })
  const [viewer, setViewer] = useState<Person | null>(null)
  const [accountRestricted, setAccountRestricted] = useState(false)
  const [needsProfile, setNeedsProfile] = useState(false)
  const [needsTerms, setNeedsTerms] = useState(false)
  const [termsInfo, setTermsInfo] = useState<{ version: string; document: InformationDocument | null; privacy: InformationDocument | null }>({ version: "", document: null, privacy: null })
  const termsVersion = termsInfo.version
  const termsDocument = termsInfo.document
  const privacyDocument = termsInfo.privacy
  const documentsReady = !!termsDocument && !!privacyDocument
  const [agreedTerms, setAgreedTerms] = useState(false)
  const [authDocument, setAuthDocument] = useState<"privacy" | "terms" | "support" | null>(null)
  const [appleAvailable, setAppleAvailable] = useState(false)
  const [googleAvailable, setGoogleAvailable] = useState(false)
  const [deletionMethod, setDeletionMethod] = useState<"apple" | "google" | "email" | null>(null)
  const [deletionMethodLoading, setDeletionMethodLoading] = useState(false)
  const [deletionEmail, setDeletionEmail] = useState("")
  const [deletionCode, setDeletionCode] = useState("")
  const [deletionCodeSent, setDeletionCodeSent] = useState(false)
  const [localDemo, setLocalDemo] = useState(false)
  const [data, setData] = useState<Envelope>({})
  const [loading, setLoading] = useState(true)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [olderError, setOlderError] = useState("")
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")
  const [revision, setRevision] = useState(0)
  const [searchKind, setSearchKind] = useState<"films" | "users">("films")
  const [query, setQuery] = useState("")
  const [popularKind, setPopularKind] = useState<"top" | "theaters" | "friends">("top")
  const [profileTab, setProfileTab] = useState<"lineup" | "likes" | "dislikes" | "activity">("lineup")
  const [comment, setComment] = useState("")
  const [giveCredit, setGiveCredit] = useState(false)
  const [lineup, setLineup] = useState<Film[]>([])
  const [editingLineup, setEditingLineup] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const [retainedModal, setRetainedModal] = useState<Modal | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [authStep, setAuthStep] = useState<"email" | "code" | "profile">("email")
  const [displayName, setDisplayName] = useState("")
  const [username, setUsername] = useState("")
  const [profileName, setProfileName] = useState("")
  const [profileUsername, setProfileUsername] = useState("")
  const [profileBio, setProfileBio] = useState("")
  const [profileError, setProfileError] = useState("")
  const [photoUploading, setPhotoUploading] = useState(false)
  const [recommendedMedia, setRecommendedMedia] = useState<Media | null>(null)
  const [recommendationDetail, setRecommendationDetail] = useState<{ item: Recommendation; recipient: string } | null>(null)
  const [recommendationDataOwner, setRecommendationDataOwner] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  const [authError, setAuthError] = useState("")
  const renamedHandles = useRef(new Map<string, string>())
  const transition = useRef<ViewTransition | null>(null)
  const transitionSequence = useRef(0)
  const historyIndex = useRef(0)
  const busy = useRef(false)
  const rateTrigger = useRef<HTMLElement | null>(null)
  const rateChoice = useRef<HTMLButtonElement>(null)
  const firstLoad = useRef(true)
  const olderRequest = useRef<AbortController | null>(null)
  const pendingRecommendationRead = useRef<{ result: Envelope; handle: string } | null>(null)
  const oauthPending = useRef<{ status: string; action: Pending | null } | null>(null)
  const deletionCallback = useRef<string | null>(null)

  function applyTermsBootstrap(result: Envelope) {
    if (typeof result.termsVersion === "string" && result.termsVersion) {
      setTermsInfo({ version: result.termsVersion, document: validTermsDocument(result.termsDocument) ? result.termsDocument : null, privacy: validTermsDocument(result.privacyDocument) ? result.privacyDocument : null })
      setAgreedTerms(false)
    }
    if (typeof result.needsTerms === "boolean") setNeedsTerms(result.needsTerms)
  }

  const animateRoute = useCallback((update: () => void, direction: "forward" | "back" | "tab") => {
    const sequence = ++transitionSequence.current
    transition.current?.skipTransition()
    document.documentElement.dataset.socialDirection = direction
    const commit = () => {
      if (sequence === transitionSequence.current) flushSync(update)
    }
    if (typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      try {
        document.documentElement.dataset.socialTransition = "active"
        const active = document.startViewTransition(commit)
        transition.current = active
        void active.finished.catch(() => {}).finally(() => { if (transition.current === active) { transition.current = null; delete document.documentElement.dataset.socialTransition } })
        return
      } catch { delete document.documentElement.dataset.socialTransition /* The route still updates if capture fails. */ }
    }
    commit()
  }, [])
  const navigate = useCallback((next: Location, replace = false) => {
    const direction = navItems.some(tab => tab === next.view) && !(next.view === "profile" && next.handle && next.handle !== viewer?.handle) ? "tab" : "forward"
    setRecommendationDetail(null)
    animateRoute(() => {
      setLocation(next)
      setProfileTab("lineup")
      setError("")
      setNotice("")
      setActionError("")
      const path = locationPath(next)
      if (window.location.pathname + window.location.search !== path) {
        if (replace) window.history.replaceState({ ...window.history.state, socialLocation: next, socialIndex: historyIndex.current }, "", path)
        else {
          historyIndex.current += 1
          window.history.pushState({ socialLocation: next, socialIndex: historyIndex.current }, "", path)
        }
      }
      window.scrollTo({ top: 0 })
    }, direction)
  }, [animateRoute, viewer?.handle])
  const back = useCallback(() => {
    if (location.view === "edit") setEditingLineup(false)
    if (historyIndex.current > 0) window.history.back()
    else if (location.view === "privacy" || location.view === "support" || location.view === "terms") navigate({ view: "welcome" }, true)
    else if (location.view === "editProfile") navigate({ view: "settings" }, true)
    else navigate({ view: "popular" }, true)
  }, [location.view, navigate])

  useEffect(() => {
    const existingIndex = window.history.state?.socialIndex
    historyIndex.current = Number.isSafeInteger(existingIndex) ? existingIndex : 0
    if (!Number.isSafeInteger(existingIndex)) window.history.replaceState({ ...window.history.state, socialIndex: 0 }, "", window.location.href)
    const onPop = (event: PopStateEvent) => {
      const nextIndex = event.state?.socialIndex
      const direction = Number.isSafeInteger(nextIndex) && nextIndex > historyIndex.current ? "forward" : "back"
      historyIndex.current = Number.isSafeInteger(nextIndex) ? nextIndex : 0
      const stored = event.state?.socialLocation as Location | undefined
      const parts = window.location.pathname.split("/").filter(Boolean)
      const query = new URLSearchParams(window.location.search)
      let next: Location
      if (stored?.view) next = stored
      else if (parts[1] === "lineup" && parts[2]) next = { view: query.get("view") === "followers" || query.get("view") === "following" ? "people" : "profile", kind: query.get("view") === "followers" ? "followers" : "following", handle: decodeURIComponent(parts[2]) }
      else if (parts[1] === "film" && parts[2]) next = { view: query.get("view") === "comments" ? "comments" : "film", filmId: Number(parts[2]), credit: query.get("credit") || undefined }
      else next = { view: (["home", "popular", "search", "profile", "edit", "settings", "editProfile", "privacy", "support", "terms", "recommendations"].includes(query.get("view") || "") ? query.get("view") : "welcome") as View }
      const renamed = next.view === "profile" && next.handle ? renamedHandles.current.get(next.handle) : undefined
      if (renamed) {
        next = { ...next, handle: renamed }
        window.history.replaceState({ ...event.state, socialLocation: next }, "", locationPath(next))
      }
      animateRoute(() => { setLocation(next); setModal(null); setRecommendationDetail(null) }, direction)
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [animateRoute])
  useEffect(() => {
    const controller = new AbortController()
    const current = new URL(window.location.href)
    const callback = current.searchParams.get("fpAuth")
    const deleteParameter = current.searchParams.get("fpDelete")
    if (deleteParameter) deletionCallback.current = deleteParameter
    const deleteResult = deletionCallback.current
    let authProvider = "Apple"
    try { if (sessionStorage.getItem("filmpulse_oauth_provider") === "google") authProvider = "Google" } catch { /* Sign-in can still be confirmed without a saved intent. */ }
    if (callback && !oauthPending.current) {
      let action: Pending | null = null
      try {
        const raw = sessionStorage.getItem(authProvider === "Google" ? "filmpulse_pending_google" : "filmpulse_pending_apple")
        if (raw) {
          const value = JSON.parse(raw) as { expires: number; action: Pending }
          if (value.expires > Date.now() && ["reaction", "comment", "follow", "addIntent", "profileTab", "people", "recommendIntent", "recommendInbox", "reportProfile"].includes(value.action?.action)) action = value.action
        }
      } catch { /* A missing or invalid pending action has no effect. */ }
      oauthPending.current = { status: callback, action }
      current.searchParams.delete("fpAuth")
      window.history.replaceState(window.history.state, "", current.pathname + current.search + current.hash)
    }
    if (deleteParameter) {
      current.searchParams.delete("fpDelete")
      window.history.replaceState(window.history.state, "", current.pathname + current.search + current.hash)
    }
    const authResult = oauthPending.current?.status
    const saved = oauthPending.current?.action ?? null
    fetch("/api/social/apple?check=1", { signal: controller.signal, cache: "no-store" }).then(response => response.json()).then(result => setAppleAvailable(result.available === true)).catch(() => {})
    fetch("/api/social/google/web?check=1", { signal: controller.signal, cache: "no-store" }).then(response => response.json()).then(result => setGoogleAvailable(result.available === true)).catch(() => {})
    getData({ view: "session" }, controller.signal).then(async result => {
      if (controller.signal.aborted) return
      setViewer(result.viewer ?? null); setAccountRestricted(result.accountRestricted === true); setNeedsProfile(!!result.needsProfile); setLocalDemo(result.localDemo === true)
      applyTermsBootstrap(result)
      if (authResult) { try { sessionStorage.removeItem("filmpulse_pending_apple"); sessionStorage.removeItem("filmpulse_pending_google"); sessionStorage.removeItem("filmpulse_oauth_provider") } catch {} oauthPending.current = null }
      if (deleteResult === "success" && !result.viewer) setNotice("Your account was deleted.")
      else if (deleteResult) setError("Account deletion could not be completed. Please try again.")
      if (deleteResult) deletionCallback.current = null
      if (result.accountRestricted) { setPending(null); setModal(null); return }
      if (result.needsProfile && !authResult) { setAuthStep("profile"); setModal("auth"); return }
      if (authResult === "error") { setError(`${authProvider} sign-in could not be completed. Please try again.`); return }
      if (result.viewer && result.needsTerms) { setPending(saved); setAgreedTerms(false); setModal("terms"); return }
      if (authResult !== "success") return
      if (result.needsProfile) { setPending(saved); setAuthStep("profile"); setModal("auth"); return }
      if (!result.viewer) { setError(`${authProvider} sign-in could not be completed. Please try again.`); return }
      if (saved?.action === "recommendIntent") { setRecommendedMedia(saved.media as Media | null); setModal("recommend") }
      else if (saved?.action === "recommendInbox") { setLocation({ view: "recommendations" }) }
      else if (saved?.action === "people" && typeof saved.handle === "string" && (saved.kind === "followers" || saved.kind === "following")) {
        setLocation({ view: "people", handle: saved.handle, kind: saved.kind })
      } else if (saved?.action === "profileTab" && (saved.tab === "likes" || saved.tab === "dislikes" || saved.tab === "activity")) {
        setProfileTab(saved.tab)
      } else if (saved?.action === "addIntent") {
        const profile = await getData({ view: "profile", handle: result.viewer.handle })
        setLineup(profile.lineup || []); setModal("replace")
      } else if (saved) {
        await postData(saved)
        setRevision(value => value + 1)
        setNotice(saved.action === "reaction" ? "Reaction saved" : saved.action === "reportProfile" ? "Profile reported" : "Saved")
      }
    }).catch(reason => { if (!controller.signal.aborted && (authResult || deleteResult)) setError(reason instanceof Error ? reason.message : "Unable to confirm your account. Please try again.") })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    if (viewer && !needsProfile && !needsTerms && location.view === "welcome" && !modal && !pending && !oauthPending.current) {
      const timer = window.setTimeout(() => navigate({ view: "home" }, true), 0)
      return () => window.clearTimeout(timer)
    }
  }, [viewer, needsProfile, needsTerms, location.view, modal, pending, navigate])
  useEffect(() => {
    olderRequest.current?.abort()
    olderRequest.current = null
    setLoadingOlder(false)
    setOlderError("")
    if (location.view === "recommendations" && !viewer) { setLoading(false); setData({}); return }
    if (["welcome", "settings", "editProfile", "privacy", "support", "terms"].includes(location.view)) { setLoading(false); return }
    if (location.view === "popular" && popularKind === "friends" && !viewer) { setLoading(false); setData({}); return }
    if (location.view === "profile" && !location.handle && !viewer) { setLoading(false); setData({}); return }
    const view = location.view === "comments" ? "film" : location.view === "edit" ? "profile" : location.view === "recommendations" ? "recommendationInbox" : location.view
    const params: Record<string, string> = { view }
    if (view === "film" && location.filmId) params.filmId = String(location.filmId)
    if (location.credit) params.credit = location.credit
    if (view === "profile" || view === "people") params.handle = location.handle || viewer?.handle || ""
    if (view === "people") params.kind = location.kind || "followers"
    if (view === "popular") params.kind = popularKind
    if (view === "search") { params.kind = searchKind; params.q = query }
    const controller = new AbortController()
    const delay = view === "search" && !firstLoad.current ? 250 : 0
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError("")
      getData(params, controller.signal).then(result => {
        if (controller.signal.aborted) return
        if (view === "recommendationInbox" && viewer?.handle) {
          pendingRecommendationRead.current = { result, handle: viewer.handle }
          setRecommendationDataOwner(viewer.handle)
        }
        setData(result)
        if (result.viewer !== undefined) setViewer(result.viewer)
        if (view === "profile" && !(location.view === "edit" && editingLineup)) setLineup(result.lineup || [])
      }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Unable to load FilmPulse.") }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
      firstLoad.current = false
    }, delay)
    return () => { window.clearTimeout(timer); controller.abort(); olderRequest.current?.abort() }
  }, [location, viewer?.handle, query, searchKind, popularKind, revision])
  useEffect(() => {
    const pendingRead = pendingRecommendationRead.current
    if (location.view !== "recommendations" || loading || error || !pendingRead ||
        pendingRead.result !== data || pendingRead.handle !== viewer?.handle) return
    pendingRecommendationRead.current = null
    const ids = (data.recommendations || []).map(item => item.id)
    if (!ids.length) return
    void postData({ action: "markRecommendationsRead", ids }).then(result => {
      if (result.unreadRecommendationCount === undefined) return
      setData(current => current.profile?.handle === pendingRead.handle
        ? { ...current, unreadRecommendationCount: result.unreadRecommendationCount }
        : current)
    }).catch(() => { /* A later inbox visit will retry. */ })
  }, [location.view, viewer?.handle, loading, data, error])
  useEffect(() => {
    if (location.view === "editProfile" && viewer) {
      setProfileName(viewer.name)
      setProfileUsername(viewer.handle)
      setProfileBio(viewer.bio || "")
      setProfileError("")
    }
  }, [location.view, viewer?.handle])
  useEffect(() => {
    if (modal) { setRetainedModal(modal); return }
    setAuthDocument(null)
    if (!retainedModal) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setRetainedModal(null); return }
    const value = getComputedStyle(document.documentElement).getPropertyValue("--social-motion").trim()
    const duration = value.endsWith("ms") ? parseFloat(value) : parseFloat(value) * 1000
    const timer = window.setTimeout(() => setRetainedModal(null), Number.isFinite(duration) ? duration : 800)
    return () => window.clearTimeout(timer)
  }, [modal, retainedModal])
  useEffect(() => {
    setRecommendationDetail(null)
    setModal(current => current === "recommendDetail" ? null : current)
  }, [viewer?.handle])
  useLayoutEffect(() => {
    if (modal === "rate") {
      rateChoice.current?.focus({ preventScroll: true })
      return
    }
    if (!modal && rateTrigger.current) {
      rateTrigger.current.focus({ preventScroll: true })
      rateTrigger.current = null
    }
  }, [modal])
  useEffect(() => {
    if (modal !== "delete") return
    const controller = new AbortController()
    setDeletionMethod(null); setDeletionMethodLoading(true); setDeletionEmail(""); setDeletionCode(""); setDeletionCodeSent(false)
    getData({ view: "session" }, controller.signal).then(result => {
      if (!result.viewer && !result.accountRestricted) throw new Error("Please sign in again.")
      if (result.localDemo) setDeletionMethod("email")
      else if (result.accountDeletionMethod) setDeletionMethod(result.accountDeletionMethod)
      else throw new Error("Unable to confirm your account sign-in method.")
    }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Unable to confirm your account sign-in method.") }).finally(() => { if (!controller.signal.aborted) setDeletionMethodLoading(false) })
    return () => controller.abort()
  }, [modal])
  useEffect(() => {
    if (!modal) return
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { if (authDocument) setAuthDocument(null); else { setModal(null); if (modal === "delete") setError("") } } }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [modal, authDocument])

  async function loadOlderActivity() {
    const cursor = data.nextCursor
    if (!cursor || loadingOlder || olderRequest.current) return
    const controller = new AbortController()
    olderRequest.current = controller
    setLoadingOlder(true)
    setOlderError("")
    try {
      const page = await getData({ view: "home", cursor }, controller.signal)
      if (controller.signal.aborted) return
      if (page.nextCursor === cursor) throw new Error("Older activity could not be loaded. Please try again.")
      setData(current => {
        if (current.nextCursor !== cursor) return current
        const known = new Set((current.feed || []).map(item => item.id))
        const fresh = (page.feed || []).filter(item => {
          if (known.has(item.id)) return false
          known.add(item.id)
          return true
        })
        return { ...current, feed: [...(current.feed || []), ...fresh], nextCursor: page.nextCursor ?? null }
      })
    } catch (reason) {
      if (controller.signal.aborted) return
      if (reason instanceof SocialRequestError && reason.status === 400) {
        setNotice("The feed changed. Showing the latest activity.")
        setRevision(value => value + 1)
      } else {
        setOlderError(reason instanceof Error ? reason.message : "Older activity could not be loaded. Please try again.")
      }
    } finally {
      if (!controller.signal.aborted) { olderRequest.current = null; setLoadingOlder(false) }
    }
  }

  function beginWork() {
    if (busy.current) return false
    busy.current = true
    setWorking(true)
    return true
  }
  function endWork() {
    busy.current = false
    setWorking(false)
  }
  async function resumePending(action: Pending | null, person: Person) {
    if (!action) return
    if (action.action === "recommendIntent") { setRecommendedMedia(action.media as Media | null); setModal("recommend") }
    else if (action.action === "recommendInbox") navigate({ view: "recommendations" })
    else if (action.action === "people" && typeof action.handle === "string" && (action.kind === "followers" || action.kind === "following")) navigate({ view: "people", handle: action.handle, kind: action.kind })
    else if (action.action === "profileTab" && (action.tab === "likes" || action.tab === "dislikes" || action.tab === "activity")) setProfileTab(action.tab)
    else if (action.action === "addIntent") {
      const profile = await getData({ view: "profile", handle: person.handle })
      setLineup(profile.lineup || [])
      setModal("replace")
    } else {
      const result = await postData(action)
      if (result.viewer && action.action === "profile") applyEditedProfile(person, result.viewer)
      else if (result.viewer) setViewer(result.viewer)
      if (action.action === "comment") setComment("")
      if (action.action === "lineup" && location.view === "edit") { setEditingLineup(false); navigate({ view: "profile", handle: person.handle }) }
      setNotice(action.action === "reaction" ? "Reaction saved" : action.action === "reportProfile" ? "Profile reported" : "Saved")
    }
    setPending(null)
    setRevision(value => value + 1)
  }
  async function acceptTerms(event: React.FormEvent) {
    event.preventDefault()
    if (!viewer || !termsVersion || !documentsReady || !agreedTerms || !beginWork()) return
    setAuthError("")
    try {
      const result = await postData({ action: "acceptTerms", termsVersion })
      setNeedsTerms(false)
      setModal(null)
      try { await resumePending(pending, result.viewer || viewer) }
      catch (reason) { setError(reason instanceof Error ? reason.message : "The requested action could not be completed. Please try again.") }
    } catch (reason) {
      setAuthError(await agreementError(reason, "Could not save your agreement. Please try again."))
    } finally { endWork() }
  }
  async function agreementError(reason: unknown, fallback: string) {
    let message = reason instanceof Error ? reason.message : fallback
    if (!termsVersion) return message
    try {
      const current = await getData({ view: "session" })
      if (current.termsVersion && (current.termsVersion !== termsVersion || JSON.stringify(current.termsDocument) !== JSON.stringify(termsDocument) || JSON.stringify(current.privacyDocument) !== JSON.stringify(privacyDocument))) {
        applyTermsBootstrap(current)
        message = "The terms or privacy policy have changed. Please review them and agree to the current version."
      }
    } catch { /* Keep the original error when the session cannot be refreshed. */ }
    return message
  }
  async function perform(action: Pending, success?: string) {
    if (needsTerms && !["signOut", "deleteAccount", "emailCode"].includes(action.action)) {
      setPending(action); setAgreedTerms(false); setAuthError(""); setModal("terms")
      return false
    }
    if (!beginWork()) return false
    setError(""); setNotice(""); setActionError("")
    try {
      const result = await postData(action)
      if (result.viewer !== undefined) setViewer(result.viewer)
      setRevision(value => value + 1)
      if (success) setNotice(success)
      return true
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Something went wrong. Please try again."
      if (action.action === "comment") setActionError(message)
      else setError(message)
      return false
    } finally { endWork() }
  }
  function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    if (!viewer || photoUploading || Array.from(profileBio).length > 150) return
    if (profileUsername.trim().toLowerCase() !== viewer.handle.toLowerCase()) {
      setModal("changeUsername")
      return
    }
    void submitProfile()
  }
  async function submitProfile() {
    if (!viewer || photoUploading || Array.from(profileBio).length > 150) return
    const normalizedBio = profileBio.replace(/\r\n?/g, "\n").trim()
    const previousBio = (viewer.bio || "").replace(/\r\n?/g, "\n").trim()
    const action = { action: "profile", name: profileName.trim(), handle: profileUsername.trim().toLowerCase(), ...(normalizedBio === previousBio ? {} : { bio: normalizedBio }) }
    if (needsTerms) { setPending(action); setAgreedTerms(false); setAuthError(""); setModal("terms"); return }
    if (!beginWork()) return
    setProfileError("")
    try {
      const result = await postData(action)
      if (!result.viewer) throw new Error("Could not save your profile. Please try again.")
      applyEditedProfile(viewer, result.viewer)
      setRevision(value => value + 1)
      setNotice("Profile saved")
    } catch (reason) {
      setProfileError(reason instanceof Error ? reason.message : "Could not save your profile. Please try again.")
    } finally { endWork() }
  }
  function applyEditedProfile(previous: Person, person: Person) {
    if (previous.handle !== person.handle) {
      renamedHandles.current.delete(person.handle)
      for (const [oldHandle, currentHandle] of renamedHandles.current) {
        if (currentHandle === previous.handle) renamedHandles.current.set(oldHandle, person.handle)
      }
      renamedHandles.current.set(previous.handle, person.handle)
    }
    setViewer(person)
    setProfileName(person.name)
    setProfileUsername(person.handle)
    setProfileBio(person.bio || "")
  }
  async function requestAction(action: Pending) {
    if (busy.current) return false
    if (!viewer) { setPending(action); setAuthStep(needsProfile ? "profile" : "email"); setAuthError(""); setModal("auth"); return false }
    if (needsTerms) { setPending(action); setAgreedTerms(false); setAuthError(""); setModal("terms"); return false }
    return perform(action, action.action === "reaction" ? "Reaction saved" : action.action === "reportProfile" ? "Profile reported" : undefined)
  }
  async function sendCode(event: React.FormEvent) {
    event.preventDefault()
    if (!beginWork()) return
    setAuthError("")
    try { await postData({ action: "emailCode", email: email.trim() }); setAuthStep("code") }
    catch (reason) { const message = reason instanceof Error ? reason.message : "Could not send the code."; setAuthError(message); setError(message) }
    finally { endWork() }
  }
  async function verifyCode(event: React.FormEvent) {
    event.preventDefault()
    if (!beginWork()) return
    setAuthError("")
    try {
      const result = await postData({ action: "verifyCode", email: email.trim(), code: code.trim() })
      setViewer(result.viewer ?? null)
      setAccountRestricted(result.accountRestricted === true)
      applyTermsBootstrap(result)
      setCode("")
      if (result.accountRestricted) { setPending(null); setModal(null); return }
      if (result.needsProfile) { setNeedsProfile(true); setAuthStep("profile"); return }
      if (result.viewer && result.needsTerms) { setModal("terms"); return }
      setModal(null)
      if (pending?.action === "recommendIntent") { setRecommendedMedia(pending.media as Media | null); setPending(null); setModal("recommend") }
      else if (pending?.action === "recommendInbox") { setPending(null); navigate({ view: "recommendations" }) }
      else if (pending?.action === "people" && typeof pending.handle === "string" && (pending.kind === "followers" || pending.kind === "following")) {
        navigate({ view: "people", handle: pending.handle, kind: pending.kind }); setPending(null)
      } else if (pending?.action === "profileTab" && (pending.tab === "likes" || pending.tab === "dislikes" || pending.tab === "activity")) {
        setProfileTab(pending.tab); setPending(null)
      } else if (pending?.action === "addIntent" && result.viewer) {
        const profile = await getData({ view: "profile", handle: result.viewer.handle })
        setLineup(profile.lineup || [])
        setPending(null)
        setModal("replace")
      } else if (pending) {
        await postData(pending)
        setPending(null)
        if (pending.action === "comment") setComment("")
        setNotice(pending.action === "reaction" ? "Reaction saved" : pending.action === "reportProfile" ? "Profile reported" : "Saved")
      }
      setRevision(value => value + 1)
    } catch (reason) { const message = reason instanceof Error ? reason.message : "Could not sign in."; setAuthError(message); if (pending?.action === "comment") setActionError(message); else setError(message) }
    finally { endWork() }
  }
  function startAppleSignIn() {
    if (!beginWork()) return
    try {
      sessionStorage.setItem("filmpulse_oauth_provider", "apple")
      if (pending) sessionStorage.setItem("filmpulse_pending_apple", JSON.stringify({ expires: Date.now() + 5 * 60 * 1000, action: pending }))
      else sessionStorage.removeItem("filmpulse_pending_apple")
      window.location.assign(`/api/social/apple?returnTo=${encodeURIComponent(locationPath(location))}`)
    } catch { endWork(); setAuthError("Apple sign-in could not be started. Please use email sign-in.") }
  }
  function startGoogleSignIn() {
    if (!beginWork()) return
    try {
      sessionStorage.setItem("filmpulse_oauth_provider", "google")
      if (pending) sessionStorage.setItem("filmpulse_pending_google", JSON.stringify({ expires: Date.now() + 5 * 60 * 1000, action: pending }))
      else sessionStorage.removeItem("filmpulse_pending_google")
      window.location.assign(`/api/social/google/web?returnTo=${encodeURIComponent(locationPath(location))}`)
    } catch { endWork(); setAuthError("Google sign-in could not be started. Please use email sign-in.") }
  }
  async function sendDeletionCode(event: React.FormEvent) {
    event.preventDefault()
    if (!beginWork()) return
    setError("")
    try { await postData({ action: "emailCode", email: deletionEmail.trim() }); setDeletionCodeSent(true) }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not send the confirmation code.") }
    finally { endWork() }
  }
  async function startGoogleDeletion() {
    if (!beginWork()) return
    setError("")
    try {
      const response = await fetch("/api/social/google/web", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operation: "delete", returnTo: "/" }) })
      const result = await response.json() as { url?: string; error?: string }
      if (!response.ok || !result.url) throw new Error(result.error || "Could not start account confirmation.")
      const url = new URL(result.url)
      if (url.protocol !== "https:" || url.username || url.password) throw new Error("Could not start account confirmation.")
      window.location.assign(url.href)
    } catch (reason) { endWork(); setError(reason instanceof Error ? reason.message : "Could not start account confirmation.") }
  }
  async function completeProfile(event: React.FormEvent) {
    event.preventDefault()
    if ((termsVersion && (!documentsReady || !agreedTerms)) || !beginWork()) return
    setAuthError("")
    try {
      const result = await postData({ action: "profile", name: displayName.trim(), handle: username.trim(), ...(termsVersion ? { termsVersion } : {}) })
      setViewer(result.viewer ?? null)
      setNeedsProfile(false)
      setNeedsTerms(false)
      setModal(null)
      if (pending?.action === "recommendIntent") { setRecommendedMedia(pending.media as Media | null); setPending(null); setModal("recommend") }
      else if (pending?.action === "recommendInbox") { setPending(null); navigate({ view: "recommendations" }) }
      else if (pending?.action === "people" && typeof pending.handle === "string" && (pending.kind === "followers" || pending.kind === "following")) {
        navigate({ view: "people", handle: pending.handle, kind: pending.kind }); setPending(null)
      } else if (pending?.action === "profileTab" && (pending.tab === "likes" || pending.tab === "dislikes" || pending.tab === "activity")) {
        setProfileTab(pending.tab); setPending(null)
      } else if (pending?.action === "addIntent") {
        setLineup([]); setPending(null); setModal("replace")
      } else if (pending) {
        await postData(pending); setPending(null)
        if (pending.action === "comment") setComment("")
        setNotice(pending.action === "reaction" ? "Reaction saved" : pending.action === "reportProfile" ? "Profile reported" : "Saved")
      }
      setRevision(value => value + 1)
    } catch (reason) { const message = await agreementError(reason, "Could not create your profile."); setAuthError(message); if (pending?.action === "comment") setActionError(message); else setError(message) }
    finally { endWork() }
  }
  async function prepareAdd() {
    if (!data.film) return
    if (!viewer) { setPending({ action: "addIntent" }); setAuthStep(needsProfile ? "profile" : "email"); setModal("auth"); return }
    if (needsTerms) { setPending({ action: "addIntent" }); setAgreedTerms(false); setModal("terms"); return }
    if (data.inLineup && !editingLineup) { navigate({ view: "edit", handle: viewer.handle }); return }
    if (editingLineup) { setModal("replace"); return }
    if (!beginWork()) return
    try {
      const profile = await getData({ view: "profile", handle: viewer.handle })
      setLineup(profile.lineup || [])
      setModal("replace")
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load your Lineup.") }
    finally { endWork() }
  }
  async function share(path: string) {
    const url = new URL(path, window.location.origin).toString()
    try {
      if (navigator.share) await navigator.share({ title: "FilmPulse", url })
      else { await navigator.clipboard.writeText(url); setNotice("Link copied") }
    } catch (reason) { if (!(reason instanceof DOMException && reason.name === "AbortError")) setError("Could not share the link.") }
  }
  const chooseProfileTab = (tab: "lineup" | "likes" | "dislikes" | "activity") => {
    if (tab !== "lineup" && !viewer) { setPending({ action: "profileTab", tab }); setAuthStep(needsProfile ? "profile" : "email"); setModal("auth"); return }
    if (tab !== "lineup" && needsTerms) { setPending({ action: "profileTab", tab }); setAgreedTerms(false); setModal("terms"); return }
    setProfileTab(tab)
  }
  const openPeople = (kind: "followers" | "following") => {
    const handle = data.profile?.handle
    if (!handle) return
    if (!viewer) { setPending({ action: "people", handle, kind }); setAuthStep(needsProfile ? "profile" : "email"); setModal("auth"); return }
    if (needsTerms) { setPending({ action: "people", handle, kind }); setAgreedTerms(false); setModal("terms"); return }
    navigate({ view: "people", handle, kind })
  }
  const startRecommendation = (media: Media | null = null) => {
    if (!viewer) { setPending({ action: "recommendIntent", media }); setAuthStep(needsProfile ? "profile" : "email"); setAuthError(""); setModal("auth"); return }
    if (needsTerms) { setPending({ action: "recommendIntent", media }); setAgreedTerms(false); setModal("terms"); return }
    setRecommendedMedia(media); setModal("recommend")
  }
  const openFilm = (film: Film, credit?: string) => navigate({ view: "film", filmId: film.id, credit })
  const openRating = (trigger: HTMLElement | null) => {
    if (working) return
    rateTrigger.current = trigger
    setGiveCredit(false)
    setModal("rate")
  }
  const openPrivateRecommendation = (item: Recommendation) => {
    if (!viewer || recommendationDataOwner !== viewer.handle) return
    if (item.note?.trim()) {
      setRecommendationDetail({ item, recipient: viewer.handle })
      setModal("recommendDetail")
      return
    }
    const id = socialTitleId(item.media.mediaType, item.media.id)
    if (id) openFilm({ ...item.media, id, year: item.media.year ?? null, posterUrl: item.media.posterUrl ?? null })
  }
  const openPerson = (person: Person) => navigate({ view: "profile", handle: person.handle })
  const ownProfile = location.view === "profile" && !!viewer && (location.handle || viewer.handle) === viewer.handle
  const activeTab = ["home", "popular", "search"].includes(location.view) ? location.view : ["profile", "edit", "settings", "editProfile", "privacy", "support", "terms", "people", "recommendations"].includes(location.view) ? "profile" : ""
  const title = accountRestricted && !["settings", "privacy", "support", "terms"].includes(location.view) ? "Account unavailable" : location.view === "home" ? "Home" : location.view === "popular" ? "Popular" : location.view === "search" ? "Search" : location.view === "film" ? data.film?.title || "Film" : location.view === "comments" ? "Comment Board" : location.view === "edit" ? "Edit Lineup" : location.view === "settings" ? "Settings" : location.view === "editProfile" ? "Edit profile" : location.view === "privacy" ? "Privacy" : location.view === "support" ? "Support" : location.view === "terms" ? "Terms of Use" : location.view === "recommendations" ? "Private recommendations" : location.view === "people" ? (location.kind === "following" ? "Following" : "Followers") : data.profile?.name || "Profile"
  const filmRow = (film: Film, rank?: number, credit?: string) => <button className="social-film-row" key={film.id} onClick={() => openFilm(film, credit)}>{rank !== undefined && <span className="social-rank">{rank}</span>}<Poster film={film} /><span className="social-row-label"><strong>{film.title}</strong><small>{splitSocialTitleId(film.id)?.mediaType === "tv" ? ["TV", film.year].filter(Boolean).join(" · ") : film.year}</small>{!!film.recommendedBy?.length && <small>Liked by {film.recommendedBy.map(person => person.name).join(", ")}</small>}</span><ChevronRight size={18} /></button>
  const personRow = (person: Person) => <button className="social-film-row" key={person.handle} onClick={() => openPerson(person)}><Avatar person={person} /><span className="social-row-label"><strong>{person.name}</strong><small>@{person.handle}</small>{person.topFilmTitle && <small>Favorite: {person.topFilmTitle}</small>}</span><ChevronRight size={18} /></button>
  const feed = (items: FeedItem[]) => items.length ? items.map(item => <article className="social-feed-entry" key={item.id}><div className="social-feed-heading"><p><button className="social-inline-link" onClick={() => openPerson(item.person)}>{item.person.name}</button>{" "}{item.kind === "lineup" ? "added" : item.kind === "reaction" ? "gave" : "commented on"}{" "}<button className="social-inline-link" onClick={() => openFilm(item.film, item.kind === "lineup" ? item.person.handle : undefined)}>{item.film.title}</button>{item.kind === "lineup" ? item.rank ? ` to their Lineup at #${item.rank}` : " to their Lineup" : item.kind === "reaction" ? ` ${labels[item.value || 1]?.toLowerCase() || "a reaction"}` : ""}.</p><time>{elapsed(item.createdAt)}</time></div>{item.text && <p className="social-feed-quote">“{item.text}”</p>}<button className="social-feed-poster" aria-label={`Open ${item.film.title}`} onClick={() => openFilm(item.film, item.person.handle)}><Poster film={item.film} /></button></article>) : <div className="social-empty"><p>{viewer ? "Your feed will fill up as people you follow share films." : "Sign in and follow people to see their film activity."}</p><button onClick={() => { setSearchKind("users"); navigate({ view: "search" }) }}>Find people</button></div>

  const agreement = <div className="social-terms-agreement">
    <input id="social-agree-terms" type="checkbox" checked={agreedTerms} disabled={!documentsReady} onChange={event => setAgreedTerms(event.target.checked)} aria-label="I confirm I’m at least 13, agree to the FilmPulse Terms of Use and acknowledge the Privacy Policy" />
    <span>I confirm I’m at least 13, agree to the FilmPulse <button type="button" disabled={!termsDocument} onClick={() => setAuthDocument("terms")}>Terms of Use</button> and acknowledge the <button type="button" disabled={!privacyDocument} onClick={() => setAuthDocument("privacy")}>Privacy Policy</button>.</span>
  </div>
  const displayedModal = modal || retainedModal
  const visibleRecommendationDetail = viewer && recommendationDetail?.recipient === viewer.handle ? recommendationDetail.item : null
  const inboxRecommendations = viewer && recommendationDataOwner === viewer.handle ? data.recommendations || [] : []
  const profileBioLength = Array.from(profileBio).length
  const routeKey = [location.view, location.handle, location.filmId, location.kind].join(":")
  return <div className="social-shell">
    <aside className="social-sidebar"><div className="social-brand"><img className="social-brand-mark" src="/filmpulse-icon.svg" alt="" />FilmPulse</div><nav aria-label="Main navigation">{navItems.map(tab => <button key={tab} onClick={() => { setEditingLineup(false); navigate({ view: tab }) }} aria-current={activeTab === tab ? "page" : undefined}>{tab === "home" ? <Home /> : tab === "popular" ? <img className="social-nav-mark" src="/filmpulse-filmstrip-white.svg" alt="" /> : tab === "search" ? <Search /> : <CircleUserRound />}<span>{tab === "popular" ? "Popular" : tab[0].toUpperCase() + tab.slice(1)}</span></button>)}</nav></aside>
    <main className="social-main">
      {(location.view !== "welcome" || accountRestricted) && <header className="social-header"><div>{["film", "comments", "edit", "settings", "editProfile", "privacy", "support", "terms", "people", "recommendations"].includes(location.view) || (location.view === "profile" && !ownProfile) ? <button className="social-icon-button" aria-label="Go back" onClick={back}><ArrowLeft /></button> : null}</div><h1>{title}</h1><div>{accountRestricted ? null : ownProfile || (location.view === "profile" && !viewer && !location.handle) ? <button className="social-icon-button" aria-label="Settings" onClick={() => navigate({ view: "settings" })}><Settings /></button> : location.view === "film" ? <button className="social-icon-button" aria-label="Film options" onClick={() => setModal("filmOptions")}><MoreHorizontal /></button> : location.view === "profile" && data.profile ? <button className="social-icon-button" aria-label="Profile options" onClick={() => setModal("personOptions")}><MoreHorizontal /></button> : null}</div></header>}
      <div className="social-route" key={routeKey}>
      {location.view === "welcome" && !accountRestricted ? <div className="social-welcome">{error && <div className="social-alert" role="alert">{error}</div>}{notice && <div className="social-notice" role="status">{notice}</div>}<div className="social-welcome-brand"><img src="/filmpulse-icon.svg" alt="" /><strong>FilmPulse</strong></div><h1>Find films through friends.</h1><p>Follow people whose taste you trust, react to films, and share your ten favorites.</p><div className="social-welcome-actions"><button className="social-button primary" onClick={() => { setPending(null); setAgreedTerms(false); if (viewer && needsTerms) setModal("terms"); else { setAuthStep(needsProfile ? "profile" : "email"); setModal("auth") } }}>Sign in</button><button className="social-button outline" onClick={() => navigate({ view: "popular" })}>Explore films</button></div><div className="social-welcome-links">{termsVersion && <button onClick={() => navigate({ view: "terms" })}>Terms</button>}<button onClick={() => navigate({ view: "privacy" })}>Privacy</button><button onClick={() => navigate({ view: "support" })}>Support</button></div><small className="social-welcome-attribution">Film data provided by TMDB.</small></div> : <>

      <div className="social-content">
        {accountRestricted && !["settings", "privacy", "support", "terms"].includes(location.view) ? <div className="social-empty"><h2>Account unavailable</h2><p>Your FilmPulse profile is currently unavailable. You can sign out or open Settings to delete your account.</p><button className="social-button outline" onClick={() => navigate({ view: "settings" })}>Account settings</button><button className="social-button outline" disabled={working} onClick={() => void perform({ action: "signOut" }).then(ok => { if (ok) { setAccountRestricted(false); setNeedsProfile(false); navigate({ view: "welcome" }) } })}>{working ? <Heartbeat compact label="Signing out" /> : "Sign out"}</button>{error && <p role="alert">{error}</p>}</div> : <>
        {working && !modal && <div className="social-working"><Heartbeat compact label="Saving" /></div>}
        {error && modal !== "delete" && <div className="social-alert" role="alert">{error}<button onClick={() => setRevision(value => value + 1)}>Try again</button></div>}
        {notice && <div className="social-notice" role="status">{notice}</div>}
        {actionError && <div className="social-alert" role="alert">{actionError}</div>}
        {loading && location.view !== "search" && <Heartbeat label="Loading FilmPulse" />}
        {!loading && !error && location.view === "home" && <>{feed(data.feed || [])}{data.nextCursor && <div className="social-load-older">{olderError && <p role="alert">{olderError}</p>}<button className="social-button outline" disabled={loadingOlder} onClick={() => void loadOlderActivity()}>{loadingOlder ? <Heartbeat compact label="Loading older activity" /> : olderError ? "Try again" : "Load older activity"}</button></div>}</>}
        {!loading && !error && location.view === "popular" && <><div className="social-segment" aria-label="Popular films">{([["top", "Top 25"], ["theaters", "Theaters"], ["friends", "Friends’ Picks"]] as const).map(([key, name]) => <button key={key} onClick={() => setPopularKind(key)} aria-pressed={popularKind === key}>{name}</button>)}</div>{(data.films || []).length ? (data.films || []).map((film, index) => filmRow(film, popularKind === "top" ? index + 1 : undefined)) : <div className="social-empty">{popularKind === "friends" ? viewer ? "Films your friends love will appear here." : <><p>Sign in to see films your friends love.</p><button onClick={() => { setPending(null); setAuthStep(needsProfile ? "profile" : "email"); setModal("auth") }}>Sign in</button></> : "No films to show right now."}</div>}<p className="social-attribution">Film data provided by TMDB.</p></>}
        {!error && location.view === "search" && <><div className="social-segment" aria-label="Search category"><button aria-pressed={searchKind === "films"} onClick={() => { if (searchKind !== "films") { setLoading(true); setSearchKind("films") } }}>Films</button><button aria-pressed={searchKind === "users"} onClick={() => { if (searchKind !== "users") { setLoading(true); setSearchKind("users") } }}>Users</button></div><label className="social-search"><Search size={20} /><input value={query} onChange={event => { setLoading(true); setQuery(event.target.value) }} placeholder={searchKind === "films" ? "Search" : "Search users"} aria-label={searchKind === "films" ? "Search" : "Search users"} type="search" /></label>{loading && <Heartbeat label="Searching" />}{!loading && (query.trim() ? searchKind === "films" ? (data.films || []).map(film => filmRow(film)) : (data.people || []).map(personRow) : <p className="social-empty">{searchKind === "films" ? "Search by title." : "Search by name"}</p>)}{!loading && query.trim() && !(searchKind === "films" ? data.films?.length : data.people?.length) && <p className="social-empty">No results found.</p>}</>}
        {!loading && !error && location.view === "profile" && !viewer && !location.handle && <div className="social-empty"><p>Sign in to build your Lineup and share your favorite films.</p><button onClick={() => { setPending(null); setAuthStep(needsProfile ? "profile" : "email"); setModal("auth") }}>Sign in</button></div>}
        {!loading && !error && location.view === "profile" && data.profile && <><div className="social-profile"><Avatar person={data.profile} /><div className="social-profile-details"><strong>{data.profile.name}</strong><span>@{data.profile.handle}</span><div className="social-counts"><button onClick={() => openPeople("followers")}><Users size={15} /> {data.profile.followers ?? 0} {(data.profile.followers ?? 0) === 1 ? "follower" : "followers"}</button><button onClick={() => openPeople("following")}>{data.profile.following ?? 0} following</button></div></div><div className="social-profile-actions">{ownProfile ? <button className="social-button outline social-edit-lineup" onClick={() => navigate({ view: "edit", handle: data.profile?.handle })}>Edit Lineup</button> : <button className="social-button outline social-follow" disabled={working} onClick={() => requestAction({ action: "follow", handle: data.profile!.handle, value: !data.following })}>{working ? <Heartbeat compact label="Updating follow" /> : data.following ? "Following" : "Follow"}</button>}<button className="social-icon-button dark-icon" aria-label="Share Lineup" onClick={() => void share(`/social/lineup/${encodeURIComponent(data.profile!.handle)}`)}><Share2 size={19} /></button></div></div>{data.profile.bio?.trim() && <ProfileBio text={data.profile.bio} />}{ownProfile && <button className="social-setting social-recommend-inbox" onClick={() => navigate({ view: "recommendations" })}><span className="social-recommend-label">Private recommendations {(data.unreadRecommendationCount ?? 0) > 0 && <span className="social-unread-count" aria-label={`${data.unreadRecommendationCount} unread recommendations`}>{data.unreadRecommendationCount}</span>}</span><ChevronRight size={18} /></button>}{!ownProfile && !!data.shared?.length && <div className="social-shared">You both chose {data.shared.map(film => film.title).join(", ")}.</div>}<div className="social-segment" aria-label="Profile sections"><button aria-pressed={profileTab === "lineup"} onClick={() => chooseProfileTab("lineup")}>Lineup</button><button aria-label="Thumbs up films" aria-pressed={profileTab === "likes"} onClick={() => chooseProfileTab("likes")}><ThumbsUp size={19} /></button><button aria-label="Thumbs down films" aria-pressed={profileTab === "dislikes"} onClick={() => chooseProfileTab("dislikes")}><ThumbsDown size={19} /></button><button aria-pressed={profileTab === "activity"} onClick={() => chooseProfileTab("activity")}>Activity</button></div><div className="social-section-title"><strong>{profileTab === "lineup" ? "Top 10 favorites" : profileTab === "likes" ? "Thumbs up" : profileTab === "dislikes" ? "Thumbs down" : "Activity"}</strong>{profileTab === "lineup" && <span>{(data.lineup || []).length} of 10</span>}</div>{profileTab === "lineup" ? (data.lineup || []).map((film, index) => filmRow(film, index + 1, data.profile?.handle)) : profileTab === "activity" ? feed(data.feed || []) : (profileTab === "likes" ? data.likes || [] : data.dislikes || []).length ? (profileTab === "likes" ? data.likes || [] : data.dislikes || []).map(film => filmRow(film)) : <p className="social-empty">No films here yet.</p>}</>}
        {!loading && !error && location.view === "people" && <><div className="social-segment" aria-label="People lists"><button aria-pressed={location.kind === "followers"} onClick={() => navigate({ ...location, kind: "followers" })}>Followers</button><button aria-pressed={location.kind === "following"} onClick={() => navigate({ ...location, kind: "following" })}>Following</button></div>{(data.people || []).length ? (data.people || []).map(personRow) : <p className="social-empty">No people here yet.</p>}</>}
        {!loading && !error && location.view === "film" && data.film && <><div className="social-film-poster"><DetailPoster key={`${data.film.id}:${data.film.posterUrl}:${data.film.title}`} film={data.film} onRate={openRating} /><p>{[data.film.year, data.film.director, data.film.runtime && `${data.film.runtime} min`].filter(Boolean).join(" · ")}</p>{data.recommendation && <button className="social-recommender" onClick={() => openPerson(data.recommendation!.person)}>{data.recommendation.person.name}’s #{data.recommendation.rank} favorite</button>}</div><div className="social-film-actions"><button className="social-pill add" disabled={working} onClick={() => void prepareAdd()}>{working ? <Heartbeat compact label="Loading Lineup" /> : data.inLineup ? "Added" : "Add"}</button><button className="social-pill recommend" onClick={() => { const title = splitSocialTitleId(data.film!.id); if (title) startRecommendation({ id: title.tmdbId, mediaType: title.mediaType, title: data.film!.title, year: data.film!.year, posterUrl: data.film!.posterUrl }) }}>Recommend privately</button><button className="social-pill rate" aria-label="Your reaction" disabled={working} onClick={event => openRating(event.currentTarget)}>{Math.abs(data.ownReaction ?? 0) === 2 && <DoubleThumbs down={data.ownReaction === -2} />}{data.ownReaction ? labels[data.ownReaction] : "Rate"}</button>{safeWebUrl(data.film.trailerUrl) && <a className="social-pill trailer" href={safeWebUrl(data.film.trailerUrl)} target="_blank" rel="noreferrer">Trailer</a>}{safeWebUrl(data.film.watchUrl) && <a className="social-pill watch" href={safeWebUrl(data.film.watchUrl)} target="_blank" rel="noreferrer">Watch</a>}</div>{!!data.reactions?.length && <div className="social-friend-reactions"><strong>Reactions</strong>{data.reactions.map((reaction, index) => <button key={`${reaction.person.handle}-${index}`} onClick={() => openPerson(reaction.person)}>{reaction.person.name} · {labels[reaction.value]}</button>)}</div>}<details className="social-disclosure"><summary>Plot <ChevronDown size={18} /></summary><p>{data.film.overview || "No plot available yet."}</p></details><button className="social-disclosure social-comment-link" onClick={() => navigate({ ...location, view: "comments" })}>Comment Board <span>{data.comments?.length ? `(${data.comments.length})` : ""}</span><ChevronRight size={18} /></button><p className="social-attribution">Film data provided by TMDB.</p></>}
        {!loading && !error && location.view === "comments" && data.film && <><div className="social-section-title"><strong>{data.film.title}</strong><span>{data.comments?.length || 0} comments</span></div>{(data.comments || []).map(item => <article className="social-comment" key={item.id}><button aria-label={`Open ${item.person.name} profile`} onClick={() => openPerson(item.person)}><Avatar person={item.person} /></button><div><strong>{item.person.name}</strong><small>{elapsed(item.createdAt)}</small><p>{item.text}</p></div><button aria-label={`Report comment by ${item.person.name}`} className="social-icon-button dark-icon" disabled={working} onClick={() => requestAction({ action: "report", commentId: item.id })}><MoreHorizontal size={19} /></button></article>)}<form className="social-compose" onSubmit={event => { event.preventDefault(); const text = comment.trim(); if (!text) return; void requestAction({ action: "comment", filmId: data.film!.id, text }).then(saved => { if (saved) setComment(current => current.trim() === text ? "" : current) }) }}><label htmlFor="social-comment">Add a comment</label><textarea id="social-comment" value={comment} onChange={event => setComment(event.target.value)} maxLength={1000} placeholder="What did you think?" required /><button className="social-button primary" disabled={working}>{working ? <Heartbeat compact label="Posting comment" /> : "Post comment"}</button></form></>}
        {!loading && !error && location.view === "edit" && <><p className="social-note">Choose and rank up to ten favorite films.</p>{lineup.map((film, index) => <div className="social-edit-row" key={film.id}><span>{index + 1}</span><Poster film={film} /><strong>{film.title}</strong><button aria-label={`Move ${film.title} up`} disabled={index === 0} onClick={() => setLineup(items => { const next = [...items]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next })}><ChevronUp /></button><button aria-label={`Move ${film.title} down`} disabled={index === lineup.length - 1} onClick={() => setLineup(items => { const next = [...items]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return next })}><ChevronDown /></button><button aria-label={`Remove ${film.title}`} onClick={() => setLineup(items => items.filter(item => item.id !== film.id))}><X /></button></div>)}<div className="social-edit-actions"><button className="social-button outline" onClick={() => { setEditingLineup(true); setSearchKind("films"); navigate({ view: "search" }) }}>Find a film</button><button className="social-button primary" disabled={working} onClick={() => void perform({ action: "lineup", filmIds: lineup.map(film => film.id) }, "Lineup saved").then(ok => { if (ok) { setEditingLineup(false); navigate({ view: "profile", handle: viewer?.handle }) } })}>{working ? <Heartbeat compact label="Saving Lineup" /> : "Save Lineup"}</button></div></>}
        {!loading && !error && location.view === "recommendations" && <>{viewer ? <><div className="social-section-title"><strong>Only you can see these recommendations.</strong><button className="social-button primary" onClick={() => startRecommendation()}>Recommend a title</button></div>{inboxRecommendations.length ? inboxRecommendations.map(item => <article className="social-recommendation" key={item.id}><div><strong>{item.sender.name}</strong> recommended <strong>{item.media.title}</strong><small>{elapsed(item.createdAt)} · {item.media.mediaType === "tv" ? "TV" : "Film"}</small></div><button className="social-button outline" onClick={() => openPrivateRecommendation(item)}>{item.media.mediaType === "tv" ? "View TV show" : "View film"}</button></article>) : <p className="social-empty">Recommendations sent privately to you will appear here.</p>}</> : <div className="social-empty"><p>Sign in to view your private recommendations.</p><button onClick={() => { setPending({ action: "recommendInbox" }); setAuthStep(needsProfile ? "profile" : "email"); setModal("auth") }}>Sign in</button></div>}</>}
        {location.view === "editProfile" && (viewer ? <form className="social-profile-editor" onSubmit={saveProfile}>
          {needsTerms && <button type="button" className="social-button outline" onClick={() => { setAgreedTerms(false); setModal("terms") }}>Review terms to change your photo</button>}<div className="social-profile-editor-photo"><EditableAvatar person={viewer} disabled={working || needsTerms} onBusyChange={setPhotoUploading} onUpdated={person => { setViewer(current => current?.handle === person.handle ? person : current); setRevision(value => value + 1) }} /><span>Change profile photo</span></div>
          <label htmlFor="social-profile-name">Name</label>
          <input id="social-profile-name" autoComplete="name" value={profileName} onChange={event => { setProfileName(event.target.value); setNotice("") }} maxLength={80} required />
          <label htmlFor="social-profile-username">Username</label>
          <input id="social-profile-username" autoComplete="username" value={profileUsername} onChange={event => { setProfileUsername(event.target.value); setNotice("") }} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required />
          {profileUsername.trim().toLowerCase() !== viewer.handle && <p>Changing your username changes your Lineup link. Previously shared links will no longer point to your profile.</p>}
          {typeof viewer.bio === "string" && <><label htmlFor="social-profile-bio">Bio <span>(optional)</span></label>
          <textarea id="social-profile-bio" value={profileBio} onChange={event => { setProfileBio(event.target.value.replace(/\r\n?/g, "\n")); setNotice("") }} rows={3} aria-describedby="social-profile-bio-count" aria-invalid={profileBioLength > 150} />
          <p id="social-profile-bio-count" className="social-profile-bio-count" aria-live="polite">{profileBioLength} / 150{profileBioLength > 150 ? " characters. Shorten your bio to save." : " characters"}</p></>}
          {profileError && <p role="alert" className="social-profile-edit-error">{profileError}</p>}
          <button className="social-button primary" disabled={working || photoUploading || !profileName.trim() || !profileUsername.trim() || profileBioLength > 150}>{working ? <Heartbeat compact label="Saving profile" /> : "Save profile"}</button>
        </form> : <p className="social-empty">Sign in to edit your profile.</p>)}
        {(location.view === "privacy" || location.view === "support" || (location.view === "terms" && !!termsVersion)) && <>{location.view === "terms" && localDemo && <p className="social-note">Draft terms preview</p>}<FilmPulseInformation kind={location.view} document={location.view === "terms" ? termsDocument : location.view === "privacy" ? privacyDocument : null} supportEmail={supportEmail} onNavigate={kind => navigate({ view: kind })} /></>}
        {location.view === "settings" && <><div className="social-section-title"><strong>Appearance</strong></div><fieldset className="social-appearance"><legend className="social-sr-only">Appearance</legend><button type="button" aria-pressed={appearanceReady ? theme !== "dark" : undefined} onClick={() => setTheme("light")}>Light</button><button type="button" aria-pressed={appearanceReady ? theme === "dark" : undefined} onClick={() => setTheme("dark")}>Dark</button></fieldset>{(viewer || accountRestricted) && <><div className="social-section-title"><strong>Account</strong></div>{viewer && !accountRestricted && <button className="social-setting" onClick={() => navigate({ view: "editProfile" })}>Edit profile <ChevronRight size={18} /></button>}<button className="social-setting" disabled={working} onClick={() => void perform({ action: "signOut" }).then(ok => { if (ok) { setViewer(null); setAccountRestricted(false); setNeedsProfile(false); setNeedsTerms(false); setPending(null); navigate({ view: "welcome" }) } })}>Sign out <ChevronRight size={18} /></button><button className="social-setting" onClick={() => { setError(""); setModal("delete") }}>Delete account <ChevronRight size={18} /></button></>}{termsVersion && <button className="social-setting" onClick={() => navigate({ view: "terms" })}>Terms of Use <ChevronRight size={18} /></button>}<button className="social-setting" onClick={() => navigate({ view: "privacy" })}>Privacy <ChevronRight size={18} /></button><button className="social-setting" onClick={() => navigate({ view: "support" })}>Contact support <ChevronRight size={18} /></button><p className="social-attribution">Film data provided by TMDB.</p></>}
        </>}
      </div></>}
      </div>
    </main>
    {location.view !== "welcome" && <nav className="social-bottom-nav" aria-label="Main navigation">{navItems.map(tab => <button key={tab} onClick={() => { setEditingLineup(false); navigate({ view: tab }) }} aria-current={activeTab === tab ? "page" : undefined}>{tab === "home" ? <Home /> : tab === "popular" ? <img className="social-nav-mark" src="/filmpulse-filmstrip-white.svg" alt="" /> : tab === "search" ? <Search /> : <CircleUserRound />}<span>{tab === "popular" ? "Popular" : tab[0].toUpperCase() + tab.slice(1)}</span></button>)}</nav>}
    {displayedModal && <div className="social-modal-backdrop" data-state={modal ? "open" : "closing"} aria-hidden={modal ? undefined : true} inert={!modal} onMouseDown={event => { if (event.target === event.currentTarget) { setModal(null); if (displayedModal === "delete") setError("") } }}><section className="social-modal" role="dialog" aria-modal="true" aria-labelledby="social-modal-title"><div className="social-modal-header"><h2 id="social-modal-title">{authDocument ? authDocument === "privacy" ? "Privacy" : authDocument === "terms" ? "Terms of Use" : "Support" : displayedModal === "terms" ? "Review terms" : displayedModal === "auth" ? "Sign in to FilmPulse" : displayedModal === "rate" ? "Your reaction" : displayedModal === "replace" ? "Add to Lineup" : displayedModal === "delete" ? "Delete account" : displayedModal === "recommend" ? "Recommend privately" : displayedModal === "recommendDetail" ? "Recommendation" : displayedModal === "changeUsername" ? "Change username?" : "Options"}</h2><button className="social-icon-button dark-icon" aria-label={authDocument ? "Back to sign in" : "Close"} onClick={() => { if (authDocument) setAuthDocument(null); else { setModal(null); if (displayedModal === "delete") setError("") } }}>{authDocument ? <ArrowLeft /> : <X />}</button></div>
      {authDocument && (displayedModal === "auth" || displayedModal === "terms") && <>{authDocument === "terms" && localDemo && <p className="social-note">Draft terms preview</p>}<FilmPulseInformation kind={authDocument} document={authDocument === "terms" ? termsDocument : authDocument === "privacy" ? privacyDocument : null} supportEmail={supportEmail} onNavigate={setAuthDocument} /></>}
      {displayedModal === "terms" && !authDocument && <form className="social-auth-form" onSubmit={acceptTerms}>{localDemo && <p>Draft terms preview</p>}<p>Please review and accept the current FilmPulse terms to continue.</p>{!documentsReady && <p role="alert">The current terms and privacy policy could not be loaded. Please try again later.</p>}{agreement}<button className="social-button primary" disabled={working || !documentsReady || !agreedTerms}>{working ? <Heartbeat compact label="Saving agreement" /> : "Agree and continue"}</button><button type="button" className="social-text-button" disabled={working} onClick={() => setModal(null)}>Not now</button>{authError && <p role="alert" className="social-auth-error">{authError}</p>}</form>}
      {displayedModal === "auth" && !authDocument && <>{localDemo && <p className="social-demo-hint">Local demo: use julian@example.test or maya@example.test with code <strong>112233</strong>. No email will be sent.</p>}{authStep === "email" ? <form onSubmit={sendCode} className="social-auth-form" key={authStep}><p>Sign in to follow people and share your film picks.</p>{appleAvailable && <button type="button" className="social-button apple" disabled={working} onClick={startAppleSignIn}><FontAwesomeIcon icon={faApple} aria-hidden="true" /> Continue with Apple</button>}{googleAvailable && !localDemo && <button type="button" className="social-button google" disabled={working} onClick={startGoogleSignIn}><FontAwesomeIcon icon={faGoogle} aria-hidden="true" /> Continue with Google</button>}<label htmlFor="social-email">Email</label><input id="social-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required /><button className="social-button primary" disabled={working}>{working ? <Heartbeat compact label="Sending sign-in code" /> : "Continue with email"}</button></form> : authStep === "code" ? <form onSubmit={verifyCode} className="social-auth-form" key={authStep}><p>{localDemo ? "Enter the demo code shown above. No email was sent." : <>Enter the code sent to {email}.</>}</p><label htmlFor="social-code">Sign-in code</label><input id="social-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value)} required /><button className="social-button primary" disabled={working}>{working ? <Heartbeat compact label="Signing in" /> : "Verify code"}</button><button type="button" className="social-text-button" onClick={() => setAuthStep("email")}>Change email</button></form> : <form onSubmit={completeProfile} className="social-auth-form" key={authStep}><p>Choose how you’ll appear on FilmPulse.</p><label htmlFor="social-name">Name</label><input id="social-name" autoComplete="name" value={displayName} onChange={event => setDisplayName(event.target.value)} maxLength={80} required /><label htmlFor="social-username">Username</label><input id="social-username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" required />{termsVersion && <><p>You must be at least 13 to create an account.</p>{localDemo && <p>Draft terms preview</p>}{!documentsReady && <p role="alert">The current terms and privacy policy could not be loaded. Please try again later.</p>}{agreement}</>}<button className="social-button primary" disabled={working || (!!termsVersion && (!documentsReady || !agreedTerms))}>{working ? <Heartbeat compact label="Creating profile" /> : "Create profile"}</button></form>}{authError && <p role="alert" className="social-auth-error">{authError}</p>}</>}
      {displayedModal === "changeUsername" && viewer && <div className="social-modal-body"><p>Your old username @{viewer.handle} will be reserved for you for seven days. After that, someone else can take it.</p><button className="social-button primary" disabled={working} onClick={() => { setModal(null); void submitProfile() }}>Change username</button><button className="social-button outline" onClick={() => setModal(null)}>Cancel</button></div>}
      {displayedModal === "recommend" && <RecommendationComposer initialMedia={recommendedMedia} onSent={() => { setModal(null); setNotice("Private recommendation sent") }} />}
      {displayedModal === "recommendDetail" && visibleRecommendationDetail?.note?.trim() && <div className="social-modal-body">
        <strong>{visibleRecommendationDetail.media.title}</strong>
        <div>
          <p>Recommended by {visibleRecommendationDetail.sender.name}</p>
          <p className="social-recommend-note">“{visibleRecommendationDetail.note}”</p>
        </div>
        <button className="social-button primary" onClick={() => {
          const media = visibleRecommendationDetail.media
          const id = socialTitleId(media.mediaType, media.id)
          if (!id) return
          setModal(null)
          setRecommendationDetail(null)
          openFilm({ ...media, id, year: media.year ?? null, posterUrl: media.posterUrl ?? null })
        }}>{visibleRecommendationDetail.media.mediaType === "tv" ? "View TV show" : "View film"}</button>
      </div>}
      {displayedModal === "rate" && data.film && <div className="social-rating-options">{[2, 1, -1, -2].map(value => <button key={value} ref={value === 2 ? rateChoice : undefined} className={Math.abs(value) === 2 ? "social-double-reaction" : undefined} aria-label={labels[value]} aria-pressed={data.ownReaction === value} disabled={working} onClick={() => { setModal(null); requestAction({ action: "reaction", filmId: data.film!.id, value, ...(data.recommendation && giveCredit ? { credit: data.recommendation.person.handle } : {}) }) }}>{Math.abs(value) === 2 ? <DoubleThumbs down={value < 0} /> : value > 0 ? <ThumbsUp /> : <ThumbsDown />}<span>{labels[value]}</span>{data.ownReaction === value && <Check size={16} />}</button>)}{data.recommendation && <label className="social-credit"><input type="checkbox" checked={giveCredit} onChange={event => setGiveCredit(event.target.checked)} /> Credit {data.recommendation.person.name} for this pick</label>}</div>}
      {displayedModal === "replace" && data.film && <div className="social-modal-body"><p>Choose where to add this film to your Lineup.</p>{lineup.some(film => film.id === data.film!.id) && <p>This film is already in your Lineup.</p>}{!lineup.some(film => film.id === data.film!.id) && lineup.length < 10 && <button className="social-button primary" onClick={() => { setModal(null); if (editingLineup) { setLineup(items => [...items, data.film!]); navigate({ view: "edit", handle: viewer?.handle }) } else requestAction({ action: "lineup", filmIds: [...lineup.map(film => film.id), data.film!.id] }) }}>Add to Lineup</button>}{!lineup.some(film => film.id === data.film!.id) && lineup.length >= 10 && lineup.map((film, index) => <button className="social-setting" key={film.id} onClick={() => { const ids = lineup.map(item => item.id); ids[index] = data.film!.id; setModal(null); if (editingLineup) { setLineup(items => items.map((item, itemIndex) => itemIndex === index ? data.film! : item)); navigate({ view: "edit", handle: viewer?.handle }) } else requestAction({ action: "lineup", filmIds: ids }) }}>Replace {film.title}<ChevronRight size={18} /></button>)}</div>}
      {displayedModal === "filmOptions" && data.film && <div className="social-modal-body"><button className="social-setting" onClick={() => { setModal(null); void share(`/social/film/${data.film!.id}${viewer ? `?credit=${encodeURIComponent(viewer.handle)}` : ""}`) }}>Share film <Share2 size={18} /></button></div>}
      {displayedModal === "personOptions" && data.profile && <div className="social-modal-body"><button className="social-setting" onClick={() => { setModal(null); void share(`/social/lineup/${encodeURIComponent(data.profile!.handle)}`) }}>Share Lineup <Share2 size={18} /></button>{!ownProfile && <><button className="social-setting" onClick={() => { setModal(null); requestAction({ action: "reportProfile", handle: data.profile!.handle }) }}>Report profile <ChevronRight size={18} /></button><button className="social-setting" onClick={() => { setModal(null); requestAction({ action: "block", handle: data.profile!.handle }) }}>Block user <ChevronRight size={18} /></button></>}</div>}
      {displayedModal === "delete" && <div className="social-modal-body"><p>Delete your FilmPulse account and its associated data?</p>{deletionMethodLoading && <Heartbeat compact label="Checking account" />}{deletionMethod === "apple" && <p>Use Delete account in the FilmPulse iPhone app to confirm your Apple account.</p>}{error && <p className="social-auth-error" role="alert">{error}</p>}{deletionMethod === "google" && <button className="social-button danger" disabled={working} onClick={() => void startGoogleDeletion()}>{working ? <Heartbeat compact label="Confirming account" /> : "Continue with Google to delete"}</button>}{deletionMethod === "email" && <form className="social-delete-email" onSubmit={event => { event.preventDefault(); if (!deletionCodeSent) { void sendDeletionCode(event); return } void perform({ action: "deleteAccount", email: deletionEmail.trim(), code: deletionCode.trim() }).then(ok => { if (ok) { setViewer(null); setAccountRestricted(false); setNeedsProfile(false); setNeedsTerms(false); setPending(null); setModal(null); navigate({ view: "welcome" }) } }) }}><label htmlFor="delete-email">Account email</label><input id="delete-email" type="email" autoComplete="email" value={deletionEmail} onChange={event => setDeletionEmail(event.target.value)} disabled={deletionCodeSent || working} required />{deletionCodeSent && <><p>{localDemo ? "Enter the demo code 112233. No email was sent." : "Enter the fresh code sent to your account email."}</p><label htmlFor="delete-code">Confirmation code</label><input id="delete-code" inputMode="numeric" autoComplete="one-time-code" value={deletionCode} onChange={event => setDeletionCode(event.target.value)} disabled={working} required /><button type="button" className="social-text-button" disabled={working} onClick={() => { setDeletionCodeSent(false); setDeletionCode(""); setError("") }}>Change email</button></>}<button className={`social-button ${deletionCodeSent ? "danger" : "primary"}`} disabled={working}>{working ? <Heartbeat compact label={deletionCodeSent ? "Deleting account" : "Sending confirmation code"} /> : deletionCodeSent ? "Delete account" : "Send confirmation code"}</button></form>}<button className="social-button outline" onClick={() => { setModal(null); setError("") }}>Cancel</button></div>}
    </section></div>}
  </div>
}
