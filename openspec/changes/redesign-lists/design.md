# Design

## Context

The prototype of both pages is `v9-1/gatherings.html` and `v9-1/members.html` in the redesign folder that the local instructions name, with the states `#geloescht` and `#suche`. Its brief is `pages/lists.md` next to it. The prototype decides layout, texts and states, never scope.

Today `client/src/routes/_organizer/gatherings/-components/GatheringList.tsx` renders title, span with year and location, and a dashed badge for a cancelled gathering. `PastYears.tsx` and `pastYearsStorage.ts` group past gatherings by year and remember open years. `GatheringSection.tsx` shows "Noch keine." for an empty section. `GatheringList` in `server/src/gatherings.rs` holds `upcoming` and `past` of the type `Gathering`, which reading, creating and changing a gathering share.

`client/src/routes/_organizer/members/index.tsx` renders a table with name ("Last, First"), mail with copy button, status and role, a labelled `Input`, a radio group of chips, a count region "N Mitglieder" and a copy region. `useCopyToClipboard` drives the copy. `MemberForm.tsx` navigates to `/members` after a deletion without a message.

The overview (`redesign-gathering-overview`, not yet archived) built `SearchField` and `TallyBar` in `client/src/components/` and adds "Search field", "Tally bar", "Empty list after filter or search" and "First line of a stacked row" to `user-interface` in its delta. `Totals` in `server/src/responses.rs` counts an invitation without a response as pending.

## Goals / Non-Goals

**Goals:**

- Rows of both lists as the prototype draws them, built from `SearchField`, `TallyBar`, `Section`, `Alert` and the shadcn controls that exist.
- Counts of responses per gathering in the list API.
- Paging, empty result and alert after deletion on the member list.

**Non-Goals:**

