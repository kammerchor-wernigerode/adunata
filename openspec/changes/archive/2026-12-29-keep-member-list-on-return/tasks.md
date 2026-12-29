# Tasks

The tests go into `client/src/routes/_organizer/members/members.integration.test.tsx` unless a task names another file. The scenarios are in `specs/member-roster/spec.md` of this change.

## 1. State of the list in the store

- [x] 1.1 Add `client/src/roster/memberListStore.ts` with search, filter, page and chips in memory, the reset and the search parameters of the way back. Reset it in `reloadStores` of `client/src/testing/stores.ts`. Verify with `pnpm run lint` and `pnpm run build` in `client/`.
- [x] 1.2 Let the member list read and write the store instead of its `useState` for search, filter and page, and return to page 1 when the chips of the address differ from those of the store. Verify that the existing tests of the member list pass unchanged and that a new test passes for "Back in the browser", for "Back to an entry with other chips", for "Chip disappears with its last member" and for "Chip appears again".
- [x] 1.3 Show the last page that exists when the kept page lies behind the end. Keep that page once the list is loaded. Verify with tests for "Deletion empties the last page", "Save shortens the filtered list" and "List grows again".

## 2. Ways back

- [x] 2.1 Carry the chips on "Cancel", "Save" and the deletion in `MemberForm.tsx` and on both ways of `$memberId/index.tsx` for a member who does not exist. Verify with tests for "Cancel", "Save", "Deletion", "Form of a new member", "Return after a failed load" and "Member gone before the form opens", and that the tests of "Back after deleting a member" still pass.
- [x] 2.2 Carry the chips on the link "Members" in `client/src/app/Breadcrumbs.tsx`. Verify with a test for "Link in the breadcrumbs" and that `client/src/app/Breadcrumbs.integration.test.tsx` still passes.
- [x] 2.3 Verify with a test for "Search kept over a form" that the search term is in no address, no state of the history and no storage of the browser.

## 3. Start again and end of the state

- [x] 3.1 Reset the store on a plain click on "Members" in `client/src/app/OrganizerNavigation.tsx`. Verify with tests for "From the form of a member", "From the open member list" and "Other tab".
- [x] 3.2 Reset the store in `client/src/router.ts` once a page outside the members is shown. Verify with tests for "Form opened by its address", "Other page in between", "Link to members without a section" and "Next organizer in the same tab", the last one for sign-out and for an answer with status 401.
- [x] 3.3 Extend the test that keeps chips, page and count while another page loads by a search and the filter "Show". Verify that it passes.
