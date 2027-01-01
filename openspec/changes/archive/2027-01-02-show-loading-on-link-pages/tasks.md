# Tasks

Tests of the times hold the request with `heldRequest` and move the time with `stopClock`. None of them sleeps.

## 1. Wait and response page

- [x] 1.1 Add the hook for the wait of a page behind a link and let `PageSkeleton` leave the focus alone for these pages. Verify through the integration tests of 1.3.
- [x] 1.2 Add the skeleton of the response page with `data-part` markers on skeleton and content. Verify in `client/e2e/loading.e2e.ts` with `expectShapeKept` at 1280 px and 390 px, for a gathering without further lines and for one with a description, a calendar and attendees.
- [x] 1.3 Render the response page once per secret and show its wait. Verify with integration tests in `invitation.integration.test.tsx` for an answer within the second with the header in place, the skeleton with its announcement after it, its shortest time before data, before status 500 and before status 404, a failure within the second and the focus.
- [x] 1.4 Cover another link in the same tab with integration tests: the first page leaves at once, the region of the announcement empties, the second clock runs, a late answer to the first link shows nothing, the notice of a failed first link leaves and a return shows the held data. Verify that the existing tests in "switching links in one tab" pass unchanged.
- [x] 1.5 Extend the test "sends the secret only in the Authorization header" so that the skeleton appears in it. Verify that it finds the secret in no request address, no storage and no console message.
- [x] 1.6 Start a new second for another link that opens before the first page appeared. Verify with an integration test of the router in `client/src/app/routerClock.integration.test.ts`.

## 2. Page behind a link to a project

- [x] 2.1 Add the skeleton of the page with `data-part` markers, sharing the parts of a gathering with the skeleton of the response page. Verify in `client/e2e/loading.e2e.ts` with `expectShapeKept` at 1280 px and 390 px for title and span, and in an integration test that it holds three cards and writes no record to the local storage.
- [x] 2.2 Render the page once per secret and show its wait with the legal links. Verify with integration tests in `project.integration.test.tsx` for the skeleton after the second, the legal links within the second, after it and after a late project, a failure that does not wait for them and another link in the same tab.

## 3. Moved gathering

- [x] 3.1 Make the request for the project part of the load of the response page and finish the wait there before the change of the page. Verify with integration tests for both answers within the second, a slow project, the answer 404 under a standing skeleton, the shortest time of the skeleton and "Try again" that leads to the project. In each of them the main area is never empty after a skeleton. Verify that the existing tests of the old link pass unchanged.
- [x] 3.2 Carry the announcement of the skeleton to the page of the project, show no second skeleton when a shown gathering moves, and show the error page when its link stops working and the project fails. Verify with one integration test each in `invitation.integration.test.tsx`.
- [x] 3.3 Describe the wait of the pages behind a link in section 8 of `docs/arc42/`, as the design names it. Verify that `python3 dev/markdown_links.py` prints nothing.

## 4. Look of both pages

- [x] 4.1 Look at both skeletons and the pages that replace them at 390 px and 1280 px, in light and dark and with reduced motion. Verify that the word "Loading …" covers no bar and that the cards reach the edge of a narrow screen like those of the page.
