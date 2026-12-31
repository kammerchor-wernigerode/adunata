# Tasks

## 1. Dialog "Invite asked members again?"

- [x] 1.1 Let `client/src/routes/_organizer/projects/-components/MailDialog.tsx` take a list in place of the names and a disabled button to send, without a change for its three uses. Their existing tests pass unchanged.
- [x] 1.2 Add the title and the text with its forms to `server/locales/en.ftl` and `server/locales/de.ftl` as the specs quote them, and the notice for a send that invites nobody. Reuse `asked-invite-again`, `asked-declines`, `invitations-sent` and `overview-remind-back`. Test the text for 0, 1 and several members in both languages.
- [x] 1.3 Open the dialog from "Invite again" in `ProjectAsked.tsx`, rendered beside the section in each of its states. Test the listed members with their declines, the missing inactive member, the number that follows the ticks, the disabled button without a tick, all ticks after opening again and the unchanged list after a new read behind the dialog.
- [x] 1.4 Send exactly the ticked members through `POST /api/projects/{id}/invitations` and show the notice once the asked members have loaded again. Test the body of the request, the notice with its focus and a count of the server that is lower than the ticks, also 0.
- [x] 1.5 Keep the dialog with its ticks after a failed send and read the page again, except after status 404 and 401. Test status 500, `noOpenGathering`, a deleted project, a lost answer and a section that is gone behind the dialog.
- [x] 1.6 Test the focus and the closing before, during and after a failed send, the locked checkboxes during the send, the button that stays locked after leaving the page during the send, and the main heading with the focus when the button is gone.
- [x] 1.7 Let the list scroll inside the dialog. Test in the browser in `client/e2e/` that the buttons stay in view with 60 members at 1280 × 800 px and 390 × 844 px, that the last checkbox is visible once it has the focus, that long names fit at 320 px and at 390 px with text at 200 %, and that the dialog is accessible in the light and the dark colour scheme.
- [x] 1.8 Test the whole way in the browser: clear the tick of one of three asked members, send, and find one new mail in Mailpit for each of the two others and none for the third.

## 2. Removal of the page

- [x] 2.1 Remove "Invite members" in both forms and its sentence from `ProjectLineUp.tsx`. Adapt the tests of the order of the actions, and test that a project without a gathering shows neither the button nor the sentence.
- [x] 2.2 Replace the page in `client/src/routes/_organizer/projects/$projectId/invite/` with the redirect. Test the address with and without `?step=check`, a project without a gathering that takes responses, going back and an unknown project.
- [x] 2.3 Remove what only the page used, as `design.md` lists it under "What goes from the shared code", and the texts that no code names any more from both catalogs. A search for `inviteFlow`, `sentInvitations`, `reinvitable` and `project-invite-check` in `client/src` and `server/locales` finds nothing.
- [x] 2.4 Remove the tests of the page and its rows in the shared tests, such as `jumps.integration.test.tsx`, `goneRecords.integration.test.tsx`, `lastState.integration.test.tsx`, `Breadcrumbs.integration.test.tsx`, `frames.integration.test.tsx` and `client/e2e/frame.e2e.ts`. Keep each case for gatherings. Test for a gathering that a reload keeps a removed tick while the session storage refuses to write, unless a test does already.
- [x] 2.5 Run `python3 dev/comments.py --update`, so that `dev/comments-baseline.json` no longer names the removed file, and verify that `python3 dev/comments.py` passes.

## 3. Documentation

- [x] 3.1 Remove the marker of sent invitations from the tables "Browser" and "Periods" in `docs/operating/personal-data.md` and keep the row about the state of the history. Verify that the file names no marker for sent invitations.
- [x] 3.2 Update "Shortlist" in `docs/arc42/12-glossary.md` as `design.md` says. `python3 dev/markdown_links.py` prints nothing.
