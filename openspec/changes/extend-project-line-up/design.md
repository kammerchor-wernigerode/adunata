## Context

See proposal.md for the motivation. The change builds on the unarchived changes `add-projects`, `add-project-line-up` and `choose-whom-to-invite`, whose code is merged.

- `server/src/projects.rs` serves `GET /api/projects/{id}/line-up` through `line_up`, which returns `LineUpMember` with `memberId`, `firstName`, `lastName`, `sectionId` and `active`. `SUMMARY` builds each `Project` of `GET /api/projects`, which `list` sorts current projects first and past projects with the latest last day first. `ProjectGatherings.upcoming` holds the gatherings that are neither cancelled nor ended.
- `server/src/gatherings.rs` counts the answers of a gathering in `LISTED` into `ResponseCounts`, where an invitation without a response is pending. `Gathering` carries `projectIds`, `invited` and `invitationCount`.
- `ProjectLineUp.tsx` in `client/src/routes/_organizer/projects/-components/` groups the line-up by section in a grid with `repeat(auto-fill,minmax(min(14rem,100%),1fr))` and `gap-x-6`. `LineUpNames.tsx` renders each name and "Inactive".
- `Staffing.tsx` folds the staffing block of the overview in a narrow container. It measures its container with `useWidthInRem` from `client/src/hooks/` and remembers the choice through `staffingStorage.ts`. `pastYearsStorage.ts` in `client/src/routes/_organizer/gatherings/-components/` remembers a choice per group as one JSON object under one key. `MoreGatherings.tsx` puts a `Collapsible` trigger inside a heading.
- The invite page `client/src/routes/_organizer/gatherings/$gatheringId/invite/index.tsx` redirects a cancelled or ended gathering in its loader. `Preselection.tsx` renders the combobox, and `ChoiceStep.tsx` applies a gathering through `listInvitations` and `applyPreselection` in `choice.ts`, with `error-unexpected` in the bar when the load fails.
- `ProjectsField.tsx` in `client/src/routes/_organizer/gatherings/-components/` renders the field "Projects" for `GatheringForm.tsx`. It knows the stored projects of the gathering and whether it is invited or cancelled. `joinPlaces` in `client/src/l10n/places.ts` joins names with `Intl.ListFormat`.
- `client/e2e/line-up.e2e.ts` checks the page of a project at 390 px with text at 200 % and has the helper `edgesInForcedColours`.

## Goals / Non-Goals

**Goals:**
- Every point of the issue under Decisions, Specs and Tests, as intake's Scope reads it.

**Non-Goals:**
- What the issue lists as out of scope: the own project in the shortcut, asked members and their declines, and fixed places within a section.
- A change to the page "Edit line-up", which reads the same API and ignores the counts.
- A migration. The counts and the number of active members derive from existing tables.

## Decisions

### Rules the issue settled
The change keeps every decision of the issue and of intake's Scope as it stands, with every quoted text: the counts behind each name, the folded groups with the threshold of 24 members, the trigger inside the `h3`, the remembered choice, the shortcut as the first group with the count of active members, the search text, the redirect, the preview with its cases, its look and its hidden status region, the sizes, the specs and the tests. Intake settled the order of projects in the shortcut, which is the order of the project list, and the meaning of a narrow container, which is the container in which the groups stand below each other.

### Counts in the line-up API
`LineUpMember` gains `counts`, a `ResponseCounts` of the member across the gatherings of the project that are neither cancelled nor ended on the date of the instance and where the member has an invitation. `line_up` takes the date of the instance and joins `invitations`, `gathering_projects`, `gatherings` and `responses` in a lateral subquery per member, as `LISTED` does per gathering. A not notified invitation has no response, so it counts as pending without a rule of its own. "Upcoming" means not ended, as `ProjectGatherings.upcoming` has it, so a running gathering counts. The route keeps its `Organizer` extractor, so only an organizer reads the counts. Alternative: a new type with only four counts. Rejected, because `ResponseCounts` already names the four statuses and the client ignores `notified`.

