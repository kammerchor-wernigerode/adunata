## 1. Withdraw period

- [x] 1.1 Add `member-delete-paused`, `section-delete-paused`, `project-delete-paused`, `line-up-member-remove-paused` and `taken-out-take-off-paused` to `server/locales/en.ftl` and `server/locales/de.ftl` with the texts of the delta specs, and show each one in its place while `paused` is true. Let `DeleteProject.tsx` render `WithdrawButtons`, so that it offers "Pause the time". Verify with integration tests of the five places that pause, check the alert text, run on and check the text of today.
- [x] 1.2 Keep the number of `WithdrawButtons.tsx` with the last word of the undo label. Verify with a browser test on the form of a member at 390 px with text at 200 % that the number and "deletion" share one line.
- [x] 1.3 Find why the checked and disabled checkbox "Active" looks unchecked, fix `client/src/components/ui/checkbox.tsx`, and verify with a browser test that "Active" shows its check mark and the primary background during the paused period in light and dark, and its check mark in forced colours.

## 2. Pages of projects

- [x] 2.1 Leave out the line below the heading of a project without a gathering in `client/src/routes/_organizer/projects/$projectId/index.tsx`. Verify with an integration test that "No gatherings yet" shows once.
- [x] 2.2 Set `staticData.width` to `listing` in the routes `projects/$projectId/line-up/index.tsx` and `projects/$projectId/members/$memberId/index.tsx`, and give the names in `LineUpRow.tsx` the weight 500. Verify with integration tests and the existing browser tests of both pages.
- [x] 2.3 Add `--font-weight-title`, `--container-name-column`, `--container-name-column-narrow` and `--container-overview-side` to `client/src/index.css`, use the weight in the rule of `h1, h2, h3` and replace every `font-[650]` in `client/src` and the arbitrary widths of `ProjectLineUp.tsx` and `OverviewSummary.tsx`. Verify that `grep -rn 'font-\[650\]' client/src` finds nothing and that the browser tests of the project and the overview pass.
- [x] 2.4 Give every button inside a `CollapsibleTrigger` the variant `outline`, among them `ProjectsField.tsx`, `ProjectCard.tsx`, `PastGatherings.tsx`, `MoreGatherings.tsx` and `YearBox.tsx`. Verify that `grep` finds no `variant="ghost"` next to a `CollapsibleTrigger` and that a browser test sees an edge on the year of past gatherings in forced colours.
- [x] 2.5 Replace the `details` of `OverviewFilters.tsx` and `Staffing.tsx` with `Collapsible`, keeping the open state, the forced open state and the stored fold of today. Verify with the existing integration tests of both blocks, extended where they read `details` or `summary`.
- [x] 2.6 Remove `tracking-widest` from `CommandShortcut` and make the separators of `Preselection.tsx` show in forced colours, for example with a `forced-colors` background of the system. Verify with a browser test of the preselection in forced colours.
- [x] 2.7 Remove `member-section-hint` from `MemberForm.tsx`, its `aria-describedby` and both catalogs. Verify with the integration tests of the form of a member.

## 3. CSV file

- [x] 3.1 Write `notify-not-notified` in the status cell of `csv` in `server/src/responses.rs` for a pending row that is not notified. Verify with a test in English and German next to the existing tests of the CSV file.

## 4. Tests

- [x] 4.1 Run `invitation.e2e.ts` and `line-up.e2e.ts` in parallel to confirm the cause of the failures, fix it so each test reads only its own mails and acts on its own data, drop the project `line-up` from `client/playwright.config.ts` and let `overlays` depend on `chromium`. Verify by running the browser tests in parallel three times in a row without a failure.
- [x] 4.2 Add a browser test that lays out the line-up of a project whose members have no section and one that opens the page of a project with a name of 100 characters without a space at 320 px and at 390 px with text at 200 %. Verify that both pass.
- [x] 4.3 Give the two tests "sends an unknown project to the gathering list" in `projects.integration.test.tsx` titles that name the form and the page. Verify that no two tests in the file share a title.

## 5. Documentation

- [x] 5.1 Check that `CONTRIBUTING.md` and `docs/maintenance/` say nothing about the order of the browser test projects, and update them if they do.
