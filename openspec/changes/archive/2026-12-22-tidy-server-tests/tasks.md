# Tasks

## 1. Lock helper

- [x] 1.1 Replace `until_a_request_waits` in `database::testing` with `until_requests_wait(pool, count)` and a budget of 1000 tries, pass the count at every caller in `members.rs`, `gatherings.rs`, `projects.rs` and `responses.rs` and verify that the tests of these modules pass
- [x] 1.2 Remove `until_requests_wait` from `sections.rs` and `wait_for_lock_waits` from `project_links.rs`, call the shared helper instead and verify that a search for `pg_stat_activity` in `server/src` finds one place
- [x] 1.3 Replace the sleep of 200 ms in `cancellation_waits_for_an_invitation_in_progress` and in `join_waits_for_an_invitation_in_progress` with `until_requests_wait` and verify that both tests pass

## 2. Mail test of the deletion

- [x] 2.1 Move `setting_port`, `smtp`, `delivery`, `unique_token`, `mailpit_message`, `mailpit_get` and `mailpit_raw` into `mail::testing`, import them in the tests of `mail.rs` and verify that the tests of `mail.rs` pass
- [x] 2.2 Build `deliver` in the tests of `gatherings.rs` on `mail::testing`, let `mail_survives_the_deletion_and_is_sent` deliver with `mail::testing` and assert the recipient, the subject and a `text/calendar` part with `STATUS:CANCELLED` of the message in Mailpit and verify that the test fails when the expected subject is changed and passes again after

## 3. Members

- [x] 3.1 Set `organizer: false` in the helper `deactivated` and verify that the tests of `members.rs` pass
- [x] 3.2 Give each case of `removing_an_organizer_ignores_key_share_locks_on_the_organizers` a name in every assertion and verify that a forced failure prints the name of the case
- [x] 3.3 Rewrite the last sentence of the doc comment of `delete_guarded` as decision 6 of the design says, update `dev/comments-baseline.json` and verify that `python3 dev/comments.py` passes

## 4. Sections

- [x] 4.1 Add the two tests of decision 3 of the design and verify that they pass
- [x] 4.2 Remove the `FOR UPDATE` statement of `delete` once, run the tests, put the statement back and verify that each test failed without it
- [x] 4.3 Return `Ok(true)` after the deletion in `delete` without reading the number of rows and verify that the tests of `sections.rs` pass

## 5. Project links

- [x] 5.1 Compare the asked list with the empty list in the test of the reminded members and verify that the test passes
- [x] 5.2 Rename `reminder_to_chosen_members_who_are_no_recipients_reminds_nobody` to `chosen_members_who_are_no_recipients_get_no_reminder_while_a_recipient_does` and verify that the test passes under the new name
- [x] 5.3 Use a last day of yesterday in `join_with_a_last_day_before_today`, add `join_with_a_last_day_of_today` and verify that the new test fails when `>=` becomes `>` in `place_line_ups` or in `Outcome::read`
- [x] 5.4 Add `save_after_the_project_of_the_old_link_changed_without_an_asked_member` with the move, the save and the status 200 of decision 7 of the design and verify that the test passes

## 6. Rules for tests

- [x] 6.1 Add the section "Tests" to `AGENTS.md` as decision 8 of the design says and verify that `python3 dev/markdown_links.py` prints nothing
- [x] 6.2 Set `contextOptions: { reducedMotion: 'reduce' }` in `client/playwright.config.ts`, adapt `foldTrigger.ts` and `invitation.e2e.ts` as decision 9 of the design says and verify that `pnpm run e2e` passes
- [x] 6.3 Remove the setting once, run `invitation.e2e.ts` and verify that its check of reduced motion fails without it, or report that it cannot fail
- [x] 6.4 Remove the rule about the level of a test from the section "Tests" of `AGENTS.md`, name `stop_during_a_request` as the third case of the rule about time and verify that `python3 dev/markdown_links.py` prints nothing

## 7. Checks

- [x] 7.1 Run `factory/checks.sh` in the root of the checkout and verify that it ends with status 0