### Active members per project
`Project` gains `activeLineUpCount`, the number of active members in its line-up, from a subquery in `SUMMARY`. The shortcut lists the projects of `GET /api/projects` with a count above 0, so it keeps the order of `list` without a second rule. Choosing a project fetches its line-up with `listLineUp` and applies the ids of its active members through `applyPreselection`, as `applyGathering` does with `listInvitations`, with the same failure path. Alternative: a new endpoint with every line-up at once. Rejected, because the page needs only the counts until a project is chosen.

### Text of the counts
The client builds the counts from four new catalog keys, `line-up-count-accepted`, `line-up-count-tentative`, `line-up-count-declined` and `line-up-count-pending`, such as "{ $count } yes", in German "{ $count } Ja", and joins the parts that are not 0 with ", " in the order of `gatherings-counts`. `gatherings-counts` names every part in one message, so it cannot leave a part out. `LineUpNames.tsx` renders the name, then the counts in a muted `span` and then "Inactive" in a muted `span`, each separated by a space, inside the same `li`.

### Narrow container
`ProjectLineUp.tsx` measures the grid of the groups with `useWidthInRem`. The container is narrow below 29.5 rem, which is two columns of 14 rem and the gap of 1.5 rem of `gap-x-6`. Below that width the grid holds one column, so the fold and the grid never disagree. Until the browser has measured, the width is 0 and the container counts as narrow, as in `Staffing.tsx`. The rule of 24 counts every member of the line-up, not the members of one group.

### Folded group
In a narrow container with 24 members or more each group is a `Collapsible` whose `CollapsibleTrigger` is a `Button` with the variant `outline` inside the `h3`, with the edge of a control, the heading font and a chevron. Its visible text is its accessible name, "Alto, 6 in the line-up", from the new key `line-up-group-trigger`, and "No section, 2 in the line-up" from `line-up-no-section-trigger`. The visible text and the name agree, so speech input finds the trigger by what it shows. In every other case the `h3` keeps "Alto (6)" without a button. The issue gives no singular, so the keys take the count as a number, such as "Alto, 1 in the line-up", in German "Alt, 1 Mitwirkende".

### Remembered choice
A new `lineUpStorage.ts` next to `ProjectLineUp.tsx` stores the choices under the key `adunata.line-up-open` as one JSON object from the key of a group to `true` or `false`. The key of a group is the id of its section or `none`. It accepts only an object whose values are booleans, as `pastYearsStorage.ts` does, and catches a `localStorage` that throws. It keeps the last stored choices in module memory. When a write fails, it reads them from there until a write succeeds or the page reloads, and when a read throws, it falls back to them, so a blocked, full or unreadable storage still keeps a choice across projects. `staffingStorage.ts` has no such memory, because there a lost choice only brings back the default fold of one block. The choice of a group holds across projects, because a section means the same members on every page, and the staffing block also remembers one choice for every gathering. A remembered choice decides a group only in a narrow container with 24 members or more, because elsewhere no trigger exists. Alternative: one key per project and section. Rejected, because an organizer who reads the altos opens the altos of every project.

### Shortcut in the combobox
`Preselection.tsx` gains a first `CommandGroup` with the heading "Line-up of a project" from `invite-preselection-projects`. Each option reads "{name} ({count})" from `invite-preselection-project` and carries its label as `keywords`, so the existing filter finds it. `invite-preselection-placeholder` changes to "Search project or gathering", in German "Projekt oder Treffen suchen". The options keep `optionClassName` with `wrap-anywhere`. The button of the combobox always reads "Choose a preselection" and never shows a chosen option, because the status line reports the result. It keeps `whitespace-normal`, so it breaks any text it holds, and a long name stands only in the options. A gathering in a project never reaches the combobox because of the redirect, so the shortcut never offers the own project.

### Redirect
The loader of the invite route throws `redirect` to `/gatherings/$gatheringId` when `projectIds` of the gathering is not empty, next to the redirect of a cancelled or ended gathering.

