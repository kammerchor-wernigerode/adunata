## Why

The reviews of the pull requests for projects, the choice of members and the withdraw period left small gaps that no issue tracks. Alerts say a deletion comes shortly while the time stands, the CSV file calls a member who has no mail yet "Pending", some code breaks rules of `user-interface`, `projects` and `user-interface` contradict each other on two pages, and a browser test runs alone behind the others to hide a failure whose cause nobody found.

## What Changes

- While the time of a withdraw period stands, the warning alert of the member, the section, the project, the member removed from a line-up and the member taken off a gathering swaps its first sentence for one that says nothing happens while the time stands. Once the time runs again, the alert shows its text of today. Deleting a project gains the button "Pause the time", which the other four places already have.
- The number of seconds of the withdraw button stays with the last word of its label when the label wraps.
- A checked checkbox that is disabled looks checked in light, dark and forced colours, proven for "Active" in the form of a member during the withdraw period.
- The page of a project without a gathering says "No gatherings yet" once, in the section "Gatherings".
- The page of one member in a project and the page "Edit line-up" take the listing width, and the names in "Edit line-up" take the weight 500. The exception of the weight 400 leaves `user-interface`.
- The theme names the weight 650, and every `font-[650]` in the client goes. The arbitrary widths of the line-up and the summary of the overview become named widths.
- Every button that opens and closes content has an edge. The native `details` elements of the filters and the staffing block of the overview become the shadcn `Collapsible`, with the behaviour of today.
- `CommandShortcut` loses `tracking-widest`. The separators of the preselection show in forced colours.
- The hint "Only organizers see the section." leaves the form of a member and both catalogs.
- The CSV file writes "not notified yet", in German "noch nicht benachrichtigt", for a member who is not notified yet.
- `line-up.e2e.ts` runs in parallel with the other browser tests after the cause of the failures of `invitation.e2e.ts` is fixed. New browser tests cover the line-up without sections and the page of a project with a long name at both narrow sizes. Two unit tests with the same title get titles that tell them apart.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the head of a project without a gathering, the width of two pages, the weight of names in "Edit line-up", the alerts of deleting a project and of removing from a line-up while the time stands, and "Pause the time" when deleting a project.
- `user-interface`: named weights, edges of fold triggers and of separators in forced colours, plain lettering of shortcuts, named widths of the line-up and the overview, and the alert, the number and the checkbox during a withdraw period.
- `member-roster`: the alert of deleting a member while the time stands and the section field without a hint.
- `ensemble-sections`: the alert of deleting a section while the time stands.
- `responses`: the status of a member who is not notified yet in the CSV file, the alert of taking off a gathering while the time stands and the fold triggers of the filters and the staffing block of the overview.

## Impact

- Client: `WithdrawButtons.tsx`, the five places of a withdraw period, `checkbox.tsx`, `MemberForm.tsx`, `command.tsx`, `Preselection.tsx`, `OverviewFilters.tsx`, `Staffing.tsx`, `ProjectLineUp.tsx`, `OverviewSummary.tsx`, `LineUpRow.tsx`, the routes of the two pages that change width, the page of a project, every component with `font-[650]` or a fold trigger with the variant `ghost`, and `client/src/index.css`.
- Server: `csv` in `server/src/responses.rs` and the catalogs `server/locales/en.ftl` and `server/locales/de.ftl`.
- Tests: `client/playwright.config.ts`, the browser tests in `client/e2e/` and `projects.integration.test.tsx`.
- No data, mail, access or deployment changes.
