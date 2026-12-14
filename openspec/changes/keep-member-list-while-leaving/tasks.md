## 1. Member list while another page loads

- [ ] 1.1 In `client/src/routes/_organizer/members/index.tsx`, read `sections` and `deleted` from the pending address while its pathname is `/members` and from the shown address otherwise, as design decision 1 describes
- [ ] 1.2 Add an integration test to `members.integration.test.tsx` that opens page 2 of a section with 30 members, chooses "Gatherings" in the header while `GET /api/gatherings` is held, and checks the pressed chip, the names on page 2, the visible count, the status region and the current page of the paging, as "Filtered page while another page loads" describes. Release the held request in `finally`, then check that the gathering list is shown
- [ ] 1.3 Add an integration test for "Alert while another page loads" in the same way
- [ ] 1.4 Keep the tests "opens the disclosure when the address chooses a chip later", "adds up two chips chosen while the session reloads" and "opens with "No section" chosen from a link" passing

## 2. Reload from the navigation

- [ ] 2.1 Replace `shouldReload: false` with the rule of design decision 2, so that "Members" in the header on the open member list loads the members again and a chip change loads nothing
- [ ] 2.2 Add integration tests for "Members on the open member list", "Members on a filtered member list" and "Chip loads nothing" that count the requests `GET /api/members` and `GET /api/sections` the mock server receives

## 3. Tests of the section filter

- [ ] 3.1 Make the test "adds up two chips chosen while the session reloads" release its held session request in `finally` or with `onTestFinished`, so a failed assertion ends the test at once
- [ ] 3.2 Check that the tests "opens the disclosure when the address chooses a chip later" and "adds up two chips chosen while the session reloads" cover the scenarios "Later address chooses a chip" and "Two chips while the session check runs", and extend them where a step of the scenario is missing

## 4. Other pages with a filter in the address

- [ ] 4.1 Check the invite page, the page for a new gathering and the line-up page with a held loader of a target page. Give a page whose search value changes while the target loads the fix of task 1.1 and a test, and leave the others unchanged
