# Tasks

## 1. One mechanism

- [x] 1.1 Add the request function beside `client/src/api/checkedAnswer.ts`, set it as `override.mutator` in `client/orval.config.ts` and regenerate with `pnpm run generate`. Verify with tests that it reports a write and a direct read answered 401, and reports neither a GET with a `signal` nor `POST /api/sessions`, and with `pnpm run check:generated`
- [x] 1.2 Extend `client/src/app/expiredSession.ts` to the one mechanism of the design, fed by the watcher and the request function, and let `useSignOut` use its clearing. Verify with integration tests for several 401 answers with one history entry, for a request before the press and for 401 answers after a sign-out
- [x] 1.3 Remove navigation, clearing and checks of the session from the forms of a project, a member, a section, a gathering and the settings, from `useSubmission`, `useInvitationSend`, `useOverviewDownload`, `ChoiceStep` and the page of an invitation, and delete `client/src/lib/session.ts`. Verify that `/sign-in` is named as a target only by the mechanism, the route guard and `NotFound`, and that integration tests show the sign-in page and no alert at the control for each of them
- [x] 1.4 Add the regression test for #730: a settings save refused with 422, once with `locked` and once with `unconfirmed`, whose second read answers 401 opens the sign-in page and clears the stored choice and its search. Verify that it fails without the mechanism
- [x] 1.5 Adapt the tests in `invite.integration.test.tsx`, `join-check.integration.test.tsx`, `invitation-actions.integration.test.tsx`, `invitation.integration.test.tsx` and `overview.integration.test.tsx` whose scenarios this change modifies. Verify that `pnpm run test:integration` passes
- [x] 1.6 Update section 5 of `docs/arc42/` and the rule about state with personal data in section 8 as the design says. Verify that `python3 dev/markdown_links.py` prints nothing

## 2. Remembered page

- [x] 2.1 Add the store for the address in `client/src/access/` with the check of an address, and reset it in `client/src/testing/stores.ts`. Verify with tests for each value of "Stored address of another site", for a refused storage and for clearing seen by another tab
- [x] 2.2 Remember the address in the mechanism and in the route guard, open it in `ConfirmSignIn` and clear it after use and at a sign-out. Verify with integration tests for the scenarios of "Page that opens after signing in", "Limits of the remembered address" and "End of the remembered address"
- [x] 2.3 Add an end-to-end test that ends the session on a page, opens the sign-in link in a second tab of the same browser and lands on that page. Verify that it passes
- [x] 2.4 Add the row to the table in section 8 of `docs/arc42/` and name the address and its period in the tables "Browser" and "Periods" of `docs/operating/personal-data.md`. Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Warning on the sign-in page

- [x] 3.1 Add the text "Your last change is not saved.", in German "Deine letzte Änderung ist nicht gespeichert.", to both catalogs and show the warning in `RequestSignIn` as the design says. Verify with integration tests for both sentences, for a write that answers after a load, for the focus and the description of the field, and for no warning without a session, after a sign-out and after a new sign-in
- [x] 3.2 Check the sign-in page with both sentences at 320 px and 1280 px, in both colour schemes and in German. Verify that nothing overflows and that the accessibility check of the sign-in tests reports no violation
