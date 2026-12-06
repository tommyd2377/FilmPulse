export type TitleMediaType = "movie" | "tv"

const tvOffset = 2 ** 32
const maxTmdbId = 2 ** 31 - 1

export function socialTitleId(mediaType: TitleMediaType, tmdbId: number): number | null {
  if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0 || tmdbId > maxTmdbId) return null
  if (mediaType === "movie") return tmdbId
  if (mediaType === "tv") return tvOffset + tmdbId
  return null
}

export function splitSocialTitleId(id: number): { mediaType: TitleMediaType; tmdbId: number } | null {
  if (!Number.isSafeInteger(id) || id <= 0) return null
  if (id <= maxTmdbId) return { mediaType: "movie", tmdbId: id }
  if (id > tvOffset && id <= tvOffset + maxTmdbId) return { mediaType: "tv", tmdbId: id - tvOffset }
  return null
}

// Older clients treat every social title as a movie when recommending it.
export function recommendationTitle(mediaType: TitleMediaType, id: number): { mediaType: TitleMediaType; tmdbId: number } {
  const socialTitle = mediaType === "movie" ? splitSocialTitleId(id) : null
  return socialTitle?.mediaType === "tv" ? socialTitle : { mediaType, tmdbId: id }
}
