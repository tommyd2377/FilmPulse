# FilmPulse local testing

## Environment

The local results in this section use synthetic accounts and local data only. The isolated checkout is `/private/tmp/filmpulse-qa.IjpzCs`, with its own fixture state and loopback service on port 3207. Browser checks used fresh headless contexts and blocked external traffic. No provider credentials, live sign-in, production data, deployment, or App Store submission were used for these local results. The later dated sections separately describe hosted and physical-device checks.

## Results

- The web email deletion flow passed a mocked sequence requesting a fresh code, rejecting an incorrect code without discarding the entered details, and deleting only after a successful confirmation. No email was sent.
- Mocked web checks passed for a restricted session, account settings and deletion access, and sign-out. A restricted email sign-in did not replay a pending guest reaction.
- Mocked web checks passed for hiding common-film overlap on one's own profile, displaying it on another profile, and reporting a profile.
- Isolated TypeScript checks passed for the web changes.
- Earlier isolated web checks covered guest Lineup, email sign-in and reaction replay, film and user search, recommendation composition, Google callback behavior, light/dark appearance, and navigation. These are local or mocked checks, not hosted integration tests.
- On a disposable iPhone 17 Pro simulator running iOS 26.2, the isolated XCTest endpoint canary passed. Guest search, shared Lineup to reaction and follower feed, private recommendation, appearance persistence, reaction artwork, header/tab positioning, and edge-swipe navigation passed. The first Popular accessibility audit flagged contrast on rows clipped at the bottom of the scroll view. After scrolling the named items fully into view, the audit did not flag those items; another finding occurred at the newly clipped top boundary. Four Dynamic Type warnings were investigated separately: the largest setting initially broke tab labels across lines; the adaptive two-by-two layout passed at the largest accessibility size: all four labels were visible and each control was tappable and reported its selected state. Screenshots showed the bar stationary across tabs, although accessibility element bounds expand from content to the full cell on selection. The installed app opened the localhost Privacy page in the isolated simulator and deleted the disposable Julian account after saving a reaction. A separate local GET returned 404 and fixture inspection showed no Julian account, events, comments, recommendations, or sessions. The corrected privacy/deletion XCTest passed.
- The initial iOS test worker stalled before running; it was stopped and a separate retry produced the results above. A disposable iPhone 16 Pro simulator on iOS 18.5 opened the local fixture Lineup using the non-glass fallback. An unsigned Release simulator build launched to Welcome without a configured API origin; this verifies startup only.

The repository UI tests accept `FILMPULSE_UI_TEST_ENDPOINT` in the XCTest environment. The private-recommendation and local privacy/deletion tests require `FILMPULSE_UI_TEST_MUTATIONS=1` and an explicitly supplied non-3100 loopback endpoint; use a disposable fixture server. They must not be pointed at the active preview. The running test worker must receive these variables through its Xcode test scheme/environment.

## TestFlight on a physical iPhone — before the API release, December 5, 2026

TestFlight showed FilmPulse 1.0 (build 1) installed. It opened to the light-mode welcome screen. **Explore films** entered Home without signing in. Home and Popular → Top 25 displayed “The data couldn’t be read because it isn’t in the correct format.” One Home retry returned the same error. Film search for “Parasite” and user search for “Julian” accepted input, displayed the FilmPulse loader and ended at the same error. Guest Profile and Settings opened. Settings → Privacy opened the public FilmPulse Privacy page in the iPhone browser; returning to the app worked. Selecting Dark changed Profile immediately, but the open Settings sheet retained its previous colors until reopened. Light was restored and the phone was left on the guest Profile. No sign-in provider was started.

At that time the public guest API endpoint returned HTTP 404 with an HTML response. The native client decoded the response as JSON before checking its HTTP status. The public Apple association file also returned HTTP 404. These physical-device results preceded the API release below.

## Hosted API and appearance retest — December 5, 2026

The production API-only Vercel deployment `dpl_HT4fWiGrNepVUcGKLU8CJJVAkwFy` at commit `b07dfce1b1ff0d5baf468309207f0be3fcf872ad` returned HTTP 200 JSON for a guest session with no demo session and for Home with an empty feed. Movie search found *Parasite* (2019), a synthetic user lookup returned HTTP 200, and the private inbox correctly returned HTTP 401 to a guest. `/api/social/google` reported `available: false`. These HTTP checks are not a physical-device retest. The Apple association file and shared browser routes were not included in this API-only release.

A focused iOS 26.2 XCTest verified that changing appearance updates the open Settings sheet and that light/dark choice persists. The signed 1.0 (2) archive's upload and physical-device test were not confirmed during that retest.

## Physical iPhone retest after the API release — December 5, 2026

Signed-out Home displayed its empty feed without the earlier data-format error. Popular → Top 25 displayed titles and posters. User search for “Julian” completed with “No people found.” Dynamic film search for “Parasite” displayed results, and the 2019 film opened with its poster, director and runtime. Home → Find people opened Search with Films selected instead of Users. The guest Profile opened the native sign-in screen with Apple and email options, while Google was shown as unavailable. The installed build number was not independently checked during this retest.

