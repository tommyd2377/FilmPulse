# App Review information

## Notes for the reviewer

FilmPulse is a social movie app for iPhone. Tap **Explore films** on the welcome screen to browse as a guest. You can search for a movie, open its detail page, or open someone’s shared Lineup. A Lineup is a ranked list of up to ten favorite films.

To test the social features, use the review account and sign-in instructions in the private App Review Information fields. Open a movie and tap **Rate**, then **Two Thumbs Up**. If you started as a guest, the app prompts you to sign in and resumes the reaction. Use **Profile → Edit lineup** to reorder favorites.

To edit your profile, open **Profile → Settings → Edit profile**. You can change your name, username or profile picture. Choose a picture in the system photo picker to display it on your public profile.

Open **Search → Users** to find the companion review profile. The companion follows the review account so it appears under **Recommend to a follower** on a film. **Profile → Recommendations** displays private recommendations that someone has sent to the review account.

On a film’s **Comment Board**, a comment’s menu offers reporting. Another person’s profile menu offers reporting and blocking. **Profile → Settings** contains support, privacy, and account deletion. Deletion requests fresh confirmation using the sign-in method associated with the account.

## Publisher preparation

- These notes describe the Settings update. If testing TestFlight build 3, the photo picker is still on the profile avatar, and the name and username editor is available in the newer source build. Verify which build is attached before saving the notes.
- Populate the private sign-in fields with access to a dedicated reviewer account on the actual review backend. For the email-code flow, provide an independently accessible, reviewer-only inbox or another supported sign-in path the reviewer can complete unaided. A code from a previous login will expire. Keep live credentials out of this repository.
- For build 3, prepare a dedicated Zunoy Real email inbox with one assigned recipient and a token-protected, read-only inbox feed. Create a separate review-only FilmPulse profile through normal email signup. Check from a signed-out browser that the bare feed URL does not disclose messages, then verify the protected reader link and a second fresh FilmPulse sign-in. Share the protected reader link only in the private App Review notes. This setup remains to be completed and tested. [Zunoy inbox and feed instructions](https://www.zunoy.com/blogs/sandbox/whats-new-in-zunoy-sandbox)
- Prepare a second synthetic profile that follows the first, a Lineup with several films, a visible non-abusive comment, and one private recommendation in the first account's inbox. Add that companion's username and its actual HTTPS Lineup link to the reviewer notes. Verify the link from a signed phone.
- Use separate disposable accounts to test deletion before review. Recheck that the primary reviewer can still sign in from a fresh install and that their account will stay available during review. The local demo credentials only work against the Mac fixture service.
- Enter the responsible person's real name, monitored email address and phone number in App Store Connect's private review-contact fields. No personal Apple or Google account credentials are needed by the reviewer.

Apple requires reviewers to be able to use the account features and reach the backend throughout review. [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#app-completeness)
