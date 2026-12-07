import { SocialError, type Film, type RecommendationMedia } from "./types"
import { socialTitleId, splitSocialTitleId, type TitleMediaType } from "./title-id"

type CatalogObject = Record<string, unknown>
const cache = new Map<string, { data: CatalogObject; expires: number }>()
const pending = new Map<string, Promise<CatalogObject>>()
const maxCachedRequests = 180
const maxConcurrentRequests = 24
const ttl = 10 * 60_000
let cleanup: ReturnType<typeof setInterval> | undefined

function object(value: unknown): CatalogObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as CatalogObject : {}
}

function objects(value: unknown): CatalogObject[] {
  return Array.isArray(value) ? value.map(object) : []
}

function posterUrl(value: unknown) {
  if (typeof value === "string" && /^\/[a-zA-Z0-9_.-]+\.(jpg|png|webp)$/.test(value)) return "https://image.tmdb.org/t/p/w500" + value
  return null
}

function watchUrl(value: unknown): string | undefined {
  const link = object(object(object(value).results).US).link
  if (typeof link !== "string") return undefined
  try {
    const url = new URL(link)
    if (url.protocol === "https:" && ["www.themoviedb.org", "themoviedb.org"].includes(url.hostname) && !url.username && !url.password) return url.href
  } catch {
    return undefined
  }
}

export function parseCatalogFilm(value: unknown, mediaType: TitleMediaType = "movie"): Film | null {
  const movie = object(value)
  const id = typeof movie.id === "number" ? socialTitleId(mediaType, movie.id) : null
  const name = mediaType === "movie" ? movie.title : movie.name
  const date = mediaType === "movie" ? movie.release_date : movie.first_air_date
  const title = typeof name === "string" ? name.trim().slice(0, 200) : ""
  if (id === null || !title || movie.adult === true) return null

  const director = objects(object(movie.credits).crew).find(credit => credit.job === "Director" && typeof credit.name === "string")
  const trailers = objects(object(movie.videos).results).filter(video =>
    video.site === "YouTube" && video.type === "Trailer" && typeof video.key === "string" && /^[\w-]{11}$/.test(video.key))
  const trailer = trailers.find(video => video.official === true) ?? trailers[0]

  return {
    id,
    title,
    ...(mediaType === "tv" ? { mediaType } : {}),
    year: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Number(date.slice(0, 4)) : null,
    posterUrl: posterUrl(movie.poster_path),
    overview: typeof movie.overview === "string" ? movie.overview.slice(0, 2000) : undefined,
    director: mediaType === "movie" && typeof director?.name === "string" ? director.name.slice(0, 120) : undefined,
    runtime: mediaType === "movie" && typeof movie.runtime === "number" && movie.runtime > 0 && Number.isSafeInteger(movie.runtime) ? movie.runtime : undefined,
    trailerUrl: trailer ? "https://www.youtube.com/watch?v=" + trailer.key : undefined,
    watchUrl: watchUrl(movie["watch/providers"]),
  }
}

async function tmdb(path: string, query: Record<string, string> = {}) {
  const key = process.env.TMDB_API_KEY ?? process.env.NEXT_PUBLIC_TMDB_API_KEY
  if (!key) throw new SocialError("Movie catalog is unavailable.", 503)

  const cacheKey = path + "?" + new URLSearchParams(query)
  const cached = cache.get(cacheKey)
  if (cached && cached.expires > Date.now()) return cached.data
  cache.delete(cacheKey)
  const inProgress = pending.get(cacheKey)
  if (inProgress) return inProgress
  if (pending.size >= maxConcurrentRequests) throw new SocialError("Movie catalog is busy. Please try again.", 503)

  const url = new URL("https://api.themoviedb.org/3/" + path)
  url.search = new URLSearchParams({ api_key: key, language: "en-US", ...query }).toString()

  const request = (async () => {
    try {
      const response = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) })
      if (response.status === 404) throw new SocialError("Film not found.", 404)
      if (!response.ok) throw new SocialError("Movie catalog is unavailable.", 503)
      const data = object(await response.json())
      if (cache.size >= maxCachedRequests) cache.delete(cache.keys().next().value!)
      cache.set(cacheKey, { data, expires: Date.now() + ttl })
      if (!cleanup) {
        cleanup = setInterval(() => {
          const currentTime = Date.now()
          for (const [entryKey, entry] of cache) {
            if (entry.expires <= currentTime) cache.delete(entryKey)
          }
          if (!cache.size) {
            clearInterval(cleanup)
            cleanup = undefined
          }
        }, ttl)
        cleanup.unref()
      }
      return data
    } catch (error) {
      if (error instanceof SocialError) throw error
      throw new SocialError("Movie catalog is unavailable.", 503)
    } finally {
      pending.delete(cacheKey)
    }
  })()
  pending.set(cacheKey, request)
  return request
}

