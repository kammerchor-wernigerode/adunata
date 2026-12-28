## 1. Component and texts

- [ ] 1.1 Add `breadcrumb` with the command line tool of shadcn and reduce it as the design says, without comments and without a new dependency. `pnpm run lint` and `pnpm run build` pass without a warning
- [ ] 1.2 Add the three texts of the design to `server/locales/en.ftl` and `server/locales/de.ftl`. The checks of the catalogs pass

## 2. Steps of the routes

- [ ] 2.1 Declare the type of the steps in `staticData` and the shared steps in `client/src/app/`. A type check fails for a step with an unknown route
- [ ] 2.2 State the steps in each of the 22 routes below the first level. An integration test opens each route and compares its steps and the targets of its links with "Steps of each page"
- [ ] 2.3 Add a test that goes through the routes of the router and fails for a page of the organizer area that is no destination and states no steps

## 3. Breadcrumbs in the frame

- [ ] 3.1 Add the component for the breadcrumbs, which finds the route by the opened address and reads the names from the cache without a request. Integration tests cover the pages without breadcrumbs, a renamed gathering, and a deleted gathering that is not asked for again
- [ ] 3.2 Put the row above `main` into `PageBody` for the frame of the organizer area and drop the padding that it replaces. The test of the steady place in `client/e2e/frame.e2e.ts` covers the pages and the row of "Steady frame between pages"
- [ ] 3.3 Leave out the step of the page itself while another page is still on screen. Integration tests with a held request cover an unknown and a known name, and the step "Check" of an invitation and of a changed gathering
- [ ] 3.4 Let the content of `RouteError` report to the frame. Integration tests cover each failure of "Breadcrumbs while a page loads or fails", among them a page that throws while it renders and a failed check of the session, and a successful "Try again"

## 4. Narrow form, look and access

- [ ] 4.1 Show only the last link with the arrow below 34rem. An end-to-end test covers 390, 543 and 544 px and the height of the link
- [ ] 4.2 Cover look, long title and text at 200 % with end-to-end tests in light and dark, as "Look of the breadcrumbs" states them
- [ ] 4.3 Extend the tests of Tab order and axe in `client/e2e/navigation.e2e.ts` by the form of a gathering
- [ ] 4.4 Narrow existing tests that now find a second link or a second title to the landmark they mean, without changing what they prove. The integration and the end-to-end tests pass

## 5. Documentation

- [ ] 5.1 Update sections 5, 8 and 12 of `docs/arc42/` as the design lists them. `python3 dev/markdown_links.py` prints nothing

## 6. Check of the pages

- [ ] 6.1 Look at an overview, a form, a page of the third level and an error page at 390, 1280 and 1920 px, with text at 200 %, with a long title without spaces, in light and dark, and compare them with the specs of this change
- [ ] 6.2 Name in the build report, for the pull request, that nobody tested with a screen reader, a real device, Firefox or Safari
