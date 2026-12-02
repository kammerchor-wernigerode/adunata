# Tasks

Before the first task, read the section "Redesign" of the local instructions, the redesign `pages/README.md`, the briefs `overview.md` and `aus-dem-fundament.md` and the prototype `overview.html` with its states. Each group is one commit that passes `factory/checks.sh`, so catalogue keys, code and tests move together.

## 1. Shared components

- [x] 1.1 Build the tally bar in `client/src/components/` with the shapes, the 2 px gap, `aria-hidden` and the forced-colours rules of "Tally bar". Verify with an integration test of segment widths, shapes and `aria-hidden`.
- [x] 1.2 Build the search field in `client/src/components/` from the shadcn `Input`, with magnifier, accessible name, shortcut hint per platform and the shortcut that focuses it. Verify with integration tests for Ctrl K, ⌘ K and the hint text.
- [x] 1.3 Measure the contrast of each tally segment in light and dark in `client/e2e/contrast.e2e.ts`. Verify with `pnpm run e2e`.

## 2. Head and summary

- [x] 2.1 Rebuild the head of the route as "Head of the overview": italic place with month and year, `PageTitle` with the edit action, `DayStrip` with `cancelled`, deadline line, description, the lines "Abgesagt" and "Das Treffen ist vorbei." Verify with tests for open, cancelled and ended gatherings and the order of the elements.
- [x] 2.2 Replace the `dl` grid of `Overview.tsx` by the summary of "Totals of the overview" with heading, tally bar, counts, remind button, failed mails and the sentences about beds and cars, in German and English. Verify with tests for each scenario, including the same numbers for beds in summary, chip and rows.
- [x] 2.3 Show the outcome of the remind action as a success `Alert` and its failure as an error `Alert`. Verify with the remind tests.
- [x] 2.4 Build the state "Gathering without invitations" with `InviteMembers`. Verify with a test.
- [x] 2.5 Start the services of the worktree and the app if it has its own, and look at the head and the summary for 1, 3, 7 and 14 days, light and dark.

## 3. Search, filters, view and list

- [x] 3.1 Add the search, the status chips, the bed and car chips with `ToggleGroup` and the disclosure "Weitere Filter" as "Search and filters of the overview" describes. Verify with tests for search, two groups, the active count and "Ein Bett fehlt.".
- [x] 3.2 Add sorting with `NativeSelect` and grouping with `Checkbox`, the `h2` group headings and the count in a live region. Verify with tests for both sort orders, groups and the count wording.
- [x] 3.3 Replace `OverviewTable.tsx` by the list of rows of "Rows of the overview", with day labels above each group, presence bar, details and comment, and adapt `Period.tsx`. Verify with tests for a stacked row and for the details texts.
- [x] 3.4 Move `MailNotice.tsx` to a line in the row with the sign of a warning and plain text with the resend button below it when space runs out, named "Mail neu senden an" and the name. Verify with tests for failed mail, revoked link, accepted and refused resend and a closed gathering.
- [x] 3.5 Add the empty list after filter or search with its reset button. Verify with a test that the reset clears search and every filter.
- [x] 3.6 Turn the failures of invite and cancel into error `Alert`s. Verify with tests.
- [x] 3.7 Remove the catalogue keys that no code uses any more from `server/locales/de.ftl` and `server/locales/en.ftl`. Verify that the catalogue tests pass.

## 4. Evidence and checks

- [x] 4.1 Verify in an end-to-end test that the overview scrolls only vertically at 390 px and at 1280 px with 200 % text. Verify with `pnpm run e2e`.
- [x] 4.2 View `#filter,need`, `#leer` and `#suche` equivalents in the app, every state for 1, 3, 7 and 14 days, light and dark, with invented test data. Record the screenshots in the pull request, or name these checks as open if the worktree has no services of its own. Name screen readers, Windows in contrast mode and the largest text on a phone as open in the pull request.
- [x] 4.3 Run `factory/checks.sh`. Verify that it passes.

## 5. Write-back before merge

- [x] 5.1 In the redesign folder that the local instructions name, write the section "Stand nach dem Change" into `pages/overview.md` with what is built, what is dropped and why, and the pull request number. Write what the gathering list and the member list take over (search field, tally bar, empty list rule) into `pages/lists.md` under "Offene Befunde". Write the lessons for every page into `pages/README.md` under "Für alle Seiten". These files lie outside the repository, so no commit holds them. Verify by reading the three files.
