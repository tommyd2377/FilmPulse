# FilmPulse 1.0 submission packet

Prepared for iPhone, version 1.0, bundle ID `me.thomasdevito.filmpulse`. The current service and account verification status is recorded below. This folder contains local materials for the publisher.

**Status:** The web app and hosted social API are live at `getfilmpulse.vercel.app`. On December 6, FilmPulse 1.0 (3) was uploaded to Apple and appeared as **Testing** in the FilmPulse Internal TestFlight group. The owner reported successful profile-photo upload on the web with a second account and on the iPhone. The phone build and photo persistence after relaunch were not independently checked in the owner's manual test. Hosted reactions and provider sign-in need further verification. The production service still reported native Google sign-in unavailable on December 6. [Device and API results](testing.md)

## Product page and review

- [English (U.S.) product page copy](en-US/listing.md) — name, subtitle, promotional text, description, keywords, categories and URL fields.
- [Native iPhone screenshots](en-US/screenshots/) — the English (U.S.) draft contains five custom screenshots in each of the medium and large Dynamic Island display sets.
- [App Review notes and reviewer account preparation](app-review.md).
- [Terms of Use and community rules](terms-draft.md). The owner approved version 1, a 13+ confirmation, Apple's standard app license, and a target of all available countries for the eventual public launch.
- [Privacy and encryption answers](privacy-answers.md), [age-rating assessment](review-assessment.md) and [moderation operations](moderation-operations.md).
- [Release build verification](build-verification.md), [simulated service and database results](backend-qa.md), [Xcode and browser test results](testing.md), and [native accessibility review](accessibility.md).

## Release sequence

1. **Hosted database verified.** On December 3, 2026, the three social migrations were applied to the existing FilmPulse Supabase project. All four functions passed hosted permission checks. [Database verification](backend-qa.md#hosted-database-status)
2. **Hosted app and API deployed.** On December 5, guest session and Home returned JSON; film search found *Parasite* (2019), user search returned HTTP 200 and a guest private-inbox request returned HTTP 401. Google sign-in reported unavailable in that check. On December 6, the website's root URL returned the FilmPulse app and a legacy `/social?view=search` link redirected to the root Search view. The support page uses `filmpulsesupport@icloud.com`, previously verified in the owner's monitored iCloud inbox. Further hosted authentication, moderation and shared-link checks remain. [Service setup](../../docs/filmpulse-social.md)
3. **Signed iPhone build.** FilmPulse 1.0 (3) was archived, signed and uploaded through the regular **App Store Connect** distribution method. App Store Connect showed it as **Testing** in FilmPulse Internal. The Release target uses `getfilmpulse.vercel.app` for its HTTPS API origin and Associated Domains. [Build verification](build-verification.md)
4. **Test the actual iPhone build.** The owner reported that profile-photo upload worked on the iPhone. Complete the remaining [device and provider checks](#device-and-provider-acceptance), confirm the installed build number and verify that the dedicated review account works unaided. [Apple’s internal testing instructions](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/)
5. **Finish App Store Connect as the publisher.** On December 3, the English (U.S.) subtitle, promotional text, description and keywords matched the prepared copy after reload. Media Manager showed five screenshots in each iPhone size, ordered Lineup, Reaction, Home, Film and Search. App Information confirmed Entertainment as the primary category and Social Networking as the secondary category. Apple showed a saved age rating of 13+ in 171 countries or regions. On December 6, App Store Connect listed ten saved data types, including Photos or Videos for app functionality linked to the user's identity. The photo tracking answer was set to no. The Publish button was enabled, and publishing the updated label remained pending. The public privacy and support URLs both returned HTTP 200 on December 6. The four App Review contact fields were saved on iOS version 1.0. On December 6, version 1.0 showed Prepare for Submission. The protected reviewer inbox was tested outside the owner’s Zunoy session. The private reviewer instructions were saved and verified after reload. Confirm review access on the candidate iPhone build, attach the chosen release build, then complete the remaining publisher decisions on content rights, export compliance, pricing, availability and release. Confirm applicable agreements, trader status and TMDB rights for the intended use. [FilmPulse version 1.0](https://appstoreconnect.apple.com/apps/6842702727/distribution/ios/version/inflight) · [TMDB API terms and attribution](https://developer.themoviedb.org/docs/faq) · [Apple trader requirements](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)
6. **Submit for review.** Check the support contact, reviewer access, URL reachability and signed build once more. Select the version and submit it for review. Apple controls the review and release timeline. An app preview video is optional. Only claim particular accessibility features on the product page after checking Apple's criteria across the app’s main tasks. [Apple submission instructions](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/) · [Accessibility Nutrition Labels](https://developer.apple.com/help/app-store-connect/manage-app-accessibility/overview-of-accessibility-nutrition-labels/)

## Device and provider acceptance

| Test on the hosted build | Expected result |
| --- | --- |
| Open a public Lineup as a guest from a link on the iPhone | iOS opens the intended native profile. Opening the link in a browser also shows the same Lineup. |
| Open Privacy from Welcome, then from Profile settings | Both open the full policy inside FilmPulse, and its text matches the public policy in App Store Connect. |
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
