# Tasks

## 1. Clean the address

- [x] 1.1 In `client/src/routes/_organizer/members/index.tsx`, share the navigation of `changeSections` and add the effect that removes `none` from the address once the chip "No section" is gone, as design.md describes. Verify with the tests of group 2 and with the existing tests of `members.integration.test.tsx`.
- [x] 1.2 In the same effect, keep `none` while the last reload of the members or sections has failed, as design.md describes. Verify with the test of 2.6.
- [x] 1.3 In `client/src/app/OrganizerMenu.tsx`, ignore a navigation that keeps the path and the entry of the history, as design.md describes. Verify with the test of 2.7 and with `pnpm run e2e navigation`.
- [ ] 1.4 In the same file, close the dialog when a navigation that was still loading as it opened arrives with another address, as design.md describes. Verify with the test of 2.8.

## 2. Regression tests

Add the tests to `client/src/routes/_organizer/members/members.integration.test.tsx` and reuse its helpers, such as `deleteOnlyMemberWithoutSectionOnPage2`, `counted` and `settled`. The tests of 2.1 to 2.3 fail on an assertion without the change of 1.1.

- [x] 2.1 Test the open list: "Chip disappears on the open list" and "Chip appears again on the open list", with the address, the page, the number of history entries, the focus and the number of requests. Verify that the test passes.
- [x] 2.2 Test "Load fails after the chip disappeared". Verify that the test passes.
- [x] 2.3 Test the return from the form: "Deletion with only this chip on" with the alert and its focus, "Section assigned with only this chip on" and "Chip appears again after the return". Verify that the tests pass.
- [x] 2.4 Test "Link while every member has a section" and "Other page loads meanwhile". Verify that the tests pass and that the second one fails when the effect does not wait for the router.
- [x] 2.5 Test "Reload brings the chip on the way back". Verify that the test passes and that it fails when the effect does not wait for the queries.
- [x] 2.6 Test "Reload fails on the way back". Verify that the test passes and that it fails without the change of 1.2.
- [x] 2.7 Test "Page cleans its address behind the dialog" with the focus. Verify that the test passes and that it fails without the change of 1.3.
- [ ] 2.8 Test "Dialog opened while the list with the chosen chip loads". Verify that the test passes and that it fails without the change of 1.4.
