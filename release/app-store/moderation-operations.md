# Moderation operations draft

This is an operator procedure to prepare before public release, not evidence that a moderator is staffed or that a hosted environment has been configured. The app's automatic screen is intentionally narrow; human review is still required. Only an authorized operator may use the restricted database functions. Never expose service credentials to a client.

1. The owner designates a responsible moderator, a backup, a support contact, coverage and response target. Check both queues at the agreed frequency and promptly investigate urgent safety reports. No alerting or automatic review is currently implemented.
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

The queues return at most 100 items per status, ordered by most recent. To avoid older reports being missed, clear or change status as reports are processed and check all relevant statuses. Define a documented appeal and restoration process before launch. No live operator action has been performed as part of local testing.
