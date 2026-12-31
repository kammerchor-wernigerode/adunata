# Tasks

## 1. Refuse the grant of a former organizer

- [x] 1.1 In `server/access/application/src/roles.rs`, let `grant_role` hold the member, then the role of the acting organizer with `hold_role`, and refuse with a new variant of `GrantRefusal` before every other refusal if the role is gone. Verify with a unit test next to the existing ones that a grant by a member without the role, to an active, an inactive and an unknown member, gets this refusal, stores no role and commits nothing. Adapt the expected journal of `an_unknown_and_an_inactive_member_get_no_role` to the added lock and keep its other assertions.
- [x] 1.2 In `server/access/adapters/src/organizers.rs`, answer the new refusal with status 401 without a body. Verify with the tests of group 2.

## 2. Prove it against concurrent requests

Each test starts the grant with the session of the acting organizer while a transaction that takes the role is open, waits with `until_requests_wait` and then ends that transaction. It asserts the status of the grant and who holds the role.

- [x] 2.1 In `server/src/sign_in_mails.rs`, add the regression test for the scenario "Own role during a revocation" with a real revocation that waits for a sign-in mail in delivery. Verify that it fails on an assertion without the change of group 1 and passes with it.
- [x] 2.2 In `server/src/members.rs`, cover the scenarios "Role for another member during a revocation", "Revocation that fails" and "Grant by an organizer who keeps the role". Verify that the tests pass.
- [x] 2.3 In `server/src/members.rs`, cover the scenarios "Acting organizer deactivated" and "Acting organizer deleted", each with a grant to oneself and to another member. Verify that the tests pass.
- [x] 2.4 In `server/src/members.rs`, add a test for the order of locks: a transaction holds the role of the acting organizer, a repeated grant to a member who already holds the role waits for it, a deactivation of that member then waits too, and the transaction ends. The member has to hold the role before, because a deactivation locks the roles only then. Verify that both requests succeed, that the member is inactive without the role, and that the test fails on an assertion when `grant_role` takes the role before the member.

## 3. Document the order of locks

- [x] 3.1 Update the paragraph "A member stands first" under "Concurrency" in `docs/arc42/08-cross-cutting-concepts.md` as the section arc42 of `design.md` says. Verify that the paragraph matches the order of calls in `grant_role`.
- [x] 3.2 Name the test of task 2.4 in the scenario "Order of locks" and the test of task 2.1 in the scenario "Simultaneous changes" in `docs/arc42/10-quality-requirements.md`. Verify that the names match the tests and that `python3 dev/markdown_links.py` prints nothing.
- [x] 3.3 Add the waiting grant to the risk about a silent mail server in `docs/arc42/11-risks-and-technical-debt.md` as the section arc42 of `design.md` says. Verify that it matches the risks in `design.md`.
