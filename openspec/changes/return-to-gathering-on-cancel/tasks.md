# Tasks

## 1. Target of "Cancel"

- [x] 1.1 Add one test to the block "gathering form" in `client/src/routes/_organizer/gatherings/gatherings.integration.test.tsx` that opens `/gatherings/1/edit`, changes the title, presses "Cancel" and expects the path `/gatherings/1` and no request that changes data. Verify that it fails on the assertion of the path before task 1.2.
- [x] 1.2 Let "Cancel" in `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx` open the page of the gathering when the prop `gathering` is set, and keep both targets of a new gathering. Verify that the test of task 1.1 passes, as well as the existing tests of "Cancel" in `gatherings.integration.test.tsx`, `projects-field.integration.test.tsx` and `client/src/routes/_organizer/projects/projects.integration.test.tsx`.
