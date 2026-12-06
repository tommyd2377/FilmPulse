import { SocialError } from "./types"
import information from "../../ios/FilmPulse/Resources/FilmPulseInformation.json"

// Increment only for a material change that requires renewed acceptance.
export const TERMS_VERSION = "1"
export const TERMS_ERROR = "Update FilmPulse or sign in at getfilmpulse.vercel.app to accept the current terms, then try again."
export const TERMS_DOCUMENTS = { termsDocument: information.terms, privacyDocument: information.privacy }

// Activation requires an explicit exact-version server setting after approval.
export function termsEnabled(): boolean {
  const configuredVersion = process.env.FILMPULSE_TERMS_ENFORCEMENT_VERSION
  if (configuredVersion && configuredVersion !== TERMS_VERSION) {
    throw new SocialError("The terms service is temporarily unavailable.", 503)
  }
  return (process.env.NODE_ENV !== "production" && process.env.FILMPULSE_SOCIAL_MODE === "local" && process.env.FILMPULSE_TERMS_PREVIEW === "1") || configuredVersion === TERMS_VERSION
}

export function requireCurrentTerms(version: unknown) {
  if (version !== TERMS_VERSION) throw new SocialError(TERMS_ERROR)
}