### Preview
A new component `ProjectsPreview.tsx` next to `ProjectsField.tsx` renders the preview inside the `FieldSet` below the check boxes and the error, where the prototype of the gathering form places it. `GatheringForm.tsx` passes it to `ProjectsField.tsx` with the ticked ids, the projects, the gathering and the last day of the form.
- Joining applies to a new gathering and to a gathering that is neither invited nor cancelled. The preview fetches the line-up of each ticked project with `useQueries` and `getListLineUpQueryOptions`. It counts the distinct active members of the ticked line-ups, the active members in two or more of them and the distinct inactive members. The names are the ticked projects with an active member, joined with `joinPlaces`. While a line-up loads or after it failed, the preview is left out, because a number from part of the line-ups would mislead and the form still saves.
- The overlap clause reads "{ $count } of them are in both" for two projects with a line-up and "in more than one" for three or more, in German "davon wirken in beiden mit" and "davon wirken in mehreren mit". Without an overlap the sentence ends with "not notified yet", as for one project. A singular follows the plural of `line-up-gathering-saved`, such as "One member of the line-up of {name} stands at this gathering after saving, not notified yet.", in German "Einer der Mitwirkenden von {name} steht nach dem Speichern an diesem Treffen, noch nicht benachrichtigt.". The overlap clause selects its own singular: one shared member reads "one of them is in both", in German "einer davon wirkt in beiden mit". A single member who stands in two line-ups reads "One member of the line-up of {names} stands at this gathering after saving and is in both.", in German "Einer der Mitwirkenden von {names} steht nach dem Speichern an diesem Treffen und wirkt in beiden mit.". The clause for three or more projects selects the same singulars with "in more than one", in German "in mehreren": "one of them is in more than one", in German "einer davon wirkt in mehreren mit", and "One member of the line-up of {names} stands at this gathering after saving and is in more than one.", in German "Einer der Mitwirkenden von {names} steht nach dem Speichern an diesem Treffen und wirkt in mehreren mit.".
- A project whose line-up holds only inactive members counts as a project without a line-up. Its inactive members still count in the second sentence while another ticked project has an active member.
- Joining shows nothing while the last day of the form lies before the date of the device, because `place_line_ups` places no one at an ended gathering and the server refuses the join of an ended gathering. The date of the device stands in for the date of the instance, as the form already does for the deadline.
- Leaving applies when a stored project of the gathering is no longer ticked and `invitationCount` is above 0. Leaving and joining never show together, because a gathering with invitations cannot join and a gathering without invitations shows nothing for leaving.
- The surface is a `div` with `rounded-lg border border-foreground px-3 py-2.5` that holds each sentence in a `p` of its own, as the prototype draws it. Forced colours turn the edge into the text colour of the system. A sibling `p` with `role="status"` and `sr-only` holds the first sentence. It stays empty until the first change of a tick and then follows the first sentence, so a form opened with a ticked project says nothing.
- Catalog keys of the preview start with `projects-preview-`.

### Significance
- The counts in the line-up API and `activeLineUpCount`: not significant, because they extend the API of the organizer pages and an operator notices nothing.
- The reads of `projects` in `invitations` and `responses`: not significant, because the data model already records reads across modules and the risk in `docs/arc42/11-risks-and-technical-debt.md` covers them.
- Every other decision is not significant, because only organizers on pages notice it.

No decision is significant, so the change drafts no record.

### Architecture documentation
- `docs/arc42/08-cross-cutting-concepts.md`: the sentence of reads across modules in "Data model" says that `projects` reads `invitations` and `responses` besides `gatherings`, `gathering_projects` and `members`.
- No other section changes. The building blocks, their dependencies and the runtime view stay as they are, and the glossary gains no term.

### Order of archiving
The delta of `projects` modifies "Members in the section "Line-up"" and "Size of the section "Line-up"" as `add-project-line-up` adds them. The delta of `gatherings` modifies "Field of the projects" as `add-projects` adds it. The requirements of `invitations` refer to the combobox that `choose-whom-to-invite` describes. `add-projects`, `choose-whom-to-invite` and `add-project-line-up` therefore archive before this change.

## Risks / Trade-offs

- [The groups fold for a moment in a wide container until the browser has measured it] → `Staffing.tsx` has the same moment. The measurement follows within the first frame.
- [A change of the text size alone does not refold the groups until the next resize] → `useWidthInRem` already names this ceiling. Zooming the page resizes it.
- [The preview counts line-ups the client read a moment ago, and another organizer may change one meanwhile] → The notice after saving names the number of the server.
- [The date of the device may differ from the date of the instance around midnight] → The preview is then left out or shown for one more day. Saving stays correct, because the server decides.
