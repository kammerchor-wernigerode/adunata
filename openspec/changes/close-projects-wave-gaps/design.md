## Context

The five places of a withdraw period are `DeleteMember.tsx`, `DeleteSection.tsx`, `DeleteProject.tsx`, `RemoveFromLineUp.tsx` and `TakeOffGathering.tsx`. Each uses `useWithdrawPeriod`, which returns `paused`, and shows its own warning alert from the catalog keys `member-delete-pending`, `section-delete-pending`, `project-delete-pending`, `line-up-member-remove-pending` and `taken-out-take-off-pending`. Four of them render `WithdrawButtons`, which offers "Pause the time". `DeleteProject.tsx` renders a button of its own without "Pause the time", although the scenario "Time stands" of deleting a project presses it. `WithdrawButtons` renders the label and the number `({left})` as separate children of a flex button, so a wrapped label leaves the number beside its first line.

`checkbox.tsx` sets `disabled:bg-background` and `data-checked:bg-primary`. `MemberForm.tsx` disables its `fieldset` while a deletion counts. Which class wins for a checked and disabled box, and how forced colours draw it, is not confirmed.

`csv` in `server/src/responses.rs` maps every `InvitationStatus::Pending` to `status-pending`, while `OverviewRow` carries `notified` and the catalog holds `notify-not-notified`.

`client/playwright.config.ts` runs `line-up.e2e.ts` in a project of its own after `chromium` and `overlays.e2e.ts` after `line-up`. Every browser test file signs in as `organizer@example.org` and reads the newest mail of the shared Mailpit with `messages?limit=1`, and `invitation.e2e.ts` and `overlays.e2e.ts` delete every message. Two files that run at once can read or delete each other's mails, which fits the failures of `invitation.e2e.ts` in parallel.

The requirements this change modifies for `projects` and for the withdraw periods of a line-up and a gathering live in the active changes `add-projects`, `add-project-line-up`, `take-members-out-of-line-up` and `open-project-through-link`. Each delta here copies the newest text of its requirement and merges the sibling deltas, such as "Type" of `add-project-line-up` and of `order-gathering-list-by-project`. This change is archived after them.

## Goals / Non-Goals

**Goals:**
- Every item of the issue, read through the Scope of intake.

**Non-Goals:**
- The Content Security Policy of dialogs, the warnings of the build, control characters in names, the choice of members and the order of names by the collation of the database.
- Arbitrary widths outside `ProjectLineUp.tsx` and `OverviewSummary.tsx`, such as in `InvitationRow.tsx`, `Staffing.tsx`, `GatheringList.tsx` or `ResponseForm.tsx`. The issue names only the line-up and the summary.
- Buttons with the variant `ghost` that open no content, such as the icon buttons in `PlacesField.tsx`, `members/index.tsx` and `settings/sections/index.tsx`.

## Decisions

Decisions taken from the issue and its intake, kept as they are:

- While the time stands, the warning alert of every withdraw period says so. "Press the button again to withdraw it." stays. Once the time runs again, the alert shows its text of today.
- Only the first sentence swaps. Every later sentence stays as the catalog holds it, including the sentence that names the page that opens afterwards. The issue quotes the German second sentence as "Drücke den Knopf erneut, um zu widerrufen.", but intake keeps the catalog text "Drücke den Knopf noch einmal, um das zu widerrufen.", so that sentence does not change.
- The first sentences while the time stands are "{name} is not deleted while the time stands still.", in German "{name} wird nicht gelöscht, solange die Zeit steht.", for a member, a section and a project, "{name} is not removed while the time stands still.", in German "{name} wird nicht herausgenommen, solange die Zeit steht.", for a member removed from a line-up, and "{name} is not taken off this gathering while the time stands still.", in German "{name} wird nicht von diesem Treffen genommen, solange die Zeit steht.", for a member taken off a gathering.
- The number of the withdraw button never separates from the last word of its label, also at 390 px with text at 200 %.
- A checked and disabled checkbox looks checked in light, dark and forced colours. The cause is found first, and a test or a rendered check proves it for "Active".
- The page of a project without a gathering says "No gatherings yet" once. The text of the section "Gatherings" stays, because it says what to do next. The line below the heading no longer shows. `project-no-gatherings` stays, because `ProjectGroup.tsx` and `MemberGatherings.tsx` use it.
- The page of one member in a project and the page "Edit line-up" take the listing width, and the names in "Edit line-up" take the weight 500. `projects` and `user-interface` lose the own width and weight of these pages.
- Every `font-[650]` in the client becomes a named weight, not only the four files the issue lists. The widths of `ProjectLineUp.tsx` and `OverviewSummary.tsx` become named widths, and where none fits the theme gains one.
- Every button that opens and closes content has an edge. The `details` elements of `OverviewFilters.tsx` and `Staffing.tsx` become the shadcn `Collapsible` with the behaviour of today, including when each one is forced open.
- `CommandShortcut` loses `tracking-widest`. The separators of the preselection show in forced colours.
- `member-section-hint` leaves the form of a member and both catalogs, with the `aria-describedby` that points to it.
- The CSV file writes "not notified yet", in German "noch nicht benachrichtigt", for a member who is not notified yet. A notified member without an answer keeps "Pending", in German "Offen".
- `line-up.e2e.ts` runs in parallel with the other browser tests once the cause of the failures is found and fixed. `overlays.e2e.ts` still runs after the others.
- New browser tests lay out the line-up of a project whose members have no section, and open the page of a project with a name of 100 characters without a space at 320 px and at 390 px with text at 200 %.
- The two tests titled "sends an unknown project to the gathering list" in `projects.integration.test.tsx` get titles that tell them apart.

