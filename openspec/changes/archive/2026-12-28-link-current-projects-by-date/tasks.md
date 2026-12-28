# Tasks

## 1. Section "Current projects" by date

- [x] 1.1 Move the span of a project, or "No gatherings yet", out of `ProjectGroup.tsx` into one function in `client/src/routes/_organizer/gatherings/-components/` and use it there. Verify that the existing tests in `gatherings.integration.test.tsx` for the list by project pass unchanged.
- [x] 1.2 Add a component for the rows of the current projects in the same folder, with a named width for the column of the names in `client/src/index.css`, and render it in `ByDate.tsx` as the first section, only when a current project exists. Update the description of `ByDate` to name the section. Verify with new integration tests in `gatherings.integration.test.tsx` that cover the order of the sections, the order of the rows with link and span, "No gatherings yet", a past project next to a current one and the missing section when every project is past.
- [x] 1.3 Adapt the existing integration tests that the new section changes, which are the remembered order after a reload and the target of Tab after the choice. Verify that `gatherings.integration.test.tsx` and `client/src/routes/_organizer/projects/projects.integration.test.tsx` pass and that the test without any project still shows no choice "Order" and also no section "Current projects".

## 2. Layout

- [x] 2.1 Extend `client/e2e/gathering-list.e2e.ts` for the list by date with a project whose name has 100 characters without spaces and a project with a short name. Verify that at 320 px, at 390 px and at 390 px with text at 200 % the long name is whole, its span stands below it and the page does not scroll sideways, and that at 1280 px both spans start at the same left edge.
- [x] 2.2 Look at the list by date at 390 px and 1280 px in light and dark, with a long name of a project and a project without a gathering. Verify that the section reads as the state "Treffen nach Datum" of the navigation prototype, except that projects without a gathering stand first, and that the names start at the same left edge as the rows of "Upcoming".
