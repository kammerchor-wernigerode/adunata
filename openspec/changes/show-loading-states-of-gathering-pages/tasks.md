# Tasks

Tests of the timing hold a request with `heldRequest` and do not sleep. Each skeleton gets the same `data-part` names as its content, as `CONTRIBUTING.md` describes for `expectShapeKept`.

## 1. List of gatherings

- [x] 1.1 Load the list through `loadPage` as secondary data and show it in an `Area` below `PageTitle` in `client/src/routes/_organizer/gatherings/index.tsx`. Verify with integration tests that title and both actions stand while the list is held, that "Create gathering" leaves the head for an empty answer, and that a failure names "Gatherings" for a screen reader and a retry focuses the main heading.
- [x] 1.2 Record with `rememberShape` whether the answered list holds projects, and verify with an integration test that the record changes to no after the last project is gone.
- [x] 1.3 Add the skeleton of the list with the choice "Order" and the line of a project as the spec says. Verify with end-to-end tests at 1280 px and 390 px that its parts keep their place, without projects and in the order by project.
- [x] 1.4 Update section 8 of `docs/arc42/` with the exception for a list, and verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Form of a gathering

- [ ] 2.1 Let `GatheringForm` keep the project of origin until a list has answered, show `FieldFailed` at the field "Projects" and name a refused project without a list. Verify with integration tests for the scenarios of "Data of the form of a gathering", "Project of origin while the list of projects is missing" and "Project refused while the list of projects is missing". The tests in `projects-field.integration.test.tsx` that expect the error page for a failed list of projects change with it.
- [ ] 2.2 Add the shared skeleton of the form with the group of the projects by the remembered shape, and verify in the tests of 2.3 and 2.4 that it shows.
- [ ] 2.3 Load the page of a new gathering through `loadPage` and show the form in one piece below its real title. Verify with integration tests that no field exists while the projects are held, also with an older list in the cache, that heading, tab and announcement follow "Title that needs no data", and that a later reload brings no skeleton back.
- [ ] 2.4 Load the page to edit a gathering with the gathering and its counts as critical data, the projects as secondary data and the settings for a gathering with times, and give it a skeleton of the whole page. Verify with integration tests for a missing gathering, missing projects, and a missing and a failed time zone.
- [ ] 2.5 Verify with end-to-end tests at 1280 px and 390 px that the parts of the skeleton of the form keep their place, with and without projects.
- [ ] 2.6 Describe in section 8 of `docs/arc42/` that data can belong to a field of a form and that a form appears in one piece, and verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Page of one invitation

- [ ] 3.1 Load the page through `loadPage` with the gathering and the overview as critical data and request the line-up and the settings at once. Verify with integration tests that the three requests go out together, that "This gathering" follows a late line-up without moving the focus, and that a gathering in no project does not wait for it.
- [ ] 3.2 Add the skeleton of the page and verify with end-to-end tests at 1280 px and 390 px that its parts keep their place, and with an integration test that a cancelled gathering from the list has no card of the link.

## 4. Integration

- [ ] 4.1 Check the three pages with their skeletons in the browser in light and dark, under forced colours and with reduced motion, and verify that the axe test in `client/e2e/loading.e2e.ts` covers the new skeletons without a violation.
