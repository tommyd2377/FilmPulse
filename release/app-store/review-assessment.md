# Age-rating and moderation assessment (draft)

Source review updated December 6, 2026, for the build 5 source. This is preparation for the owner, not a completed App Store Connect questionnaire or an Apple approval. Recheck the actual release and Apple's current questions before submission.

## Questionnaire evidence

| Capability | Evidence and proposed assessment |
| --- | --- |
| User-generated content | **Yes.** Signed-in users can post public film and TV comments, reactions, names and Lineups, and share activity. |
| Social media | **Yes.** Follows, activity feeds, comments and reactions fit Apple's social-feed definition. Apple's current standard rating table lists social media at 13+; Apple determines the final and regional ratings from all answers. |
| Social media disabled for users under 13 | **No qualifying implementation verified.** The owner chose 13+ and account creation asks users to confirm they are at least 13. No declared-age-range check or age-appropriate UGC gating is implemented. Do not select this option without implementing and validating Apple's stated requirements. |
| Messaging and chat | **Review as present.** Users post comments on public film boards; Apple explicitly includes public posting in this descriptor. Private recommendations send a title to a follower, without free-form text, and are another direct interaction. Confirm classification against the current questionnaire. |
| Unrestricted web access | **Review on the actual build.** Apple's descriptor concerns freely navigating arbitrary webpages within the app. The native source has no general-purpose address entry or embedded web browser. Film trailer, watch, support and privacy links open system destinations; Google sign-in uses a system authentication session. Confirm classification on the signed build and review linked sites and videos. |
| Advertising | **None identified in the native app.** The reviewed source and Xcode target do not include an advertising SDK or ad placements. Film trailer and watch links lead to external destinations that may display their own content. Recheck the final build and integrations. |
| Shared location; dating | **Not identified** in the current app. Reconfirm final product and integrations. |
| Parental controls; age assurance | **Not implemented** in current app source. The 13+ account checkbox is self-attestation and is not a verified age-assurance mechanism. |
| Mature content and frequencies | **Owner review required.** TMDB search excludes records marked `adult`, and catalog parsers reject records marked adult, but this is not an age rating or guarantee that titles, posters, synopses, trailers, or external destinations are suitable for minors. Do not infer all content frequencies are absent from this filter. Review actual content and destinations before answering. |

Apple's [age-rating definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions) define the descriptors above. Its [social-media questionnaire update](https://developer.apple.com/news/?id=tlur8uvi) says these answers are required for submissions. New [shared-location and dating descriptors](https://developer.apple.com/news/?id=yxkh08us) also require review.

## Moderation and reviewer evidence

Apple's [Guideline 1.2](https://developer.apple.com/app-store/review/guidelines/) calls for objectionable-content filtering, reporting and timely response, blocking, and published contact information. Current source has a narrow deterministic text filter for comments, profile names, usernames and bios, in-app comment and profile reporting, user blocking, and service-role-only SQL for report triage and comment/profile hide/restore. Profile photos are made visible after upload without an identified image-screening step. Local fixture tests and an isolated PostgreSQL check verify some pathways; they do not prove that the hosted moderation operation works. Tom has confirmed he will check reports daily and handle emailed appeals.

Before review, verify actual hosted reports and hide/block behavior and determine how uploaded profile photos will be screened. The text filter cannot catch all abusive content. Document community standards and escalation/response targets, complete the operator procedure in [moderation-operations.md](moderation-operations.md), and verify review coverage. Profile hiding is not an account ban. The owner's intended daily checks and the local tests do not establish that hosted moderation has been verified or that Apple will approve it.

For App Review, provide a working test account and access instructions only after the hosted service is approved and configured. Include steps to find a comment, report it, block a user, and request account deletion; ensure test content and data are synthetic. The owner should review the final listing, privacy policy, test access and support details before submission.
