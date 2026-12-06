import type { Film, RecommendationMedia } from "./types"
import { socialTitleId } from "./title-id"

// Illustrative catalog used exclusively when local demo mode is explicitly enabled.
export const films: Film[] = [
  { id: 666277, title: "Past Lives", year: 2023, posterUrl: "/social-demo/past.jpg", director: "Celine Song", runtime: 106, overview: "Two childhood friends reunite in New York after decades apart." },
  { id: 965150, title: "Aftersun", year: 2022, posterUrl: "/social-demo/after.jpg", director: "Charlotte Wells", runtime: 102, overview: "Sophie revisits a holiday she took with her father." },
  { id: 376867, title: "Moonlight", year: 2016, posterUrl: "/social-demo/moon.jpg", director: "Barry Jenkins", runtime: 111 },
  { id: 76, title: "Before Sunrise", year: 1995, posterUrl: "/social-demo/before.jpg", director: "Richard Linklater", runtime: 101 },
  { id: 329865, title: "Arrival", year: 2016, posterUrl: "/social-demo/arrival.jpg", director: "Denis Villeneuve", runtime: 116 },
  { id: 496243, title: "Parasite", year: 2019, posterUrl: "/social-demo/parasite.jpg", director: "Bong Joon Ho", runtime: 132 },
  { id: 976893, title: "Perfect Days", year: 2023, posterUrl: "/social-demo/perfect.jpg", director: "Wim Wenders", runtime: 124 },
  { id: 38, title: "Eternal Sunshine of the Spotless Mind", year: 2004, posterUrl: "/social-demo/eternal.jpg", director: "Michel Gondry", runtime: 108 },
  { id: 120467, title: "The Grand Budapest Hotel", year: 2014, posterUrl: "/social-demo/grand.jpg", director: "Wes Anderson", runtime: 100 },
  { id: 157336, title: "Interstellar", year: 2014, posterUrl: "/social-demo/inter.jpg", director: "Christopher Nolan", runtime: 169 },
  { id: 155, title: "The Dark Knight", year: 2008, posterUrl: "/social-demo/dark.jpg", director: "Christopher Nolan", runtime: 152 },
]

const tvRecommendations: RecommendationMedia[] = [
  { id: 1396, title: "Breaking Bad", year: 2008, posterUrl: null, mediaType: "tv" },
  { id: 1399, title: "Game of Thrones", year: 2011, posterUrl: null, mediaType: "tv" },
  { id: 66732, title: "Stranger Things", year: 2016, posterUrl: null, mediaType: "tv" },
  { id: 155, title: "Fixture Series", year: 2020, posterUrl: null, mediaType: "tv" },
]

export const tvShows: Film[] = tvRecommendations.map(item => ({
  id: socialTitleId("tv", item.id)!,
  title: item.title,
  year: item.year,
  posterUrl: item.posterUrl,
  mediaType: "tv",
}))

export const recommendationMedia: RecommendationMedia[] = [
  ...films.map(({ id, title, year, posterUrl }) => ({ id, title, year, posterUrl, mediaType: "movie" as const })),
  ...tvRecommendations,
]
