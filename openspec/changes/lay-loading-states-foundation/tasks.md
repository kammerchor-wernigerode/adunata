# Tasks

Tests of the timing hold the request with `heldRequest` from `client/src/testing/heldRequest.ts` and move a fake clock. They never sleep. Scenario names refer to the specs of this change. Existing tests that look for the only `role="status"` or that expect the error page after a failed reload change with the task that breaks them.

## 1. Queries and their state

- [x] 1.1 Add the shared query function in `client/src/api/`, set it as `override.query.queryOptions` in `client/orval.config.ts` and regenerate with `pnpm run generate`. Verify with tests that 500, 403 and 422 reject and keep earlier data, that 200, 401 and 404 resolve and that a 401 still opens the sign-in page, and with `pnpm run check:generated`.
- [x] 1.2 Set `retry`, `retryOnMount`, `networkMode` and `refetchOnReconnect` in `client/src/lib/queryClient.ts`. Let the request for the legal links repeat. Verify with tests for "No answer" and "Device offline" on a page that exists today and for "Legal links without an answer".
- [x] 1.3 Add the type `Source` with its reader in `client/src/lib/` and replace `dataOf(query.data)` in every component and `dataOf(answer)` in every loader as the design says. Verify with unit tests for each row of the table in the design, and with a test that the form of a member keeps its input and offers another attempt when the sections fail on the first load. Test "List of projects fails once" for the form of a gathering and for the choice of members too.
- [x] 1.4 Verify "List with an alert" and "Shown page fails later" with tests, and change the existing test in `Breadcrumbs.integration.test.tsx` for the latter.
- [x] 1.5 Describe the state of a source of data in section 8 of arc42, link it from "State of the client" and name the shared query function in section 5. Verify with `python3 dev/markdown_links.py` and `python3 dev/structure.py`.

## 2. Clock, loader and router

- [x] 2.1 Add the clock and the function that loads critical and secondary data in `client/src/lib/`. Verify with tests with a fake clock that a critical failure rejects while a secondary request is held, that the wait ends at 1 second after the press and not later, that a secondary failure does not reject and that a press during the wait starts the second again.
- [x] 2.2 Set the options of the router from the design and start the clock on a change of the path. Verify with tests for "Pointer rests on a link", "Press while the data load", "Request before the press failed", "Notice starts a second navigation" and "Pressed page leads to another page", and with a test that a second visit to a page renders its content.
- [x] 2.3 Change the retry of `RouteError` as the design says. Verify with tests for "Retry of the page", and that good data of another query stay in the cache. Test "Second retry of the page" and "Legal links failed too" as well.
- [x] 2.4 Replace the loader of `$gatheringId/route.tsx` by `loadGathering` in the five pages below it. Verify with the existing tests of these pages, and with a test per page that an unknown gathering still leads to the gathering list.
- [x] 2.5 Let the check of a known session hold a navigation only until 1 second after the press. Verify with tests for "Check of the session is slow", "Slow check of the session fails" and "Late redirect during a slow check".
- [x] 2.6 Put the newest data back after a failed preload and keep the alerts of the open page with the hook `useFailedToLoad`. Verify with tests for "Request before the press for data that failed" and "Retry of a list", and with unit tests for a value that was saved while the preload ran and for a reload that replaced the preload.
- [x] 2.7 Lead from the page to invite members to a project to the page of the project when its gatherings first answer after a failure and none takes responses. Verify with a test for that retry, with one that a link pressed during the retry leads to its own page and with one that a later reload keeps the step "Check".
- [x] 2.8 Keep a page that shows when its address is opened again and the session or its critical data fail. Verify with tests for "Slow check fails on a page with a notice" and "Address that shows is opened again" for a gathering and for a project.
- [x] 2.9 Keep a saved value and an open form through a request that a link sent before the press. Verify with tests for "Session ended before the press", "Press on the same page with another search" and "Save while the request runs", and with unit tests for data that a save outdates while the request runs.
- [x] 2.10 End the retry of the error page without its load when another page was opened meanwhile. Verify with a test for "Another page during a retry".

## 3. Skeleton, area and announcements

- [x] 3.1 Add `skeleton` with the command line tool of shadcn, its token, its pulse, the word for reduced motion and the look under forced colours, and the texts "Loading …", "The page is loading.", "Part of the page is still loading." and "Everything is loaded." in `server/locales/en.ftl` and `de.ftl`. Verify with end-to-end tests for "Skeleton that appears later", "Reduced motion" and "Forced colours".
- [x] 3.2 Add the store of the remembered shape and reset it in `client/src/testing/stores.ts`. Verify with tests for "Nothing personal", for "Project of a cancelled gathering" and for an invalid record.
- [x] 3.3 Add the region in `RootLayout` and the module that decides its text, and empty it on `RouteError`, `NotFound` and `InvalidLink`. Verify with tests for every scenario of the two requirements on announcements, and that the region is the same element before and after a change from the narrow frame to the wide one.
- [x] 3.4 Add the area on top of `LoadFailed` and `useRetry`. Verify with tests for "Answer right after the skeleton appeared", "Skeleton after the content", "Retry runs", "Retry works", "Retry fails", "Name before the text" and "Area failed before the page appeared".
- [x] 3.5 Move the focus to the main area when the skeleton of a page appears, with the function behind the skip link, and let `useBreadcrumbs` treat a pending page as not shown. Verify with tests for "Pressed link is gone", for a pressed link that stays, such as one in the sidebar, for the first page of a visit and for "Skeleton of a page".
- [x] 3.6 Add "Skeleton" and "Area of a page" to the glossary in section 12 of arc42. Verify with `python3 dev/markdown_links.py`.
- [x] 3.7 Show the failure of the line-up on the page of an invitation and of the gatherings on the page of a member in a project in the section that needs them. Verify with tests for "Area that only some records have" on both pages and with one for "Section that needs its own data".

## 4. Page of one gathering

- [x] 4.1 Give the page its loader with the gathering as critical and the secondary data of the design, and its skeleton as pending component. Verify with tests for "Everything arrives in time", "Requests start together", "Gathering fails while the responses load", "Head is missing" and "Data that the gathering does not need".
- [x] 4.2 Turn the responses into an area with the skeleton in the order of the spec and write the remembered shape. Verify with tests for "Only the gathering is there", "Overview answers with an error" for status 500 and for no answer, "Responses load again", "Sections known", "First visit" and the two scenarios in `responses`.
- [x] 4.3 Turn the content of the section of the invitations into an area with its own data, also for a gathering in a project with `TakenOutList`. Verify with tests for "Gathering in a project", "Only the responses fail", "Only the invitations fail" and "Both fail", and that the notices after a navigation still take the focus.
- [x] 4.4 Show the section to delete the gathering from the start, with the bar and the two sentences, and stop the queries of a deleted gathering. Verify with tests for "Delete while the responses load", "Delete after the responses failed", "Cancelled gathering", "Responses answer after the deletion", "Members or sections fail after the deletion" and "Responses are gone while the deletion shows its sign".
- [x] 4.5 Check the layout end to end with held requests at 1280 px and at 390 px. Verify with tests for "Cards stay in place" and "Order of the parts", and that the page with skeletons and the page with two failures pass axe in both colour schemes.
