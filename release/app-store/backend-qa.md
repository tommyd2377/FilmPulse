# Backend QA and release prerequisites

Date: 2026-12-03

## Results from local and mocked tests

- `npm run test:social`: 17 tests passed. Covers the local social fixture, public Lineup privacy, sign-in/reaction/follow/feed, moderation, private recommendations, mocked email OTP and Google/Apple authentication flows, hosted movie/TV parsing, association response, and pagination. The mock provider tests do not contact Supabase, Google, Apple, TMDB, or an email service.
- `npm run test:discovery`: 30 unit tests passed with synthetic data and mocked sources. This checks the older discovery implementation, not hosted social operations.
- All three social migrations (core social features, private recommendations and profile moderation) were applied to disposable PostgreSQL 17 clusters using private Unix sockets and no network listeners. Synthetic SQL checks covered service-only RPC permissions and RLS, guest profile privacy, credited feed, inbox isolation, comment and profile reporting, hiding and restoring content, blocked users, restricted-account writes, and deletion cascade. The clusters were stopped and removed. The temporary auth schema was a stand-in, not Supabase Auth.
- `test:discovery:db` was not run: it calls `prepareLocalDatabase()` and starts the Supabase local service stack. This suite depends on Supabase Auth and PostgREST in addition to PostgreSQL. It was not run as part of the isolated PostgreSQL checks, which do not exercise those services.
- Native source was checked against the API shape for session, authentication, private movie/TV recommendations, and deletion. This is source compatibility review, not device or hosted integration evidence.

The local demo uses synthetic accounts, a known demo code, and fixture catalog data; it is disabled in production mode. Local and mocked checks establish neither live delivery nor provider behavior.

## Hosted database status

On December 3, 2026, the existing FilmPulse project (`lteffhdulcjbpdwuwdpu`) resumed and reached `ACTIVE_HEALTHY`. Supabase recorded the three social migrations after the two existing discovery migrations, in this order.

| Hosted version | Migration |
| --- | --- |
| `20261203223400` | Core social features |
| `20261203223423` | Private recommendations |
| `20261203223432` | Profile moderation |

Hosted PostgreSQL confirmed all four functions in the `public` schema: `filmpulse_social(text,uuid,jsonb)`, `filmpulse_moderation(text,uuid,text)`, `filmpulse_recommendations(text,uuid,jsonb)` and `filmpulse_profile_reports(text,uuid,jsonb)`. Of the application roles, only `service_role` can execute them. The database owner (`postgres`) and platform administrator (`supabase_admin`) also have access. There is no `PUBLIC` execute grant. Neither `anon` nor `authenticated` has effective execute permission or access to the private schema. All 12 tables in `film_social` have row-level security enabled.

## Before a public release

1. Deploy the social web/API to a protected preview on the existing FilmPulse Vercel project, then verify the guest Lineup and sign-in-to-reaction flow against hosted Supabase. Validate cross-device session refresh, recommendations, blocking and account deletion using approved test accounts.
2. Configure a transactional email sender and include `{{ .Token }}` in both Supabase's Confirm sign up and Magic link or OTP templates. Test new and returning accounts, expired codes, and deletion confirmation on web and iPhone. Apple and Google need their provider configurations, registered callbacks, and real signed-device and browser tests. Google callback state preservation and Google/Apple account deletion remain unverified against the real providers.
3. Supply a reachable support contact and establish a staffed report-review and response process. The app supports comment and profile reports and user blocking; server-only SQL allows report triage and hiding or restoring comments and profiles. The small deterministic comment filter does not catch all abuse or understand context. There is no report-management UI or automatic alerting. Review appropriate user-generated-content safeguards and response times for distribution.
4. Finalize a release-specific privacy policy and App Store privacy disclosures, including data use, providers, retention and deletion, and support contact. The current privacy page describes product behavior but does not establish a complete release policy. Review the age rating and moderation procedures.
5. Confirm TMDB access rights and licensing for the intended commercial or noncommercial use, visible TMDB and JustWatch attribution, and the country scope of watch links (currently U.S.). Validate actual catalog availability and limits with approved live testing.
6. Plan production abuse protections and quotas: catalog caching and concurrency limits are per server process, not a distributed rate limiter; public catalog/search and sign-in request limits must be assessed in the hosting and Supabase configurations. Monitor reports and service usage without enabling unapproved live testing or spend.
7. Configure signing, entitlements, Associated Domains, the release API origin and association identifier; verify universal links, installation, gestures, and all account actions on a signed physical iPhone. Simulator and mocked tests do not replace this.

