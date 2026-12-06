import information from "@/ios/FilmPulse/Resources/FilmPulseInformation.json"

export function getSupportEmail() {
  const contact = process.env.FILMPULSE_SUPPORT_EMAIL?.trim()
  return contact && /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact) ? contact : information.supportEmail
}
