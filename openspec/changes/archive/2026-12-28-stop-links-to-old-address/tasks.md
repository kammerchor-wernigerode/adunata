# Tasks

Every scenario of the delta specs is an acceptance criterion. Tests go where the rule lives and follow the section "Tests" of `AGENTS.md`.

## 1. Sign-in links in Access

- [x] 1.1 Add the query that counts the unused and unexpired sign-in links of a member, and react to the new event with `delete_unused_links_of`. Test that sessions and used links stay.

## 2. Personal links in Participation

- [x] 2.1 Add the domain rule that says from invitation, link to a project, old links and state of the newest mail which links stop and which of them count, and the method on `LineUp` that stops only old links. Unit tests cover sent, failed, waiting, no mail, cancelled gathering with a waiting mail, revoked link, old link and ended project.
- [x] 2.2 Add the lookups for the invitations and the project links of one member, and the read of the newest mails after a lock on the waiting messages of the member.
- [x] 2.3 Add the use case that stops the links and, when asked, sends the new mails through the existing senders. It takes every lock in the order of design.md before the first mail. Test each refusal to send and the order of the locks with the journal of the mocks.
- [x] 2.4 Add the query for the number with the same rule.

## 3. Address change in Roster and the route

- [x] 3.1 Add the event `AddressChanged` with the decision, raised only when the address differs ignoring case, and the port for the number. Unit tests cover the name alone, case alone and a new address.
- [x] 3.2 Refuse a change without a decision when the number is above 0, after every other refusal, and announce the events in the order of design.md. Wire Access, Participation and the port in `server/src/roster.rs`.
- [x] 3.3 Add `newLinks` and the answer 409 to `PUT /api/members/{id}` and regenerate the client with the command that `CONTRIBUTING.md` names.
- [x] 3.4 Cover the scenarios of the four delta specs in the integration tests of `server/src/`, among them the rollback, the delivery in flight and a resend that runs at the same time as the change and ends without a deadlock.

## 4. Dialog in the form of a member

- [x] 4.1 Read the briefs that the local instructions name for forms, if they exist. Add the texts of the dialog to `server/locales/en.ftl` and `server/locales/de.ftl` as the spec quotes them.
- [x] 4.2 Add the dialog next to `MemberForm.tsx` and open it on 409. The save with a decision goes on as every save, including the change of the role after it.
- [x] 4.3 Test in `members.integration.test.tsx` the dialog with its number, each choice, "Cancel" with kept values and focus, the failure, the refused field and the save without a dialog.
- [x] 4.4 Add one end-to-end test that changes an address with "Save and send new links" and opens the old and the new link, and check the dialog at 390 px with text at 200 %.

## 5. Documentation

- [x] 5.1 Update `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/10-quality-requirements.md` and `docs/arc42/11-risks-and-technical-debt.md` as design.md says.
- [x] 5.2 Say in `docs/operating/personal-data.md`, next to how long links stay, that a change of the mail address ends the links that went to the old address and keeps the sessions. Run `python3 dev/markdown_links.py`.
