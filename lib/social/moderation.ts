import { SocialError } from "./types"

// A deliberately small initial screen. Reports still require human review, and this
// cannot detect all harmful content or reliably understand context or quotations.
const prohibitedLanguage = [
  /\b(?:nigg(?:er|a)s?|fagg?(?:ot|it)s?|kikes?|spics?)\b/u,
  /\b(?:i\s*(?:will|'ll)|we\s*(?:will|'ll)|gonna|going\s+to)\s+(?:kill|murder|rape)\s+(?:you|them|him|her)\b/u,
  /\b(?:kill|murder|rape)\s+(?:yourself|yourselves)\b/u,
]

function checkLanguage(text: string): void {
  const normalized = text.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/gu, "").replace(/_/g, " ")
  if (prohibitedLanguage.some(pattern => pattern.test(normalized))) throw new SocialError("Please remove hateful or threatening language before posting.")
}

export function validateProfileText(value: unknown): void {
  if (typeof value === "string") checkLanguage(value)
}

export function normalizeProfileBio(value: unknown): string {
  if (typeof value !== "string") throw new SocialError("Enter a bio up to 150 characters.")
  const bio = value.replace(/\r\n?/g, "\n").trim()
  if (Array.from(bio).length > 150 || bio.includes("\0")) throw new SocialError("Enter a bio up to 150 characters.")
  validateProfileText(bio)
  return bio
}

export function validateComment(value: unknown): string {
  if (typeof value !== "string") throw new SocialError("Enter a comment up to 2,000 characters.")
  const text = value.trim()
  if (!text || text.length > 2000) throw new SocialError("Enter a comment up to 2,000 characters.")
  checkLanguage(text)
  return text
}

export function normalizeRecommendationNote(value: unknown): string | undefined {
  if (typeof value !== "string") throw new SocialError("Enter a note up to 250 characters.")
  const note = value.replace(/\r\n?/g, "\n").trim()
  if (Array.from(note).length > 250 || note.includes("\0")) throw new SocialError("Enter a note up to 250 characters.")
  if (!note) return undefined
  checkLanguage(note)
  return note
}
