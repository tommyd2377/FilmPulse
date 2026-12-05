# FilmPulse local verification and release

## Local operation

Run `npm run dev:social` from the repository. It binds to `127.0.0.1:3100` and explicitly enables the fixture backend. Open `ios/FilmPulse.xcodeproj` and choose the FilmPulse scheme. The Debug app defaults to that origin. Override it through the `FILMPULSE_API_URL` launch environment variable or Debug build setting. For distribution, the `FILMPULSE_RELEASE_HOST` Xcode build setting supplies the hostname for the HTTPS API and Universal Links.

Use the demo accounts in [the README](../README.md). The fixture mode refuses to start in a production Next.js process. It neither sends sign-in email nor fetches the TMDB catalog. When running a clean source copy for offline checks, keep environment files and hosted credentials out of the copy. Running the fixture backend does not require a Supabase server.

To exercise the simulator from a shell, start the demo server and target an installed simulator:

```sh
xcodebuild -project ios/FilmPulse.xcodeproj -scheme FilmPulse \
  -destination 'platform=iOS Simulator,name=iPhone 17 Pro,OS=26.2' \
  -parallel-testing-enabled NO CODE_SIGNING_ALLOWED=NO test
```

The guest UI test passes the Lineup URL to the app through a Debug launch argument. This tests in-app link handling and the account-to-reaction flow. Apple Universal Link handoff needs a signed build and a real HTTPS association. The UI test session stays in memory on the simulator. The fixture backend persists synthetic account activity locally.

### View the native build on an iPhone

Choose an iOS 26 or newer iPhone simulator in Xcode to see Liquid Glass in Device Hub. To run on a physical phone before TestFlight, connect it to your Mac, select your development signing team, and choose the phone as the FilmPulse run destination. Follow the iPhone's trust and Developer Mode prompts if they appear.

With the fixture server available on the Mac's private Wi-Fi address, set `FILMPULSE_API_URL` under **Product → Scheme → Edit Scheme → Run → Arguments → Environment Variables** to the Mac's demo origin, such as `http://192.168.1.250:3100`. Run the app with the phone on the same network and allow local network access if prompted. Set the equivalent Debug build setting if you need the local origin to persist when launching the app outside Xcode. Use the demo sign-in details and open iPhone Mirroring after installation to interact from the Mac.

## Backend and data

The Next.js social API validates a Supabase session before passing the user ID to the service-only Postgres function. Native sessions are stored in the iOS Keychain. The web client uses HTTP-only cookies. The Postgres migration adds a private `film_social` schema and leaves the earlier anonymous discovery data in its existing schema.

The public Lineup response exposes profile name, username, counts, and ranked films. Profile activity and reaction tabs require a signed-in viewer. Film pages support public comments, with moderation and blocking for signed-in users. Start social profiles and Lineups with explicit user choices.

Private movie and TV recommendations require a signed-in sender and a recipient who follows them. They stay in the recipient's private inbox. The server checks both directions of blocking and keeps recommendations out of public activity.

Movie lookups use TMDB IDs. Watch links use U.S. availability supplied by JustWatch. The server caches bounded movie responses and applies sign-in and authorization checks at the API. Credits appear in the app and [FilmPulse Support](../app/social/support/page.tsx).

## Preparation for distribution

Production configuration and its end-to-end verification are separate from the offline demo.

- The existing FilmPulse database has all three social migrations. Their filenames in `supabase/migrations` match hosted history. Connect the social web/API deployment to the database and TMDB, then verify a test account and its Lineup from both clients. [Hosted database verification](../release/app-store/backend-qa.md#hosted-database-status)
- **Email codes.** Configure a transactional SMTP sender in Supabase and include `{{ .Token }}` in both the **Confirm sign up** and **Magic link or OTP** templates. Test a first-time signup and a returning account on the web and iPhone. [Supabase email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless#enable-email-otp) · [SMTP setup](https://supabase.com/docs/guides/auth/auth-smtp)
- **Sign in with Apple.** Enable the capability for the registered iPhone App ID and include it in the signing profile. The Release target declares the entitlement. A hosted Debug build can opt in through the Xcode build setting `FILMPULSE_APPLE_ENTITLEMENTS=FilmPulse/Configuration/FilmPulse.entitlements`. For web sign-in, associate an Apple Services ID with the same primary App ID and register the Supabase Auth callback as its return URL. Configure those client identifiers in Supabase, set the canonical HTTPS `FILMPULSE_WEB_ORIGIN` on FilmPulse, allow its exact `/api/social/apple/callback` URL in Supabase, and enable `FILMPULSE_WEB_APPLE_ENABLED`. Verify that the same Apple identity opens the same Lineup on both clients. Native Apple account deletion also uses the server-side client identity configuration in `lib/social/apple.ts`. [Supabase Apple setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple)
- **Sign in with Google.** Register the Supabase Auth callback with the Google web OAuth client and configure that client in Supabase. The FilmPulse website and the iPhone system sign-in sheet both use this OAuth flow. Allow the exact `/api/social/google/web/callback` URL on the canonical FilmPulse HTTPS origin and the iPhone redirect `filmpulse://oauth/google?state=*` in Supabase. Enable `FILMPULSE_WEB_GOOGLE_ENABLED` and `FILMPULSE_NATIVE_GOOGLE_ENABLED` for the clients being tested. Verify that the website restores the shared film after sign-in and that the system sheet returns to a signed iPhone build. [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
- The FilmPulse target’s Release build setting `FILMPULSE_RELEASE_HOST` defaults to `getfilmpulse.vercel.app`. The distribution entitlements declare Sign in with Apple and Associated Domains. The App ID and signing profile must support both. The association response defaults to `VV282BA3AF.me.thomasdevito.filmpulse` on that host. Set `FILMPULSE_IOS_APP_IDENTIFIER` to the signed app's application identifier for other hosts or to override the default. Verify the `/.well-known/apple-app-site-association` response and opening a film or Lineup from a shared link on an iPhone.
- The support page defaults to `filmpulsesupport@icloud.com`. A deployment can override the displayed address with `FILMPULSE_SUPPORT_EMAIL`. Confirm the published privacy and support pages before release. The deterministic comment screening catches a narrow set of abusive phrases. A moderator should monitor open reports and hide or restore comments using the restricted `filmpulse_moderation` operations. Review the app’s age rating, privacy disclosures, and authorized use of the catalog for the planned distribution.
- Verify camera and location permission prompts are absent from this flow, and test installation, gestures, haptics, account deletion, and sharing on the physical iPhone. A Release build on a physical iPhone needs an approved, reachable HTTPS API origin. Mirroring provides the phone interface from the Mac. A signed TestFlight build and App Store submission use the approved Apple account and registered app ID.
