# Moderation operations draft

This procedure covers report handling for the initial release. The hosted workflow still needs verification. The app's automatic screen is intentionally narrow; human review is still required. Only an authorized operator may use the restricted database functions. Never expose service credentials to a client.

1. Tom checks the comment and profile report queues daily and promptly investigates urgent safety reports. He handles emailed appeals at filmpulsesupport@icloud.com. When a support or appeal case closes, record its closure date and 90-day deletion date in the private case record. During the daily check, delete due correspondence unless it is needed for an ongoing dispute or legal obligation. Recheck held cases when that reason ends. This procedure covers support correspondence in the operator's control. Verify provider backup and log retention separately. The queues currently require a manual check. Confirm an access method and backup coverage before launch.
2. An authorized operator can inspect up to 100 open reports per queue using the restricted database connection:

   ```sql
   select public.filmpulse_moderation('reports', null, 'open');
   select public.filmpulse_profile_reports('list', null, '{"status":"open"}'::jsonb);
   ```

3. Review the context and community standards, record the decision and time in the operator's approved incident record, and protect personal data. Contact the support channel or escalate urgent threats according to the owner's policy. Reports may be abusive, mistaken or duplicated; do not automatically treat an allegation as established fact.
4. To hide a confirmed objectionable comment and its associated activity, use its `commentId`; to undo the decision, replace `hide` with `restore`:

   ```sql
   select public.filmpulse_moderation('hide', '<comment-uuid>'::uuid);
   ```

5. To hide a reported profile from profile/search, attributed activity, film reactions/comments and private recommendations, use the queue's `targetId`. To undo, replace `hide` with `restore`:

   ```sql
   select public.filmpulse_profile_reports('hide', null, jsonb_build_object('targetId', '<profile-user-uuid>'));
   ```

   Hiding is a visibility action, not an account ban or deletion. A hidden user may still authenticate, but social comments and new recommendations are rejected while hidden. The app provides a restricted-account state with settings, support, sign-out and deletion; verify these paths in the actual hosted and signed-device build before relying on them. The owner must establish any additional account-enforcement procedure. Hiding or restoring resolves that target's outstanding profile reports. Confirm the behavior in the intended hosted environment before relying on it.
6. If no visibility action is appropriate, update a report to `reviewed` or `resolved` using its `reportId`; comment reports use their `commentId`:

   ```sql
   select public.filmpulse_profile_reports('status', null, jsonb_build_object('reportId', '<report-uuid>', 'status', 'reviewed'));
   select public.filmpulse_moderation('status', '<comment-uuid>'::uuid, 'reviewed');
   ```

The queues return at most 100 items per status, ordered by most recent. To avoid older reports being missed, clear or change status as reports are processed and check all relevant statuses. Document how emailed appeals are reviewed and how content or profiles are restored before launch. No live operator action has been performed as part of local testing.
