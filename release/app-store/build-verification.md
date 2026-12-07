# FilmPulse 1.0 build verification

## Build 8 profile tabs

On December 7, iPhone Mirroring showed Activity text over the previous tab’s posters and film titles during a switch. Switching to an empty thumbs-down list also left its message visible over the outgoing activity. Build 8 removes the 0.8-second crossfade and the selection animation on the enclosing scroll view. The native segmented control handles its own selection highlight.

An iPhone simulator exercised all four sections with a populated Lineup, likes and Activity, and an empty dislikes list. Recordings of the same Lineup-to-thumbs-up switch showed both lists on the old build and only the selected list on build 8. The signed 1.0 (8) export passed strict signature verification and retained build 7’s entitlements. Apple accepted the TestFlight upload on December 7 at 4:08 p.m. ET.

## Builds 6 and 7 — activity, profiles, recommendations and posters

On December 7, the iPhone simulator showed long activity sentences wrapping to the start of the actor’s name on Home and Profile Activity. The profile name and film title each opened their own destination, including when the title continued onto a second line. A 320-point web rendering check showed the existing web feed already wrapped at the same left edge.

On both the signed-in profile and another person’s profile, the native thumbs-up and thumbs-down tabs use the web’s Lucide outlines. Simulator checks verified both tabs select the corresponding list and expose accessible labels and selected states. Both images are present in the compiled asset catalog. Xcode archived version 1.0 (6) and exported a regular App Store Connect package. The exported app passed strict signature verification, uses the production push entitlement, and has the beta reporting entitlement.

On an iPhone simulator, guest and signed-in fixture accounts opened and dismissed a movie poster and a TV poster with a single tap. Double-tapping opened the four choices in Rate directly. The poster uses the portfolio’s 800 ms easing curve and 8-point background blur.

The web poster passed local WebKit checks for single and double activation, the four rating choices, keyboard and focus handling, and resizing during dismissal. Build 6 reached processing in App Store Connect on December 7. On an iPhone simulator and in mobile WebKit, the Users tab showed **Search by name** below the **Search users** field. The iPhone test found a fixture user by full name and by username. This copy is included in the signed 1.0 (7) archive.

The optional recommendation note supports 250 Unicode code points on iPhone and web. Local sender and recipient tests covered the limit, multiline quotes under the sender, and recommendations without notes. On December 7 the hosted database accepted the nullable note field and retained private access to the inbox. Existing recommendations have no note. The push alert remains generic.

After the owner enabled notifications on December 7, the hosted registration count increased from zero to one production device. The owner then confirmed receipt of a private recommendation notification on the physical iPhone.

## Build 5 signing and notification checks

The iPhone simulator displayed the approved mirrored hands in the rating sheet and in the selected Rate button. Both double ratings were selectable and fit in the button. Two thumbs down uses a vertical flip of the two-thumbs-up pair.

On December 6, the owner enabled Push Notifications for `me.thomasdevito.filmpulse`. After the capability was verified in Apple Developer, Xcode refreshed the profile and signed build 5 from commit `16523a8`. The archive passed strict signature verification. The regular App Store Connect export included the production push entitlement. Apple accepted the upload at 4:54 p.m. ET and completed processing. App Store Connect lists FilmPulse 1.0 (5) as Testing in the FilmPulse Internal group. The owner reported that the build looks good.

The simulator registered and removed a fictional device, opened Recommendations for the matching account after a notification tap, and kept a different account out of that inbox. On December 6 the owner registered a production APNs key restricted to the FilmPulse bundle ID. All three server settings were present after configuration. Vercel deployment `dpl_65b9UgQLFJJWWErjwETXusBWKz8d` reached Ready and served `getfilmpulse.vercel.app`. An aggregate check on December 6 found zero production device registrations. The owner confirmed delivery to the physical iPhone the following day. On build 5, a signed-in tester enables **Profile → Settings → Notifications → Private recommendations**. A new private recommendation to that tester should then display an alert and open the Recommendations inbox when tapped.

App Store Connect retained build 5 on the version 1.0 submission draft after reload. The English (U.S.) App Privacy draft includes Device ID for app functionality, linked to the account, with tracking off. The label is awaiting publication.

## Build 4 local archive

Xcode Organizer contains a signed 1.0 (4) iPhone archive dated December 6, 2026. The archive passed strict signature verification. Its compiled asset catalog includes the approved layered FilmPulse icon and the two-thumbs-up artwork. It includes the Settings profile editor, optional bio, in-app information screens, film loading background fix and account agreement flow.

On December 6, the internal tester installed build 4 through TestFlight and confirmed on a physical iPhone that the terms checkbox worked and the profile bio saved.

