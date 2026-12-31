# Tasks

## 1. Send and mark on the server

- [x] 1.1 Move the rule that finds the gatherings a mail would name to a member out of `ask` in `server/participation/application/src/projects.rs` into one function, without a change of behavior. The existing tests of the invitation pass unchanged.
- [x] 1.2 Add `takenOffEverywhere` to the read of the shortlist with that function, in the use case and in `server/participation/adapters/src/shortlists.rs`. Test in `server/src/shortlists.rs` a member taken off all, off some, a new gathering afterwards, no gathering and only a cancelled one.
- [x] 1.3 Add the use case that asks only members who are still shortlisted under the lock of the project, and `POST /api/projects/{id}/shortlist/invitations` with its description. Test the send, a member added, taken out, asked and put into the line-up meanwhile, an inactive member and one taken off every gathering, each refusal, and that a failure in the middle changes nothing.
- [x] 1.4 Test two sends at the same moment and a send against a removal at the same moment with the helper `at_the_same_moment`, and that one mail at most goes to the member.
- [x] 1.5 Generate `client/openapi.json` and the API client anew and verify that the client has the new function and the new key.
- [x] 1.6 Update level 3 of Participation in `docs/arc42/05-building-block-view.md` and "Shortlist" in `docs/arc42/12-glossary.md` as `design.md` says. `python3 dev/markdown_links.py` prints nothing.

## 2. Button, mark and dialog on the page of a project

- [x] 2.1 Separate the dialog in `client/src/routes/_organizer/projects/-components/MailLineUp.tsx` from its button, without a change of behavior. The existing tests of "Notify line-up" and "Remind line-up" pass unchanged.
- [x] 2.2 Add the texts to `server/locales/en.ftl` and `server/locales/de.ftl` as the specs quote them, with forms for one member and one gathering. Reuse `project-invite-disabled`, `invitations-sent`, `notify-show-names` and `overview-remind-back`. Test every form in both languages.
- [x] 2.3 Show the mark of a member who is taken off every gathering in `ShortlistNames.tsx`. Test it alone and together with "Inactive".
- [x] 2.4 Add the button to the box in `ProjectShortlist.tsx`. Test the count, no recipient, the disabled state with its description, a begun gathering and gatherings that fail to load.
- [x] 2.5 Add the dialog outside the box, with recipients and text fixed when it opens. Test the names, the content of the request after the shortlist changed behind the dialog, the focus and the closing before and during the send, and the focus when the page loads again without the button.
- [x] 2.6 Show the notice once shortlist and asked members have loaded. Test the notice with its focus, the sections behind it and the count 0.
- [x] 2.7 Read the page again after a failed send, except after status 404 and 401, and keep the dialog with its error. Test a lost answer of a send that took effect with "Back" and with a second press, a lost request, status 500, a refusal and a deleted project.

## 3. Whole way in the browser

- [x] 3.1 Extend `client/e2e/shortlist.e2e.ts` with a test that sends the invitations from the shortlist, finds the mails in Mailpit and the members under "Asked". Check there that the box and the dialog fit at 320 px and at 390 px with text at 200 % with a long name of the project and are accessible in the light and the dark colour scheme.
