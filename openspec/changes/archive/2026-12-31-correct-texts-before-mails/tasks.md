# Tasks

## 1. Number of mails in the question before a cancellation

- [x] 1.1 Let `client/src/components/DestructiveQuestion.tsx` take a late description as `design.md` describes. Verify with tests in `DestructiveQuestion.integration.test.tsx` that it shows the late text, that it can end up without a description, and that a result for an earlier opening or after the confirmation changes nothing. The existing test "keeps the text it opened with and takes the new one with the next opening" passes unchanged.
- [x] 1.2 Let `CancelGathering.tsx` request the overview when its question opens and remove the prop `mails` and its source in `InvitationActions.tsx`. Verify with a regression test in `invitation-actions.integration.test.tsx` for the scenario "Members notified since the page loaded": the page has loaded 0, the request of the question is held with `heldRequest`, the general sentence shows, and after the answer the question names 12 members. The test fails on an assertion without the change.
- [x] 1.3 Cover the remaining scenarios of the two requirements about the number of mails in `invitation-actions.integration.test.tsx`, and adapt the tests there that expect the number at once or expect the general sentence to stay after the overview arrived. Verify that these tests pass.
- [x] 1.4 Adapt the case "the cancellation" of "warning about the last state after an action that changes the shown rows" in `client/src/app/lastState.integration.test.tsx`, because the held overview now gets the request of the question first. Verify that it still waits for the load that follows the cancellation, and that `overview.integration.test.tsx` and `loading.integration.test.tsx` of the gathering pass.
- [x] 1.5 Update the row that names `DestructiveQuestion` in `docs/arc42/08-cross-cutting-concepts.md` as the section arc42 of `design.md` says. Verify that it matches the code and that `python3 dev/markdown_links.py` prints nothing.
- [x] 1.6 Keep the general sentence in `CancelGathering.tsx` when an answer with status 200 holds no number. Verify with a case for an empty answer in the test "keeps the general sentence when the request of the question ..." of `invitation-actions.integration.test.tsx`, which fails on an assertion without the check.

## 2. Text about asked members in the step "Check"

- [x] 2.1 Change the second sentence of both plural forms of `project-invite-check-asked` in `server/locales/en.ftl` to "An old link stops working then." and in `server/locales/de.ftl` to "Ein alter Link funktioniert dann nicht mehr.". Verify with the tests in `client/src/routes/_organizer/projects/$projectId/invite/invite.integration.test.tsx`, which quote the new text in both languages.
