## 1. Frames

- [ ] 1.1 Read the brief of the navigation that the local instructions name, with the sections "Rahmen" and "Welcher Rahmen wann gilt" of its concept and its prototype
- [ ] 1.2 Add `PageFrame` with its context and the header as a component of its own in `client/src/app/`, and give `LegalFooter` the width of the frame
- [ ] 1.3 Give `client/src/routes/_organizer/route.tsx` the organizer frame as its component
- [ ] 1.4 Add `client/src/routes/_public/route.tsx` with the narrow frame, move the folders `invitation`, `project` and `sign-in` below it and generate the route tree again
- [ ] 1.5 Reduce `RootLayout` to the `Outlet` and the focus after a route change
- [ ] 1.6 Let `RouteError` follow the context of the frame, and bring its own narrow frame where none is around it
- [ ] 1.7 Add the `defaultNotFoundComponent` that keeps "Not Found" and picks the frame by the session
- [ ] 1.8 Cover in integration tests: no frame while the session loads, the frame of each area, a personal link with a session, the error page in both frames and without one, the unknown address with and without a session, and the focus on the main heading after a change between the areas

## 2. Columns and sections

- [ ] 2.1 Rename `--container-listing` to `--container-frame` and add the variant `edge-to-edge` in `client/src/index.css`
- [ ] 2.2 Move `Section`, `ActionBar`, `YearBox`, `MoreGatherings` and `PastGatherings` to the variant, with the shared classes of the triggers in `client/src/components/foldTrigger.ts`
- [ ] 2.3 Add `NarrowColumn` and use it on every page of the organizer area outside the nine pages of the whole frame, with `PageTitle` above it, also in the step "Check the change" of the form of a gathering
- [ ] 2.4 Give alerts and regions with `role="alert"` the reading width, and running text on the nine pages of the whole frame where it lacks it
- [ ] 2.5 Delete `usePageWidth.ts`, its test and `width` in `staticData` with its type in `client/src/router.ts`
- [ ] 2.6 Replace the checks of the widths in `layout.integration.test.tsx`, `line-up.integration.test.tsx` and `member.integration.test.tsx` of the projects

## 3. Scroll bar and action bar

- [ ] 3.1 Reserve the room of the scroll bar and cancel the margin that an open dialog adds
- [ ] 3.2 Keep the action bar from sticking in a window lower than 30rem, with the scroll padding under the same condition
- [ ] 3.3 Adapt the test "fields of the form of a section scroll clear of the bar in a short window" in `client/e2e/sections.e2e.ts` to 1280 by 500 px, and add the low window

## 4. End-to-end tests and pages

- [ ] 4.1 Add `client/e2e/frame.e2e.ts`, which measures the left edge of the content and the top of the main heading across a list, a form, the settings and pages of a gathering at 1280 px and at 390 px, and the scenarios of the scroll bar
- [ ] 4.2 Test that the focused field stays above the bar on the form of a section and on "Edit Contact" at 1280 by 800 px and at 390 by 844 px
- [ ] 4.3 Check the pages at 390 px, 1280 px and 1920 px, with text at 200 %, in light and dark, and compare them with the prototype without its sidebar and breadcrumbs

## 5. Documentation

- [ ] 5.1 Update sections 5, 8, 10 and 12 of `docs/arc42/` as the design lists them, and run `python3 dev/markdown_links.py`
- [ ] 5.2 Delete comments that no longer hold in the changed files, add none, and run `python3 dev/comments.py --update` for the moved and deleted files