Decisions of this design:

- **The alert chooses its key by `paused`.** Each place shows a new key while `paused` is true, such as `member-delete-paused`, and its key of today otherwise. Each new key holds the whole alert, the new first sentence followed by the later sentences of the key of today, because Fluent has no way to reuse part of a message without a term. The places read `paused` from the hook they already call.
- **Deleting a project uses `WithdrawButtons`.** `DeleteProject.tsx` drops its own button and renders `WithdrawButtons` like the other four places, so it gains "Pause the time", which its scenario "Time stands" presses.
- **The number joins the last word.** `WithdrawButtons` renders the undo label and the number so that the last word and the number cannot break apart, for example by wrapping the last word and the number in a `span` with `whitespace-nowrap`, and puts label and number in one flex child. The label stays a catalog text.
- **The weight 650 gets the name `title`.** `client/src/index.css` gains `--font-weight-title: 650` in `@theme`, and the rule for `h1, h2, h3` uses the variable. Components write `font-(--font-weight-title)` rather than the utility `font-title`, because `cn` takes an unknown name after `font-` for a family. It would then drop `font-heading` and keep the weight of a button. The name `heading` would give `font-heading`, which already sets the serif family through `--font-heading`.
- **The line-up gets two named widths.** `--container-name-column: 14rem` names the width of a column of names, used by `columns-name-column` and by `minmax(min(var(--container-name-column),100%),1fr)` in the grid of groups. `--container-name-column-narrow: 9rem` names the narrow column of `columns-[9rem_2]`, written with the name and the count 2.
- **The summary of the overview gets a named side width.** The ratio `1.4fr 1fr` turns into a first column that takes the rest and a second column of `--container-overview-side: 26rem`. At the listing width of 64rem with its gap of 2rem the ratio gives the second column about 25.8rem, so the layout keeps its look. A ratio cannot be named as a width, and the rule asks for named widths.
- **The cause of the browser test failures is the shared Mailpit.** The builder confirms it by running `invitation.e2e.ts` and `line-up.e2e.ts` in parallel before the fix and records the result in the pull request. Both files signed in as `organizer@example.org` at once and took the same newest sign-in link, which works only once. The fix signs the organizer in once in a setup project of Playwright before the other files, and `line-up.e2e.ts` and `overlays.e2e.ts` reuse that session. Each test reads only new mail to an address it owns, and no file deletes every message. `invitation.e2e.ts` acts only on its own members and checks only its own rows and sections, because `line-up.e2e.ts` adds members and sections at the same time. `overlays` then depends on `chromium`, and the project `line-up` goes.
- **The checkbox fix follows its cause.** The builder renders the form of a member during the withdraw period in light, dark and forced colours, finds why "Active" looks unchecked, and fixes `checkbox.tsx` so that `data-checked` wins over `disabled` and the check mark shows in forced colours. A browser test checks the check mark and the background of "Active" in each mode.

Architectural significance: none of these decisions is significant in the sense of ADR 0001. They change texts, looks and one column of a downloaded file, which a person notices, but no operator and no running instance notices a change of deployment, configuration, interfaces or stored data. The browser tests are tooling. So this change drafts no record.

## arc42

No section of `docs/arc42/` changes. The section "User interface" of `08-cross-cutting-concepts.md` already holds that every page has one of two named widths. Named weights, edges of fold triggers and the texts of the withdraw period are requirements of the specifications and have their home there.

## Risks / Trade-offs

- [The delta of "Type", "Edges and corners" and "Withdraw instead of confirm" copies texts of other active changes] → It merges each sibling delta, so archiving the changes in order keeps every rule. A change that edits the same requirements later must start from this text.
- [Parallel browser tests can still share the bootstrap organizer] → Only the setup project and `invitation.e2e.ts` request a sign-in link, never at the same time, and each reads only new mail to its address. The builder runs the whole suite in parallel more than once before the push.
- [A new side width of the overview can shift its layout] → The value matches the ratio of today at the listing width, and the browser tests of the overview at 1280 px, 320 px and 390 px with text at 200 % still pass.
