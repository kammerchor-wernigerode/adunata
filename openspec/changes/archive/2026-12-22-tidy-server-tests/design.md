# Design

## Context

See [proposal.md](proposal.md) for the motivation. The code differs from issue #345 in one point. `server/src/members.rs` and `server/src/gatherings.rs` no longer hold a copy of the lock helper. They call `database::testing::until_a_request_waits`, which waits for one request and gives up after 500 tries of 10 ms. Two copies remain that take a count: `until_requests_wait` in `server/src/sections.rs` with 500 tries and the method `wait_for_lock_waits` in `server/src/project_links.rs` with 1000 tries.

Shared test helpers of a module live in a module `testing` behind `#[cfg(test)]`, as in `server/src/database.rs`, `server/src/access.rs` and `server/src/invitations.rs`. The helpers for Mailpit in `server/src/mail.rs` are private to the tests of that file.

`delete` in `server/src/sections.rs` takes the advisory lock of the order first, then the row of the section with `FOR UPDATE`, then the members of the section.

## Goals / Non-Goals

**Goals:**

- Each test named in the issue fails when the rule it names breaks.
- Each shared helper exists once.

**Non-Goals:**

- A change of behavior of the server.
- A move of tests towards the levels of the [testing concept](../../../../docs/arc42/08-cross-cutting-concepts.md#testing). The migration of each context does that.
- Other tests of the server than the ones the issue names and the two of decision 10.

## Decisions

No decision of this change needs a record under [ADR 0029](../../../../docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md), because all of them are about tests, which are no architecture. The change affects no section of `docs/arc42/`.

### 1. One lock helper that takes a count

`database::testing::until_requests_wait(pool, count)` waits until at least `count` connections to the database of the test wait for a lock, with 1000 tries of 10 ms. `until_a_request_waits`, the copy in `sections.rs` and the method in `project_links.rs` go and their callers pass the count. The longer budget costs time only when a test fails. A wrapper for the count 1 was the smaller diff. It would keep two names for one thing, which the issue set out to end.

### 2. Mail helpers move to `mail::testing`

`setting_port`, `smtp`, `delivery`, `unique_token`, whose token now ends with a delimiter so that no token is the start of another, and the readers `mailpit_message`, `mailpit_get` and `mailpit_raw` move from the private test module of `mail.rs` into a module `mail::testing` behind `#[cfg(test)]`. The tests of `mail.rs` import them from there. The readers `mailpit_count` and `mailpit_headers` stay private, because only `mail.rs` uses them. The helper `deliver` in `gatherings.rs` builds no delivery of its own any more and uses the one of `mail::testing`, because a second test needs it too. The test `mail_survives_the_deletion_and_is_sent` gives its gathering a title with a unique token, finds the message in Mailpit by that token and asserts the rows of the outbox as before, and of the message the recipient, the subject and a `text/calendar` part that holds `STATUS:CANCELLED`. The other option was a second set of helpers in `gatherings.rs`, which is the duplication the issue names.

### 3. Tests for a section under deletion

Each test makes the deletion wait inside its transaction. It holds a member of the section with `FOR NO KEY UPDATE`, as `delete_while_another_section_takes_its_members` does, so that the deletion owns the row of the section and waits for the member.

|Test|Second request during the deletion|Expected|
|-|-|-|
|Change of a member into the section|`PUT` of a member with the section|Waits, then status 422|
|Save of the same section|`PUT` of the section|Deletion 204, save 404|

A test proves the lock only if it fails without it, so the tests ran once without the `FOR UPDATE` statement. Both fail without it and so prove the lock on the row. The change of the member no longer waits, so that test fails through the panic of the lock helper after its budget and reaches no assertion. The save of the section ends in a deadlock with status 500. A third test for a second deletion of the same section passed without the statement, because the advisory lock of the order already makes the second deletion wait. It could fail on no lock, and `delete_an_unknown_section` already pins the status 404, so the change holds no such test.

### 4. `delete` answers `true` after the deletion

The check under the lock returns `false` for a missing section. After it the function deletes and returns `Ok(true)` without reading the number of rows. The signature stays, so the handler does not change. The value holds only while the deletion owns the row, and the two tests of decision 3 fail when it no longer does.

### 5. Members: valid helper and named cases

`deactivated` sets `active: false` and `organizer: false`. The lock test keeps its loop and iterates over pairs of a name and a removal. Every assertion of the loop carries the name. Two tests would repeat thirty lines for one differing value.

### 6. Doc comment of `delete_guarded`

The last sentence changes to say that a writer that references the member once the `DELETE` holds the row waits for it and fails its foreign key after the commit, and that a writer that takes its key-share lock while the `DELETE` still waits makes the `DELETE` wait for that writer too. The comment states a fact about locks that neither a name nor a type can carry, so it stays a comment. It stays one line. The numbers of `server/src/gatherings.rs`, `server/src/members.rs` and `server/src/project_links.rs` in `dev/comments-baseline.json` each fall by one. One doc comment goes with its helper in `project_links.rs`. `gatherings.rs` and `members.rs` each held one line less than their number allowed.

### 7. Project links: assertions that can fail

- The test of the reminded members compares the answer of the asked list with the empty list, because both reminded members are in the line-up and no asked members.
- `reminder_to_chosen_members_who_are_no_recipients_reminds_nobody` keeps its last step, because that step shows that the setup holds a member who can be reminded. Without it the count 0 would also pass with a broken setup. The test gets the name `chosen_members_who_are_no_recipients_get_no_reminder_while_a_recipient_does`.
- `join_with_a_last_day_before_today` uses a last day of yesterday. A new test `join_with_a_last_day_of_today` uses today and expects the member of the line-up at the gathering and `fromLineUp` of 1. Together they pin `gatherings.last_day >= $2` in `invitations::place_line_ups` and `$3 >= $4` in `Outcome::read` of `gatherings.rs`.
- `project_of_the_old_link_counts_only_with_an_asked_member` stays as it is. A new test `save_after_the_project_of_the_old_link_changed_without_an_asked_member` covers the scenario "Project of the old link without an asked member" of the capability `projects`. Every invited member accepted, the gathering of the other project moves after the check, and the save with the confirmation of the check answers status 200 and stores both projects. The save would change the state that the last comparison of the old test needs, so it is a test of its own.

### 8. Rules for tests in `AGENTS.md`

A section "Tests" in `AGENTS.md` holds six rules: a visible reason for every test, more than the happy path, a regression test for a bug fix, a failure by assertion, a state instead of a time and reduced motion for the end-to-end tests. It links to the testing concept for what each level proves and copies none of it, so it has no rule about the level of a test. The rule about time names three cases that have no other way. A shared helper polls a state without a signal. That is the lock helper of decision 1 for PostgreSQL and `client/e2e/mailpit.ts` for a mail that arrives in Mailpit. The lock test of decision 5 proves that a request does not wait and sets an upper limit for it. The test `stop_during_a_request` in `server/src/serving.rs` needs a request in flight, which has no signal either, so it waits a short time before it stops the server and sets an upper limit for the stop.

### 9. Reduced motion for every end-to-end test

`use.contextOptions.reducedMotion` in `client/playwright.config.ts` is `'reduce'`. This is the form that Playwright documents. The two tests that switched it themselves follow. `foldTrigger.ts` no longer names the setting. `invitation.e2e.ts` no longer switches it on and off and checks at the first opening of the account menu that no animation runs. No test of an animation exists today. The check in `invitation.e2e.ts` is the only test of the scenario "Reduced motion" of the capability `user-interface`, so it has to fail once without the setting. It does, because the menu then reports the animation `enter`.

### 10. Two sleeps become waits for a lock

`cancellation_waits_for_an_invitation_in_progress` in `server/src/invitations.rs` and `join_waits_for_an_invitation_in_progress` in `server/src/projects.rs` each sleep 200 ms until a request waits for a lock. They call the helper of decision 1 instead, so that the code follows the rule of decision 8 on the day the rule lands.

## Risks / Trade-offs

- [The boundary tests run across midnight and see two different days] → The other tests that use `api::testing::day` share this limit. The change adds no new mechanism for it.
- [Issue #239 changes the same files] → The change that merges second rebases.
