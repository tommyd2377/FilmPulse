# Privacy answers for the iPhone release

Working answers for the account holder, based on the native client, social service, database and bundled privacy manifest. Verify them against actual hosting, email, authentication and support operations before publishing the label. The public-facing text lives at `/social/privacy`.

| App Store Connect data category | What FilmPulse uses | Linked to identity | Purpose |
| --- | --- | --- | --- |
| Name, Email Address | Display name, authentication and delivery of one-time codes | Yes | App functionality |
| User ID | Account identifier and handle associating activity with a profile. A former username is reserved for its owner for seven days. Its reservation record remains until that username is chosen again or the account is deleted. | Yes | App functionality, product personalization |
| Device ID | Optional Apple Push Notification service device token, associated with the signed-in account when private recommendation notifications are enabled | Yes | App functionality |
| Contacts | The social graph people create by following FilmPulse profiles. The app does not import the iPhone address book. | Yes | App functionality, product personalization |
| Other User Content | Optional public profile bios, public Lineups, comments and film selections. Bios are used for profile display. | Yes | App functionality, product personalization |
| Photos or Videos | An optional photo selected by the user and displayed on their public profile | Yes | App functionality |
| Emails or Text Messages | Private recommendations, including the title, sender, recipient and optional note | Yes | App functionality |
| Product Interaction | Saved reactions and Lineup changes used for activity, shared picks, and Friends’ Picks | Yes | App functionality, product personalization |
| Customer Support | Reports tied to a signed-in user and related support correspondence | Yes | App functionality |
| Search History | Film and TV searches go through the service to TMDB. Results are cached by query and account holders can search while signed in. | Yes, conservative pending review of provider logs | App functionality |

The local iOS source includes no ad SDK, IDFA collection, or cross-app tracking. The proposed tracking answer is **No** for every row. Recommendation notifications are optional and use an APNs device token. The app associates the token with the account to deliver a generic alert, and removes its registration when notifications are turned off in FilmPulse, the user signs out, or the account is deleted. Apple delivers the notifications. The Apple privacy manifest declares the app-container use of UserDefaults (`CA92.1`). Device-local appearance preferences and Keychain session storage do not by themselves add a data collection category. [Apple privacy definitions](https://developer.apple.com/app-store/app-privacy-details/)

On December 6, App Store Connect showed 11 saved data types. Device ID was saved as linked to the user, used for app functionality, and not used for tracking. Photos or Videos was saved as linked and used for app functionality. The listed privacy URL was `https://getfilmpulse.vercel.app/social/privacy`. The Publish control remained available, and publication was not verified. Review and publish the complete label when ready. A bundled privacy manifest does not publish the App Store listing.

The public privacy page contained all 15 paragraphs in the shared policy, and the FilmPulse 1.0 (5) archive's bundled policy and privacy manifest matched the current source files byte for byte. Confirm any additional collection by the configured push, hosting and authentication services before publication.

Before approval, confirm the operator, monitored support address, countries served, support and backup retention, and vendor practices. Check whether hosting or authentication logs store query strings, account-linked IP addresses, device identifiers, or diagnostic data, and how they are used. Reconcile any additional data with both the manifest and the App Store label. Check that the public policy accurately describes any retention after account deletion and the data protections in the service agreements. [Apple privacy review guidelines](https://developer.apple.com/app-store/review/guidelines/#privacy)

## Encryption

The native target uses Apple's URLSession/TLS, Keychain, AuthenticationServices, secure random generator, and CryptoKit SHA-256 for authentication. It bundles no separate encryption library. The Release Info.plist declares `ITSAppUsesNonExemptEncryption = NO` for this implementation. Review the final signed binary if dependencies or cryptography change. Apple lists OS-only encryption as requiring no encryption documentation in App Store Connect. [Apple encryption reference](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)
