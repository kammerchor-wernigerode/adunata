# Tasks

## 1. Preferences of the device

- [x] 1.1 Move `pastYearsStorage.ts` to one persisted store per key with `browserStorage` and `followOtherTabs`, hand the store to `PastYears` instead of the key and add the stores to `client/src/testing/stores.ts`. Verify with the existing tests of the years and new tests for both scenarios of "Open years across tabs and without storage" in `gatherings.integration.test.tsx`
- [x] 1.2 Move `staffingStorage.ts` to a persisted store, use it in `Staffing.tsx` and add it to `client/src/testing/stores.ts`. Verify with the existing tests and new tests for both scenarios of "Fold of the staffing block across tabs and without storage" in `overview.integration.test.tsx`
- [x] 1.3 Move `lineUpStorage.ts` to a persisted store, use it in `ProjectLineUp.tsx`, add it to `client/src/testing/stores.ts` and remove `forgetLineUpOpenInMemory`. Adjust the tests as the design says. Verify with them and a new test for the scenario "Group opened in another tab" in `projects.integration.test.tsx`
- [x] 1.4 Name the language in `client/src/l10n/bundle.ts` as the exception to the rule for a preference of the device in the section "State of the client" of `docs/arc42/08-cross-cutting-concepts.md`. Verify by reading the section and with `python3 dev/markdown_links.py`, which prints nothing

## 2. State of an invitation

- [x] 2.1 Move `sentInvitations.ts` to a persisted store in the session storage, use it in the invitation to a project, add it to `client/src/testing/stores.ts` and remove `forgetSentInMemory`. Verify with the existing tests in `invite.integration.test.tsx` of the project and `jumps.integration.test.tsx`
- [x] 2.2 Move `storedChoices.ts` to one persisted store in the session storage, use it in `useChoice.ts`, add it to `client/src/testing/stores.ts` and remove `forgetChoicesInMemory`. Verify with the existing tests, including the fallback to the history entry, and a new test in `storedChoices.test.ts` that a refused write of one entry drops the older choice of that entry and keeps the stored choice of another entry on a reload

## 3. End of the session

- [x] 3.1 Clear the stored choices in `useSignOut.ts` after a successful sign-out, in `expiredSession.ts` on every answer with status 401 that it sees, in each form whose save answers 401 and in the step "Choice" when a preselection answers 401, and let a preselection that is still loading tick nobody afterwards. Verify with tests for the scenarios of "Stored choice ends with the session", where the first two sign in again and go back without a second render
- [x] 3.2 Replace the entry about state kept by hand in `docs/arc42/11-risks-and-technical-debt.md` with one entry and its mitigation for each problem that the design names as still open, and name the stored choices as the exception to the rule about older forms in the section "State of the client" of `docs/arc42/08-cross-cutting-concepts.md`. Verify by reading both and with `python3 dev/markdown_links.py`, which prints nothing

## 4. Integration

- [x] 4.1 Verify that `useSyncExternalStore`, `sessionStorage.` and `localStorage.` appear neither in the five modules nor in the components and hooks that use them, except where `storedChoices.ts` removes the keys of the old form, that no `forget…InMemory` function is left in `client/src/`, and that `client/e2e/invitation.e2e.ts` still passes, which removes the key of the staffing block from the storage and relies on a load of the page afterwards