See [moderation-operations.md](moderation-operations.md) for the draft operator workflow.

Privacy review: own-profile responses suppress shared-taste overlap for both fixture and hosted paths. The full social suite passed 17 tests after the change. Isolated PostgreSQL verified that a hidden profile cannot add comments or queue recommendations while hidden, and recommendation sending works after restoration. An authenticated hidden profile returns a null public viewer and an accountRestricted flag, rather than a profile-creation prompt. Web and iPhone offer access to support, sign-out and deletion. Mocked session/sign-in and isolated SQL checks pass; actual hosted and signed-device behavior still needs verification. Visibility hiding is not an authentication ban.

## Guest identity and deletion check

A cold native-style guest invoked the actual local HTTP route in process with native-style requests for session, public Lineup, film and film search reads, then repeated the session read. All returned a null viewer, no session and no Set-Cookie header; repeated session responses matched, and no local social data file was created. The test then signed in a synthetic account, created activity, reports and a private recommendation, deleted it, and reread the durable fixture file. The synthetic account, sessions, comments, authored activity, recommendations and associated reports were removed, and surviving activity no longer retained its credit. A fixture-only orphan-cleanup defect found during this check was corrected. Hosted Postgres cascading relationships were separately checked locally, and hosted identity/provider deletion remains unverified live. This does not prove the installed iPhone or any hosted provider creates no other device identifier, logs or network records.

[Apple's account-sign-in guideline](https://developer.apple.com/app-store/review/guidelines/) requires in-app account deletion when account creation is supported and recommends login-free use where significant account features are absent; FilmPulse's signed-in social features should be assessed as a whole. Apple's [account-deletion guidance](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) also covers associated user-generated content. These local checks do not establish App Review approval or verify real Apple token revocation.

## Build 4 hosted migrations — December 6, 2026

The existing FilmPulse project applied `20261206182813_profile_bio` followed by `20261206182819_profile_terms_acceptance`. Those timestamps match the migration filenames in Git. A read-only metadata check confirmed the profile bio column and the acceptance table with row-level security enabled. All six public FilmPulse social functions allow the service role to execute them and deny execution to the anonymous and authenticated client roles.

## Build 5 hosted synthetic check — December 6, 2026

Read-only metadata confirmed row-level security on every `film_social` table and showed that anonymous and authenticated roles cannot execute the ten FilmPulse public functions. The service role can execute them. The account-owned tables use cascading foreign keys from the Auth user or profile. The applicable user-created triggers were inspected before the transaction.

One rolled-back transaction created two fresh synthetic identities and checked movie and TV Lineup entries, a reaction, comment, reports, follow and block, private recommendation, photo, terms acceptance, and a fake device registration. A guest profile read returned the synthetic Lineup with a null viewer. After checking the synthetic identities and ownership, deleting one synthetic Auth row removed its associated records, including the photo, acceptance and registration. An independent query after rollback found no synthetic records in the checked tables. No Auth admin API, provider sign-in, device delivery, or external message was used. The initial attempt failed on a SQL variable-name ambiguity before inserting rows, and a separate query confirmed the synthetic identities were absent before the corrected transaction.

This database check does not verify the installed app's deletion flow, Auth provider reauthentication, Apple token revocation, or external provider retention.