- The overview of a gathering, the forms of a gathering and of a member, withdrawing a deletion, the confirmation before a deletion.
- Restoring a deleted member (#129), a deleted state or label "Gelöscht" on the lists.
- Several places of a gathering (#140). The row shows `location` as today.
- Migrations and mails.

## Decisions

### Counts as a wrapper of the gathering in the list

`GatheringList.upcoming` and `past` become lists of `ListedGathering { gathering: Gathering, counts: ResponseCounts }`, where `ResponseCounts` holds `accepted`, `tentative`, `declined` and `pending`. `Gathering` stays as it is, because reading, creating and changing a gathering share it and would otherwise carry counts they never fill. The alternative of flattening counts into `Gathering` with serde was dropped for that reason. The number of invitees is the sum of the four counts, so the API carries no fifth number.

`list_gatherings` counts in the same query, with the invitations of each gathering left joined to their responses. An invitation without a response counts as pending, as in `Totals`. The SQL reads the tables `invitations` and `responses` but calls no function of the modules `invitations` and `responses`, so the module `gatherings` gains no Rust dependency and no cycle with `responses`. Significance: an operator and a running instance notice no new behaviour beyond a wider response of one endpoint, so this is not architecturally significant.

### Row of a gathering

The row follows the prototype: date block, then title as link with the label "Abgesagt" after it and the location below, then the state of the responses.

- With invitations and not cancelled: `TallyBar` and the text "18 Ja, 3 vielleicht, 6 Nein, 4 offen", then for an upcoming gathering "Antworten bis 25.02.2027", "Die Frist ist abgelaufen." or nothing without a deadline. A past gathering shows no note, as the prototype draws it.
- Without invitations and not cancelled: "Noch niemand eingeladen." and no bar.
- Cancelled: the label "Abgesagt", grey and dashed as today, no bar, and the sentence "3 Eingeladene haben eine Absage bekommen." With one invitee: "1 Eingeladene Person hat eine Absage bekommen." would be stilted, so it reads "Eine eingeladene Person hat eine Absage bekommen." With none: "Niemand war eingeladen." The cancellation mail goes to every invited member, so the number of invitations is the number of members told.

### Date block

The block shows the month abbreviated above and the day or days large below it, as drawn: "Jun" over "19.", "Mär" over "12.–14.", "Jul" over "5.–11." for 7 days, "Jul" over "5.–18." for 14 days, "Nov–Dez" over "29.–1." across two months. Across a year it shows the months only, because the section of past years and the month order of upcoming gatherings place the year. A block that shows a span has the role `img` and an accessible name in words, such as "12. bis 14. März" or "29. November bis 1. Dezember". A block of one day needs no extra name because its text reads well. The block uses `Intl.DateTimeFormat` with the locale of the interface, so English reads "Jun" and "12–14". It is a component in `client/src/routes/_organizer/gatherings/-components/` because only this list uses it, and its rule goes to `user-interface` because the brief names the date block a shared block of the foundation.

The drop of the year from the row is a text of the prototype. The year of an upcoming gathering a year away is then not on the row. See the open questions in the job's spec.

### Member rows

Rows become a `ul` in a `Section` as drawn: first line with the name as link and the labels "Inaktiv" and "Organisator", following "First line of a stacked row"; then the mail address and the copy button. The name reads "Anna Bergmann" as drawn. Sorting stays by last name, as "Member list" requires. The label "Inaktiv" is grey and dashed like "Abgesagt", "Organisator" is a plain label, both with a gap to the name that holds at 390 px. The copy button is a ghost icon button without edge. The role stays visible as the label "Organisator". The status of an active member needs no label, because the filter and the absence of "Inaktiv" carry it.

### Paging

Paging runs in the browser on the filtered and sorted list, 25 per page. Search or filter returns to page 1. With one page the paging is hidden. The paging is a `nav` named "Seiten" with "Zurück", "Seite 2 von 4" and "Weiter". A button at the first or last page is disabled. After "Weiter" or "Zurück" the window scrolls to the top and the focus moves to the count, which reads "26 bis 50 von 97 Mitgliedern" and names an active filter, such as "1 bis 25 von 40 aktiven Mitgliedern". The count is a polite live region with `tabindex="-1"`. Paging is no shadcn component in the repo, so the buttons are `Button` with the variant `outline`.

### Empty result

The member list names the cause as "Empty list after filter or search" requires and offers "Suche und Filter zurücksetzen": "Kein Mitglied passt auf die Suche „xyz“.", "Kein Mitglied passt auf den Filter." or "Kein Mitglied passt auf die Suche „xyz“ und den Filter." The prototype's "Kein Mitglied passt auf Suche und Filter." omits the term that the requirement asks for, so the requirement wins. The list without any member at all keeps the text "Noch keine Mitglieder." if the code has one, otherwise the empty section as today.

### Alert after deletion

`MemberForm.tsx` navigates with `state: { deleted: '<first> <last>' }` after a deletion. TanStack Router keeps this state in the history entry, not in the address. The list reads it from `useRouterState({ select: (state) => state.location.state })`, shows a success `Alert` "Anna Bergmann ist gelöscht." above the count and focuses it once. Opening the list any other way shows no alert. The alert carries no live role, because it is present when the page loads and the focus reads it, as "Alert" requires. The prototype gives it `role="status"`. See the open questions.

### Errors while loading

Both routes show `Alert` with the variant `error` when the query fails, in place of the list.

### Copy feedback

The copy feedback stays as built. A test clicks the button and checks the clipboard, the check mark and the copy region.

### Decisions from the issue

- The prototype decides layout, texts and states, never scope. Remembered open years, the role and copying inactive members' addresses stay.
- Day and time are chosen with a date picker and a time field. These lists choose neither.
- A requirement of `user-interface` wins over a detail that the prototype breaks by accident.
- `SearchField` and `TallyBar` are reused. The tally bar is `aria-hidden`, the text carries the numbers.
- The search field keeps its accessible name and magnifier. The hint reads "⌘ K" on macOS and "Strg K" elsewhere.
- A cancelled gathering states only what Adunata knows.
- "Gelöscht" is grey and dashed wherever it appears. Neither list shows it.
- The band between closed years stays readable on a phone.
- Both lists are checked with gatherings of 1, 3, 7 and 14 days, in light and dark, and at 390 px and 1280 px with 200 % text. The member list with an active search is viewed and the evidence recorded.
- Screen readers, Windows in contrast mode and the largest text on a phone stay open in the pull request.

### Architecture documentation

- `docs/arc42/05-building-block-view.md`: the row of `gatherings` says that it serves the gathering list with the counts of responses.
- No other section changes. No decision is architecturally significant, so the change drafts no record.

## Risks / Trade-offs

- [The SQL of the list reads tables owned by other modules] → it only counts, and a test of the endpoint pins the counts against the totals of the overview.
- [The generated client changes the type of list items] → only the gathering list reads it. `GatheringSection` and `PastYears` take the new item type.
- [Paging in the browser loads every member] → the list loads every member today. A server-side paging waits for a real need.
