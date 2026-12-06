import Link from "next/link"
import { FilmPulseInformation } from "@/components/filmpulse-information"
import { getSupportEmail } from "@/lib/social/support-email"

export const metadata = { title: "FilmPulse Support" }
export const dynamic = "force-dynamic"

export default function SupportPage() {
  return (
    <main className="social-information">
      <Link href="/">Back to FilmPulse</Link>
      <FilmPulseInformation kind="support" supportEmail={getSupportEmail()} />
    </main>
  )
}
