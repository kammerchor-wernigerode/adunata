# Tasks

## 1. Clean the address

- [ ] 1.1 In `client/src/routes/_organizer/members/index.tsx`, share the navigation of `changeSections` and add the effect that removes `none` from the address once the chip "No section" is gone, as design.md describes. Verify with the tests of group 2 and with the existing tests of `members.integration.test.tsx`.

## 2. Regression tests

Add the tests to `client/src/routes/_organizer/members/members.integration.test.tsx` and reuse its helpers, such as `deleteOnlyMemberWithoutSectionOnPage2`, `counted` and `settled`. The tests of 2.1 to 2.3 fail on an assertion without the change of 1.1.

- [ ] 2.1 Test the open list: "Chip disappears on the open list" and "Chip appears again on the open list", with the address, the page, the number of history entries, the focus and the number of requests. Verify that the test passes.
- [ ] 2.2 Test "Load fails after the chip disappeared". Verify that the test passes.
- [ ] 2.3 Test the return from the form: "Deletion with only this chip on" with the alert and its focus, "Section assigned with only this chip on" and "Chip appears again after the return". Verify that the tests pass.
- [ ] 2.4 Test "Link while every member has a section" and "Other page loads meanwhile". Verify that the tests pass and that the second one fails when the effect does not wait for the router.
- [ ] 2.5 Test that Back to an entry with `none` waits for the reload before the cleaning, as design.md describes. Verify that the test passes and that it fails when the effect does not wait for the queries.
