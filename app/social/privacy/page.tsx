import Link from "next/link"
import { FilmPulseInformation } from "@/components/filmpulse-information"

export const metadata = { title: "FilmPulse Privacy" }

export default function PrivacyPage() {
  return (
    <main className="social-information">
      <Link href="/">Back to FilmPulse</Link>
      <FilmPulseInformation kind="privacy" />
    </main>
  )
}