## Email sign-in on a physical iPhone — December 5, 2026

Xcode identified the installed TestFlight app as FilmPulse 1.0 (1). After two attempts stayed on the email form, a fresh launch reached **Check your email**. The FilmPulse code arrived in the regular iCloud Inbox. Entering it in the app opened **Create your profile**. A second launch returned to profile setup without asking for another code. The test ended before publishing a profile.

A separate simulator test reproduced a hidden error when the server rejected an email request. With the sign-in sheet handling the alert, the test displayed both a rejected-email error and an invalid-code error and allowed a retry. That fix was tested in the simulator. The physical test used the original build 1.

## Profile photos and TestFlight build 3 — December 6, 2026

Xcode reported that FilmPulse 1.0 (3) uploaded successfully, and App Store Connect showed it as **Testing** in the FilmPulse Internal group. The owner reported that profile-photo upload worked on the web using a second account and on the physical iPhone. The precise iPhone build and photo persistence after relaunch were not independently verified in the owner's manual check. Separate simulator and local browser tests covered persistence after relaunch and reload. [Build verification](build-verification.md#build-3-profile-photos)

## Reviewer access check — December 6, 2026

A guest opened a shared Lineup in a disposable local fixture. The service required sign-in for a reaction. After fixture email sign-in and a two-thumbs-up reaction, a second process reopened the saved fixture and read the same viewer's reaction. The related sign-in tests used mocked providers. The production native Google availability check returned false.

The owner then requested a code for the dedicated reviewer address using the hosted web app, received it in Zunoy and reported a successful sign-in. A private Brave window displayed a token prompt at the bare inbox link. The protected link opened the FilmPulse sign-in message and its code without a Zunoy owner login. The private version 1.0 App Review Notes contained the saved instructions after reload. A fresh sign-in on the candidate iPhone build remains to be tested.

## Settings, privacy and support — December 6, 2026

Build 4 adds an optional 150-character bio under **Profile → Settings → Edit profile**. Isolated mobile-browser checks covered saving, guest visibility, line breaks, expanding long bios, the character limit, and clearing the bio after a reload. An iPhone 17 Pro simulator verified the native editor and public profile layout. The field appears when the hosted service supports saving bios. Build 3 is the last confirmed build in the internal TestFlight group.

The terms preview runs against a disposable local social fixture with `FILMPULSE_TERMS_PREVIEW=1` and `FILMPULSE_SOCIAL_MODE=local`. Existing accounts accept once across sessions. New profiles send the version shown at creation. The service supplies both documents and checks the submitted version before recording acceptance. Tests with an isolated PostgreSQL database verified rollback if profile creation fails and removal of the acceptance record on account deletion. The two new migrations and activation of approved terms are separate hosted rollout steps.

Two synthetic accounts verified the shared acceptance record in both directions. Julian accepted on the iPhone simulator and then signed in on web without a second prompt. Maya accepted on web and then signed in on the simulator without a second prompt. Separate new-profile web and simulator tests used a simulated account service and verified the checkbox gates profile creation and submits the version shown.

The public privacy and support pages each returned HTTP 200 and included every paragraph in the shared app content. An isolated browser check covered in-app navigation, profile edits, a duplicate username and photo persistence after reload. The native simulator build included both documents. The Settings UI test stalled in CoreSimulator, and the moved photo picker and in-app information screens still need verification on a physical iPhone with a build newer than 3. Provider log and backup retention still need confirmation against the privacy notice. [Privacy answers](privacy-answers.md)

## Build 5 privacy and deletion checks

The seven sections of the privacy document bundled in build 5's source at `16523a8` match the visible text on the public `/social/privacy` page, the URL recorded in the App Store listing notes. The App Store Connect draft lists the same URL. Opening the policy from the physical iPhone on build 5 remains a device check.

Seven isolated tests passed for guest reads, synthetic account and photo deletion, terms, and mocked hosted profile and email behavior. A separate rolled-back hosted database check verified synthetic account cascades and left no test records. The hosted provider, fresh sign-in confirmation, and installed iPhone deletion flow remain to be tested with designated disposable accounts. [Backend QA](backend-qa.md)

On December 6 the production availability checks for Google on iPhone, Google on web and Apple on web each returned `available: false`. The build includes the native Sign in with Apple entitlement. A successful Apple provider sign-in on the device remains unverified. The isolated social regression suite passed all 44 tests, and TypeScript checking passed.

## Still required before distribution

Continue physical iPhone checks for gestures, haptics, accessibility, sharing, Universal Links, reactions and the Settings color fix. Verify returning-profile email sign-in, Apple and Google sign-in, and account deletion with explicitly authorized test accounts and providers. Test moderation operations and privacy disclosures against the deployed environment.
