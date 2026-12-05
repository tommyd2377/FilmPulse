# FilmPulse 1.0 submission packet

Prepared for iPhone, version 1.0, bundle ID `me.thomasdevito.filmpulse`. The current service and account verification status is recorded below. This folder contains local materials for the publisher.

**Status:** The hosted social API is now live at `getfilmpulse.vercel.app`, and guest session, Home, movie search and user search passed public checks on December 5. The earlier physical-iPhone errors occurred before this API release. A signed FilmPulse 1.0 (2) archive is available locally; its Apple upload is unconfirmed. The post-deployment physical-iPhone retest, hosted sign-in and reactions remain pending. Google reports unavailable. [Device and API results](testing.md)

## Product page and review

- [English (U.S.) product page copy](en-US/listing.md) — name, subtitle, promotional text, description, keywords, categories and URL fields.
- [Native iPhone screenshots](en-US/screenshots/) — the English (U.S.) draft contains five custom screenshots in each of the medium and large Dynamic Island display sets.
- [App Review notes and reviewer account preparation](app-review.md).
- [Privacy and encryption answers](privacy-answers.md), [age-rating assessment](review-assessment.md) and [moderation operations](moderation-operations.md).
- [Release build verification](build-verification.md), [simulated service and database results](backend-qa.md), [Xcode and browser test results](testing.md), and [native accessibility review](accessibility.md).

## Release sequence

1. **Hosted database verified.** On December 3, 2026, the three social migrations were applied to the existing FilmPulse Supabase project. All four functions passed hosted permission checks. [Database verification](backend-qa.md#hosted-database-status)
2. **Hosted API deployed.** Vercel production deployment `dpl_HT4fWiGrNepVUcGKLU8CJJVAkwFy` uses commit `b07dfce1b1ff0d5baf468309207f0be3fcf872ad`. Guest session and Home returned JSON; film search found *Parasite* (2019), user search returned HTTP 200 and a guest private-inbox request returned HTTP 401. Google sign-in reports unavailable. This API-only release preserves the public homepage, privacy and support pages; the Apple association file and shared browser routes still need deployment and verification. The support page uses `filmpulsesupport@icloud.com`, previously verified in the owner's monitored iCloud inbox. Moderator coverage and transactional email sign-in remain to be verified. [Service setup](../../docs/filmpulse-social.md)
3. **Signed iPhone builds.** FilmPulse 1.0 (1) passed App Store Connect validation, was processed by TestFlight and was installed on a physical iPhone. A newer signed 1.0 (2) archive is available locally with the appearance fix; its upload to Apple has not been confirmed. The Release target uses `getfilmpulse.vercel.app` for its HTTPS API origin and Associated Domains. [Build verification](build-verification.md)
4. **Test the actual iPhone build.** In Organizer, choose the regular **App Store Connect** distribution method. Add the processed build to an internal TestFlight group and install it from TestFlight on the iPhone. The separate **TestFlight Internal Only** option restricts that build to internal testing. Use the regular build for both the [device and provider checks](#device-and-provider-acceptance) and subsequent App Review. Confirm that the dedicated review account works unaided. [Apple’s internal testing instructions](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/)
5. **Finish App Store Connect as the publisher.** On December 3, the English (U.S.) subtitle, promotional text, description and keywords matched the prepared copy after reload. Media Manager showed five screenshots in each iPhone size, ordered Lineup, Reaction, Home, Film and Search. App Information confirmed Entertainment as the primary category and Social Networking as the secondary category. Apple shows a saved age rating of 13+ in 171 countries or regions. The App Privacy draft contains all nine configured data types, each shown under Data Linked to You in Apple’s product-page preview. Both pages were verified publicly on December 3. App Store Connect shows the saved privacy URL under App Privacy and the saved support URL on the English (U.S.) version 1.0 listing. Confirm provider practices before publishing the privacy label. The four App Review contact fields are saved on iOS version 1.0. Select a signed build and enter working review access, then complete content rights, export compliance, price, availability and release choice. Confirm applicable agreements, trader status and TMDB rights for the intended use. [FilmPulse version 1.0](https://appstoreconnect.apple.com/apps/6842702727/distribution/ios/version/inflight) · [TMDB API terms and attribution](https://developer.themoviedb.org/docs/faq) · [Apple trader requirements](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)
6. **Submit for review.** Check the support contact, reviewer access, URL reachability and signed build once more. Select the version and submit it for review. Apple controls the review and release timeline. An app preview video is optional. Only claim particular accessibility features on the product page after checking Apple's criteria across the app’s main tasks. [Apple submission instructions](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/) · [Accessibility Nutrition Labels](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels/)

## Device and provider acceptance

| Test on the hosted build | Expected result |
| --- | --- |
| Open a public Lineup as a guest from a link on the iPhone | iOS opens the intended native profile. Opening the link in a browser also shows the same Lineup. |
| Open Privacy from Welcome, then from Profile settings | Both links open the same accessible HTTPS policy entered in the App Store Connect record. |
| Choose a film, tap Rate, then sign in with Apple | Apple's system sheet completes, profile setup appears once for a new user, and the reaction appears on the original film. Reopen the app and confirm the same profile. |
| Sign out and choose Google | The system sign-in sheet returns to FilmPulse. Cancel once and retry. Verify that the same Google identity on the web and iPhone opens the same FilmPulse profile. |
| Choose email with a new test address, then a returning address | Both messages contain a usable code. A wrong or expired code offers a retry. A successful sign-in returns to the intended screen. |
| Use two test profiles, one following the other | Add a film to the sender’s Lineup and check the follower's feed. Send a private movie or TV pick to that follower and verify that it appears only in their inbox. |
| Report and block using synthetic content | The operator can see the report and moderate it. Blocking removes the interaction from the viewer’s experience. |
| Delete a designated disposable account for each enabled provider | Fresh confirmation is required. After deletion, the old session cannot access its data. The old public Lineup and associated activity disappear. Use disposable accounts for this check. |

For Apple or Google, enter credentials and complete the provider prompt on your own device. A Gmail inbox can also test regular email-code delivery, which is a different sign-in flow from **Continue with Google**.

## TestFlight copy

**Beta app description**

FilmPulse is a social movie app for iPhone. Rank your ten favorite films, see what your friends are watching, and send a movie or TV pick directly to a follower. You can open a friend’s Lineup and explore films before signing in.

**What to Test**

Open a friend’s shared Lineup, tap a film and give it two thumbs up. Sign in when prompted and check that your reaction appears on that film. Try Apple, Google and an email code in separate sessions. Search for a movie and a person. With two test profiles, send a movie or TV show to a follower and check their private inbox. From Profile settings, open Privacy, switch appearance, then delete an account created solely for this test. Include the screen name and what you expected when reporting an issue.
