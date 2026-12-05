import Link from "next/link"

export const metadata = { title: "FilmPulse Privacy" }

export default function PrivacyPage() {
  return (
    <main className="social-information">
      <Link href="/social">Back to FilmPulse</Link>
      <h1>FilmPulse Privacy</h1>
      <p>This policy covers the FilmPulse social app for iPhone and the web.</p>
      <h2>Exploring as a guest</h2>
      <p>You can browse movies and open a shared Lineup without creating an account. FilmPulse sends movie searches to its server and looks up titles through The Movie Database (TMDB). The server temporarily caches catalog results. FilmPulse searches its own service when you look for a person. Your device requests poster artwork from TMDB when it displays a poster.</p>
      <h2>Your account and profile</h2>
      <p>FilmPulse uses Supabase for authentication and storage. Signing in uses an email address or an identity from the Apple or Google account you choose. FilmPulse uses your account identifier to save your profile and keep you signed in. On iPhone, session credentials are stored in the Keychain. The website uses session cookies.</p>
      <p>When you search while signed in, FilmPulse receives the search term with your account session. It uses that session to respect blocks when you search for people. Movie and TV searches sent to TMDB include the search term and omit your FilmPulse account ID.</p>
      <p>Your display name, username and Lineup are public. Your reactions and comments can appear on film pages and in social activity. FilmPulse uses follows and film choices to build your Home feed and Friends’ Picks. People can see whom you follow and who follows you when they sign in.</p>
      <p>If you add a profile picture, anyone who can see your profile can see the picture. FilmPulse receives the photo you select, crops it to a square and discards embedded details such as location. Replacing your picture replaces the stored image. Deleting your account removes the picture from the active database.</p>
      <h2>Private recommendations</h2>
      <p>When you recommend a movie or TV show privately, FilmPulse stores the title, sender, recipient and date. The recommendation appears in the recipient’s private inbox. FilmPulse also stores blocks and reports so it can restrict interactions and review abuse.</p>
      <h2>Reports and support</h2>
      <p>If you report a comment or profile, FilmPulse records which account filed the report and what was reported so it can investigate. If you email support, your message includes your email address and the details you choose to share.</p>
      <h2>Services and external links</h2>
      <p>FilmPulse uses hosting and email delivery services to operate the app and deliver sign-in codes. Those services process the requests needed to deliver these features. Trailer and watch-provider links open external sites, which apply their own privacy policies. FilmPulse does not sell personal information or use your activity for cross-app advertising.</p>
      <h2>Account controls</h2>
      <p>FilmPulse keeps your active account and social posts so they are available when you return. You can change your Lineup, change a reaction, unfollow someone or block them. To delete your account, open Profile, then Settings, and choose Delete account. After you confirm your identity, FilmPulse removes the account and its associated social records, including posts, follow relationships and private recommendations sent or received, from its active database.</p>
      <p>If you need help accessing or deleting your data or have a question about retained support correspondence or provider records, contact <Link href="/social/support">FilmPulse Support</Link>.</p>
    </main>
  )
}
