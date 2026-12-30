# Tasks

## 1. Neighbours

- [x] 1.1 Export `byFirstDay` from `client/src/routes/_organizer/gatherings/-components/projectGroups.ts` and add the function that finds the previous and the next gathering beside the page. Verify with unit tests for the step from past to upcoming, a running gathering that starts before an ended one, equal starts, a cancelled neighbour, the first, the last and the only gathering, and an id that the list does not hold

## 2. Links on the page

- [x] 2.1 Add the label of the navigation, the names with a title and the texts without a target to `server/locales/en.ftl` and `server/locales/de.ftl` as the spec quotes them. Verify that the checks of the catalogs pass
- [x] 2.2 Add the component with the two links and show it as the first element of the head. Verify with integration tests of the page that both links have name and address, that a step opens the neighbour with the focus on its main heading, that a cancelled gathering shows the links, and that the link without a target is disabled, has no address and is skipped by Tab
- [x] 2.3 Request the list of gatherings in the loader as secondary data and give `GatheringSkeleton` a row of the same height. Verify with integration tests in `loading.integration.test.tsx` that the page appears after 1 second with disabled links when only the list is missing, that they get their targets once it arrives, and that a failed list shows no failure
- [x] 2.4 Update section 8 of `docs/arc42/` with the exception for data that only give a link its target. Verify that `python3 dev/markdown_links.py` prints nothing
- [x] 2.5 Start the reload of the list after a cancellation and a deletion without waiting for it, and read the notice about invited members with `useArrivalNotice`. Verify with integration tests that both actions end with a list that has no answer and that Back shows no notice on the page of the neighbour
- [x] 2.6 Start the reload of the list after "Take back" without waiting for it, and take a deleted gathering out of the loaded list before the list of gatherings opens. Verify with integration tests that, with a list that has no answer, the notice about the member shows and the list of gatherings opens without the deleted gathering
- [x] 2.7 Keep the links with their targets when the list fails to load again. Verify with an integration test that the page shows neither a failure nor the warning about the last state
- [x] 2.8 Work out the span of each project of a deleted gathering again in the loaded list, and keep the targets of the links until the list of gatherings opens. Verify with unit tests of the list without the gathering and with an integration test of the links after a deletion

## 3. Browser

- [x] 3.1 Add an end-to-end test with titles of 100 characters without spaces at 1280 px, 390 px, 320 px and 390 px with text at 200 %. Verify that both links share one line, their titles are cut, both arrows are visible, the links are at least 2.75rem high and the page does not scroll sideways
- [x] 3.2 Add an end-to-end test that the main heading keeps its top edge when the list arrives late. Verify that it stays within 1 px at 1280 px and at 390 px, and that axe reports no violation on the page with one disabled link in both colour schemes
- [x] 3.3 Update the test of the steady frame in `client/e2e/frame.e2e.ts`. Verify at 1280 px and at 390 px that the row of the links stands where the list of members has its main heading, with the place and the title below it
- [x] 3.4 Add end-to-end tests of the disabled links at 390 px with text at 200 % in both languages and of a short previous title. Verify that no fixed text is cut, that the row is 2.75rem high with text at 100 % with and without titles and that the link ends with its title
