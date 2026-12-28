# Tasks

## 1. Focus on the main area

- [ ] 1.1 Let `focusRestsOn` in `client/src/hooks/useFocusAfterSave.ts` return false for a focused `main`, and let `useFocusAfterSave` blur a focused `main` when `busy` changes from false to true but not when the hook mounts busy, as design.md describes. Verify that the existing focus tests of the client pass unchanged
- [ ] 1.2 Test the saves in `client/src/routes/_organizer/members/members.integration.test.tsx` with a held answer: a press on the skip link during a save that fails with 500 and during one refused with 422 leaves the focus on the main area. Verify that both tests fail on their focus assertion without 1.1
- [ ] 1.3 Test the retries of the list of members in the same file with a held answer: a press on the skip link during the load leaves the focus on the main area after a failure and after a success. Test in `client/src/routes/_organizer/projects/projects.integration.test.tsx` the same for a retry of the section "Line-up" after which only the asked members fail again. Verify that the tests fail on their focus assertion without 1.1
- [ ] 1.4 Test in `members.integration.test.tsx` a main area that had the focus before the press: press the skip link, then dispatch a click on the button that does not move the focus, such as `fireEvent.click`. After a failed save "Save" has the focus, and after a successful retry the main heading has it. Verify that both tests fail when the blur of 1.1 is removed and the changed check stays