export async function getCatalogFilm(id: number) {
  const title = splitSocialTitleId(id)
  if (!title) throw new SocialError("Film not found.", 404)
  const film = parseCatalogFilm(await tmdb(title.mediaType + "/" + title.tmdbId, { append_to_response: "credits,videos,watch/providers" }), title.mediaType)
  if (!film || film.id !== id) throw new SocialError("Film not found.", 404)
  return film
}

export async function listCatalogFilms(kind: "search" | "theaters" | "top", query = "") {
  const title = query.trim().replace(/\s+/g, " ").slice(0, 100)
  if (kind === "search" && title.length < 2) return []
  const path = kind === "search" ? "search/multi" : kind === "theaters" ? "movie/now_playing" : "movie/popular"
  const options: Record<string, string> = kind === "search" ? { query: title, include_adult: "false" } : { region: "US" }
  const first = await tmdb(path, options)
  const seen = new Set<number>()
  const films: Film[] = []
  const append = (page: CatalogObject) => {
    for (const item of objects(page.results)) {
      const mediaType = kind === "search" ? item.media_type : "movie"
      if (mediaType !== "movie" && mediaType !== "tv") continue
      const film = parseCatalogFilm(item, mediaType)
      if (film && !seen.has(film.id)) {
        seen.add(film.id)
        films.push(film)
      }
    }
  }

  append(first)
  if (kind === "top" && films.length < 25 && typeof first.total_pages === "number" && first.total_pages > 1) {
    append(await tmdb(path, { ...options, page: "2" }))
  }
  return films.slice(0, kind === "top" ? 25 : 20)
}

function parseRecommendationMedia(value: unknown, mediaType: "movie" | "tv"): RecommendationMedia | null {
  const entry = object(value)
  const id = entry.id
  const name = mediaType === "movie" ? entry.title : entry.name
  const date = mediaType === "movie" ? entry.release_date : entry.first_air_date
  const title = typeof name === "string" ? name.trim().slice(0, 200) : ""
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0 || id > 2147483647 || !title || entry.adult === true) return null
  return { id, mediaType, title, year: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Number(date.slice(0, 4)) : null, posterUrl: posterUrl(entry.poster_path) }
}

export async function searchRecommendationMedia(mediaType: "movie" | "tv", query: string): Promise<RecommendationMedia[]> {
  const title = query.trim().replace(/\s+/g, " ").slice(0, 100)
  if (title.length < 2) return []
  const data = await tmdb("search/" + mediaType, { query: title, include_adult: "false" })
  return objects(data.results).map(item => parseRecommendationMedia(item, mediaType)).filter((item): item is RecommendationMedia => item !== null).slice(0, 20)
}

export async function getRecommendationMedia(mediaType: "movie" | "tv", id: number): Promise<RecommendationMedia> {
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) throw new SocialError("Title not found.", 404)
  const item = parseRecommendationMedia(await tmdb(mediaType + "/" + id), mediaType)
  if (!item || item.id !== id) throw new SocialError("Title not found.", 404)
  return item
}
