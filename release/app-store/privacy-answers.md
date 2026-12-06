# Privacy answers for the iPhone release

Working answers for the account holder, based on the native client, social service, database and bundled privacy manifest. Verify them against actual hosting, email, authentication and support operations before publishing the label. The public-facing text lives at `/social/privacy`.

| App Store Connect data category | What FilmPulse uses | Linked to identity | Purpose |
| --- | --- | --- | --- |
| Name, Email Address | Display name, authentication and delivery of one-time codes | Yes | App functionality |
| User ID | Account identifier and handle associating activity with a profile | Yes | App functionality, product personalization |
| Contacts | The social graph people create by following FilmPulse profiles. The app does not import the iPhone address book. | Yes | App functionality, product personalization |
| Other User Content | Optional public profile bios, public Lineups, comments and film selections. Bios are used for profile display. | Yes | App functionality, product personalization |
| Photos or Videos | An optional photo selected by the user and displayed on their public profile | Yes | App functionality |
| Emails or Text Messages | Private recommendations that include the title, sender and recipient | Yes | App functionality |
| Product Interaction | Saved reactions and Lineup changes used for activity, shared picks, and Friends’ Picks | Yes | App functionality, product personalization |
| Customer Support | Reports tied to a signed-in user and related support correspondence | Yes | App functionality |
| Search History | Film and TV searches go through the service to TMDB. Results are cached by query and account holders can search while signed in. | Yes, conservative pending review of provider logs | App functionality |

The local iOS source includes no ad SDK, IDFA collection, or cross-app tracking. The proposed tracking answer is **No** for every row. There is no push registration in this release. The Apple privacy manifest declares the app-container use of UserDefaults (`CA92.1`). Device-local appearance preferences and Keychain session storage do not by themselves add a data collection category. [Apple privacy definitions](https://developer.apple.com/app-store/app-privacy-details/)

Before approval, confirm the operator, monitored support address, countries served, support and backup retention, and vendor practices. Check whether hosting or authentication logs store query strings, account-linked IP addresses, device identifiers, or diagnostic data, and how they are used. Reconcile any additional data with both the manifest and the App Store label. Check that the public policy accurately describes any retention after account deletion and the data protections in the service agreements. [Apple privacy review guidelines](https://developer.apple.com/app-store/review/guidelines/#privacy)

## Encryption

The native target uses Apple's URLSession/TLS, Keychain, AuthenticationServices, secure random generator, and CryptoKit SHA-256 for authentication. It bundles no separate encryption library. The Release Info.plist declares `ITSAppUsesNonExemptEncryption = NO` for this implementation. Review the final signed binary if dependencies or cryptography change. Apple lists OS-only encryption as requiring no encryption documentation in App Store Connect. [Apple encryption reference](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/)
