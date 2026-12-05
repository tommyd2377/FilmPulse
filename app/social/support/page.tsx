import Link from "next/link"
import Image from "next/image"

export const metadata = { title: "FilmPulse Support" }
export const dynamic = "force-dynamic"

export default function SupportPage() {
  const contact = process.env.FILMPULSE_SUPPORT_EMAIL?.trim()
  const supportEmail = contact && /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(contact) ? contact : "filmpulsesupport@icloud.com"

  return (
    <main className="social-information">
      <Link href="/social">Back to FilmPulse</Link>
      <h1>FilmPulse Support</h1>
      <p>For help with FilmPulse, email <a href={"mailto:" + supportEmail}>{supportEmail}</a>.</p>
      <h2>Report or block</h2>
      <p>You’re welcome to disagree about a film. Please keep criticism about the film. Personal threats, hateful abuse, harassment, impersonation and sharing someone’s private information have no place on FilmPulse.</p>
      <p>Open the menu on a comment in the Comment Board to report it. To report a profile or block a person, open the menu on their profile. If you need help with a report, contact FilmPulse Support and include the username and film title where relevant.</p>
      <h2>Close your account</h2>
      <p>Open your Profile settings, choose Delete account, and verify your sign-in. Deletion removes your FilmPulse profile and the activity associated with your account.</p>
      <h2>Credits</h2>
      <a href="https://www.themoviedb.org"><Image src="/tmdb-logo.svg" alt="The Movie Database" width={90} height={34} /></a>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB. Watch availability is supplied by JustWatch and varies by region.</p>
      <Link href="/social/privacy">Privacy</Link>
    </main>
  )
}
