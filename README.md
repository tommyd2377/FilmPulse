# FilmPulse

FilmPulse is an iPhone-first social app for movies. Follow people, react with thumbs, talk on a film’s Comment Board, and share a ranked Lineup of up to ten favorites. The native SwiftUI app and the Next.js web app use one Supabase/Postgres backend. TMDB supplies the film catalog.

## Run the offline demo

Use Node.js 22 or later and the repository’s installed dependencies.

```sh
npm run dev:social
```

Open [Maya’s public Lineup](http://127.0.0.1:3100/social/lineup/maya). For iPhone, open [FilmPulse.xcodeproj](ios/FilmPulse.xcodeproj) and run the **FilmPulse** scheme on an iOS 18 or newer simulator. The Debug app defaults to the same loopback server.

- Open *Past Lives* from Maya’s Lineup and choose **Rate** and **Two thumbs up**.
- Select **Continue with email**. Use the demo address **julian@example.test** and code **112233**. The app resumes the reaction after sign-in.
- Sign out and use **maya@example.test** with the same demo code. Maya follows Julian in the fixtures, so his reaction appears in Home.

The demo stores synthetic activity in the ignored `.filmpulse-data/social/` directory. It uses fixture films and authenticates the two demo identities in-process. Local poster files under `public/social-demo/` are optional. The app shows a fallback when artwork is missing.

## Verification

```sh
npm run test:social
npm run test:discovery
npm run build
npm run typecheck
```

Keep the demo server running for the Xcode UI tests. Select a local simulator and run **Product → Test**. See [local and release notes](docs/filmpulse-social.md) for the simulator commands and distribution dependencies. The older anonymous discovery backend is documented [separately](docs/discovery-backend.md).

The [iPhone App Store submission packet](release/app-store/README.md) contains the listing, screenshots, review notes, test results, and remaining release steps.