## Build 3 profile photos

Xcode archived and signed build 3 for `me.thomasdevito.filmpulse`. The archived app uses `https://getfilmpulse.vercel.app`, passes strict signature verification, and includes the privacy declaration for selected profile photos.

On December 6, Xcode reported that FilmPulse 1.0 (3) uploaded successfully. App Store Connect showed build 3 with status **Testing** in the FilmPulse Internal TestFlight group. The owner reported that profile-photo upload worked on the web with a second account and on the physical iPhone. The owner confirmed the uploads. The manual report did not include a separate build-number or relaunch check.

On an iPhone 17 Pro simulator running iOS 26.2, the system photo picker uploaded a synthetic image to an isolated fixture account. The app displayed the same picture after relaunch and sign-in. A separate browser test verified replacement and reload. The hosted database passed a rolled-back test of saving, replacing and deleting a disposable account’s picture. The archived privacy manifest declares the photo as linked to the account for app functionality, with tracking disabled. On December 6, App Store Connect showed Photos or Videos saved for app functionality and linked to the user's identity. The photo tracking answer was set to no, and the updated privacy label was pending publication.

To repeat the picker test, import a new synthetic image with `xcrun simctl addmedia` on a fresh iPhone 17 Pro simulator running iOS 26.2. Start a fresh local social fixture on a loopback port other than 3100. Set `FILMPULSE_UI_TEST_ENDPOINT` to that origin and set both `FILMPULSE_UI_TEST_MUTATIONS` and `FILMPULSE_UI_TEST_SEEDED_AVATAR` to `1` in the test runner environment. Run `testLocalProfilePhotoPersists` with that simulator in portrait.

## Build 1

Local release verification, December 3, 2026.

| Check | Observed result |
| --- | --- |
| Generic iPhone Release archive | Xcode 27.2 archived the SwiftUI app for arm64 using the iOS 27.2 SDK. The bundle identifier is `me.thomasdevito.filmpulse`, version `1.0`, build `1`, iPhone only, minimum iOS `18.0`. |
| Bundled files | The archive contains the app icon, compiled image catalog, privacy manifest, and matching dSYM bundle. The manifest declares nine collected-data types and tracking disabled. |
| Home Screen appearances | Both icon sources are opaque 1024 × 1024 PNGs. The light icon uses a white background and the dark icon uses `#262829`. The film strip is `#8BC34A` in both. |
| Release transport and signing | Xcode Organizer shows a signed iOS App Archive for iPhoneOS/arm64, created December 3 at 7:00 PM: FilmPulse 1.0 (1), bundle ID `me.thomasdevito.filmpulse`, team `VV282BA3AF`, with an embedded provisioning profile. Local `codesign --verify --strict` succeeded. The preceding unsigned archive's Info.plist contained `https://getfilmpulse.vercel.app`, with no App Transport Security exceptions. Release uses automatic signing and distribution entitlements for Sign in with Apple and Associated Domains. |
| Required host setting | Earlier tests used an empty host and a reserved test hostname to verify archive validation. The Release setting now defaults to `getfilmpulse.vercel.app` for both the HTTPS API origin and Universal Links entitlement. |
| Physical iPhone availability | Xcode's local device inventory listed a paired physical iPhone with Developer Mode enabled and its connection disconnected during this run. Simulator checks ran separately. |
| Production web compilation | `npm run build` and `npm run typecheck` both passed in an isolated source copy. The build generated the social pages, sign-in callbacks and association route. |
| Local production web pages | A production build on a separate loopback port returned HTTP 200 for `/social`, `/social/privacy`, `/social/support` and `/.well-known/apple-app-site-association`. The rendered support link contained the synthetic configured contact. The association JSON named the synthetic signed-app identifier and matched both film and Lineup paths. |
| Store listing | Name 9 of 30 characters, subtitle 30 of 30, promotional text 146 of 170, description 986 of 4,000, keywords 91 of 100 bytes. |

Apple Developer showed team `VV282BA3AF` when registering FilmPulse, and App Store Connect accepted the matching bundle ID. The earlier missing-profile issue was resolved for the local signed archive. Xcode reported that FilmPulse 1.0 (1) passed all App Store Connect validation checks, Organizer marked the archive Validated, and Xcode reported upload completion at approximately 7:05 PM ET on December 3. TestFlight processed build 1. On December 5 it launched on a physical iPhone and allowed guest entry. Guest data requests failed in that initial test, which preceded the hosted API release. [Device test results](testing.md) On December 5, the public guest session endpoint returned HTTP 200 JSON after the API-only deployment. A signed FilmPulse 1.0 (2) archive was also created locally; its Apple upload has not been confirmed. [Submission packet](README.md)
