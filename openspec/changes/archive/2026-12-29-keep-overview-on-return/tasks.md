# Tasks

The tests go into `client/src/routes/_organizer/gatherings/$gatheringId/overview.integration.test.tsx`. The scenarios are in `specs/responses/spec.md` of this change.

## 1. State of the overview in the store

- [x] 1.1 Add `client/src/participation/overviewStore.ts` with the id of the gathering, the criteria, the state of "More filters", the sorting and the grouping in memory, and move the types of these fields there from `rows.ts`. Reset the store in `reloadStores` of `client/src/testing/stores.ts`. Verify with `pnpm run lint` and `pnpm run build` in `client/`.
- [x] 1.2 Let `Overview.tsx` read and write the store instead of its `useState` for these fields, with the defaults when the store holds another gathering. Verify that the existing tests of the overview pass unchanged and that new tests pass for "Breadcrumbs of an invitation", "Back in the browser", "Cancel in the form of the gathering", "Save in the form of the gathering", "Member taken off the gathering", "Members invited", "Line-up of the gathering", "Line-up of a project" and "More filters in a narrow container". Scenarios that differ only in the way back share one parameterized test.
- [x] 1.3 Write the available sections back into the store once the overview is loaded. Drop "No section" as well while no section exists. Verify with tests for "Section deleted", "Last section deleted" and "Chip appears again".

## 2. End of the state

- [x] 2.1 Reset the store in the listener on `onResolved` in `client/src/router.ts` unless the shown page belongs to its gathering. Verify with tests for "Opened from the gathering list", "Opened from the page of a project", "Another gathering", "Reload" and "Next organizer in the same tab", the last one for sign-out and for an answer with status 401.
- [x] 2.2 Verify with a test for "Search kept over an invitation" that the search term is in no address, no state of the history and no storage of the browser.
