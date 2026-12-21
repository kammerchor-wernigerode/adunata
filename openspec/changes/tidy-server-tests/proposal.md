# Proposal

## Why

Several tests of the server miss what they are there to prove, and one test helper exists in three copies. A later change can then break a rule without a failing test. The migration to the [target architecture](../../../docs/arc42/11-risks-and-technical-debt.md#state-of-the-migration) moves this code into new crates and relies on these tests to show a mistake, so they get tidied first. Issue #345 lists the findings.

## What Changes

- One helper in `database::testing` waits until a given number of requests wait for a lock. It replaces `until_a_request_waits` in `server/src/database.rs`, `until_requests_wait` in `server/src/sections.rs` and `wait_for_lock_waits` in `server/src/project_links.rs`. It has the longest of their budgets.
- The test `mail_survives_the_deletion_and_is_sent` in `server/src/gatherings.rs` uses the delivery helper of `server/src/mail.rs` and asserts what Mailpit received.
- The doc comment of `delete_guarded` in `server/src/members.rs` says which writer waits for the `DELETE` and which writer the `DELETE` waits for.
- The test helper `deactivated` in `server/src/members.rs` no longer builds a state that `validate` refuses.
- The test `removing_an_organizer_ignores_key_share_locks_on_the_organizers` names the case that failed.
- Two new tests in `server/src/sections.rs` prove the lock on the row of a section during its deletion.
- `delete` in `server/src/sections.rs` no longer computes a value that is always true.
- Five tests in `server/src/project_links.rs` prove what their names and their scenarios say: the reminded members that the asked list leaves out, the reminder to chosen members, the last day of the join at its boundary and the save after the project of the old link changed.
- Two tests in `server/src/invitations.rs` and `server/src/projects.rs` wait for a lock through that helper instead of sleeping.
- A new section "Tests" in `AGENTS.md` holds the rules for tests, so that the tests of the migration follow them from the start.
- The end-to-end tests run with reduced motion, which `client/playwright.config.ts` sets for all of them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change sets `skip_specs: true`, because no behavior of the server changes.

## Impact

- Test code in `server/src/database.rs`, `server/src/sections.rs`, `server/src/project_links.rs`, `server/src/gatherings.rs`, `server/src/members.rs`, `server/src/projects.rs`, `server/src/responses.rs`, `server/src/invitations.rs` and `server/src/mail.rs`.
- Production code in two places, without a change of behavior: the return value of `delete` in `server/src/sections.rs` and the doc comment of `delete_guarded` in `server/src/members.rs`.
- `dev/comments-baseline.json`, `AGENTS.md`, `client/playwright.config.ts`, `client/e2e/foldTrigger.ts` and `client/e2e/invitation.e2e.ts`.
- No change to the API, the database schema, the code of the client or the dependencies.
- Issue #345 names #239 as a dependency, because #239 changes the same modules and is open. This change goes first, because the migration waits for it, so #239 rebases.
