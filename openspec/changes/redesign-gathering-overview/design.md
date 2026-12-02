# Design

## Context

The route `client/src/routes/_organizer/gatherings/$gatheringId/index.tsx` renders the head, `Overview` (totals as a `dl` grid, status chips, remind button, `OverviewTable`, `DownloadOverview`) and `InvitationActions` (`InviteMembers`, `CancelGathering`). `OverviewTable` is a shadcn table that stacks below the `@max-columns` container width. The response `Overview` from `useOverview` already carries every row with status, arrival, departure, beds, bed count, car, free seats, comment, link and mail state, and the totals the server sums in `count()` of `server/src/responses.rs`. Search, filters, sorting and grouping therefore run in the browser on these rows.

The redesign prototype and its brief, which the section "Redesign" of the local instructions names, decide layout, texts and states. The states `#filter,need`, `#leer`, `#suche`, `#tage-1`, `#tage-7` and `#tage-14` exist there. The response page (`client/src/routes/invitation/index.tsx`) already builds the head of a page about one gathering with the italic place, `PageTitle` and `DayStrip`.

## Goals / Non-Goals

**Goals:** the structure of the prototype, two shared components for the next pages, the three waiting rules of `user-interface`, no sideways scrolling at 200 % text.

**Non-Goals:** any change to the API, the server logic or the CSV file. The invitation page, the gathering and member lists, the gathering form, several places (#140) and rides (#127).

## Decisions

Decisions of the issue, kept as they are:

- The prototype decides layout, texts and states, never scope. CSV download, comment, inviting all or chosen members, cancelling with its inline confirmation, the remind dialog, the deadline line and the notice "außerhalb der Tage" stay.
- A requirement of `user-interface` beats a detail the prototype breaks by accident. The prototype prints the span as text and the deadline in the place line. The head follows "Page about one gathering" instead: italic place with month and year, title, day strip, then the deadline line.
- The main heading stays on the page colour above the first section ("Place of the main heading"), so place, title and strip stand outside any `Section`.
- Beds name people and beds. Summary, chip "Braucht Betten" and rows show the same numbers.
- "Ein Bett fehlt." sets the filter, opens the disclosure on a narrow page and focuses the chip. It is a shadcn `Button` with the variant `link`, so it reads as a control.
- More filters sit in a native `details` with `summary` and a visible triangle in a narrow container. In a wide container the groups stand open and the `summary` is hidden.
- The tally bar is a shared component, `aria-hidden`, with the shapes, the 2 px gap and the forced-colours rules of the requirement. Its segments use the primary token for accepted and tentative and the muted foreground for declined, as the prototype's last stylesheet does.
- The count names the number and the filters, never "Alle 14 angezeigt".
- Groups are `h2` headings.
- The resend button is named "Mail neu senden an" plus the name.
- Day labels stand above each group, also on a wide page, because 14 labels in one column head are too small to read.
- The search field is a shared component with a magnifier, the hint "⌘ K" or "Strg K" and a readable placeholder in dark. The hint hides in a narrow container and on devices without hover, as in the prototype.
- Sorting by name or arrival and grouping by status are built as drawn. The sort is a shadcn `NativeSelect`, the grouping a shadcn `Checkbox`.
- A gathering without invitations has a state of its own.
- The cancelled, past, reminding and cancel-confirmation states are built from the rules of `user-interface` and the drawn states.
- Failures of resend, remind, invite and cancel become `Alert` with the variant `error`. The notice about a failed mail or a revoked link is a line in the row with the sign of a warning, plain text and the resend button, as the prototype draws it, because inside a row only the sign carries an alert colour ("Places of an alert colour").
- Checks at 1, 3, 7 and 14 days, light and dark. Screen readers, Windows in contrast mode and the largest text on a phone stay open in the pull request.

Decisions made here:

- **Rows are a list, not a table.** Each group is a `ul` with one `li` per member, laid out by a container query with the column head `aria-hidden`, as the prototype draws. A table with group headings inside would need `th` rows per group and still stack badly. The requirement "Columns follow the width of the list" keeps deciding when rows stack.
- **People who need beds are counted in the client** from the rows with `beds === 'need'`, the same rows the server sums into `bedsNeeded` and the chip filters. No API change follows. The bed sentence comes in variants: no need and no offer ("Niemand braucht ein Bett."), need without shortage, shortage ("N Betten fehlen." or "Ein Bett fehlt.") and surplus, each with English texts.
- **Chips within a group add rows, groups narrow them.** In the prototype at most one chip per group is on. With `ToggleGroup` of type `multiple` both may be on, and "Braucht" plus "Bietet" then shows everyone with a statement about beds. This is simpler than enforcing one per group and never loses a row by surprise.
- **Count wording.** "14 Einladungen" without filters, "5 von 14 Einladungen: Zusagen, Braucht Betten, Suche „Ann“" with them, and "14 invitations" or "5 of 14 invitations: Accepted, …" in English. The count is a live region with `role="status"`.
- **Who made the last change leaves "Overview for organizers".** The requirement named it, but the overview has not shown it. The page of one invitation shows it. The modified requirement now describes what the page shows.
- **Past gathering.** It shows the line "Das Treffen ist vorbei." under the day strip and hides edit, invite, remind, resend and cancel, as these are hidden today.
- **Reminding.** The remind dialog keeps its flow. While sending, its confirm button is disabled. The result is a success `Alert` in the summary.
- **Cancel confirmation.** Cancelling stays at the end of the page in the section "Einladungen", with its inline confirmation, the existing texts and an error `Alert` on failure.
- **Invite in the empty state** reuses `InviteMembers` and its existing texts. The prototype draws "Alle 97 aktiven Mitglieder einladen". The existing catalogue says the same thing for a gathering without invitations, so no second key is added.
- **Catalogue texts** are added to and removed from `server/locales/de.ftl` and `server/locales/en.ftl`. That is text, not server logic, so it fits the scope.
- **Tally bar and search field as `user-interface` requirements.** The issue counts three new rules. The two shared components get requirements too, because the gathering list and the member list reuse them and a reviewer checks against them.

No decision here is architecturally significant: an operator does not notice any of them, and a running instance only shows a different page. No record is drafted.

### arc42

`docs/arc42/08-cross-cutting-concepts.md`, section "User interface", already holds the rules this change follows: layout by container width, state by shape and not colour alone, alert colours only on alerts. `docs/arc42/05-building-block-view.md` describes `components` generically. No arc42 section changes.

## Risks / Trade-offs

- [The page rewrites `Overview.tsx` and `OverviewTable.tsx` at once] → the integration tests of the overview move with the code, and every scenario of the delta specs gets a test.
- [Client-side counts could drift from server totals] → the people count and the chip counts derive from the same rows, and a test compares them with `totals.bedsNeeded`.
- [States no reviewer has seen] → the builder views `#filter,need`, `#leer` and `#suche` in the app and records screenshots from test data in the pull request, or names them open if the worktree has no services of its own.
- [Write-back to the redesign briefs is outside the repository] → a task before merge. No commit holds it.
