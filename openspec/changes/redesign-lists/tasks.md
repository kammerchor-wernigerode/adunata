# Tasks

Read first: `pages/README.md`, `pages/lists.md`, `pages/aus-dem-fundament.md`, the section "Stand nach dem Change" of `pages/overview.md` and the prototypes `v9-1/gatherings.html` and `v9-1/members.html` with `#geloescht` and `#suche`, in the redesign folder that the local instructions name.

## 1. Counts in the gathering list API

- [x] 1.1 Add `ResponseCounts` and `ListedGathering` to `server/src/gatherings.rs`, make `GatheringList` hold `ListedGathering` and count in the query of `list_gatherings`, an invitation without a response as pending
- [x] 1.2 Test the endpoint: counts per status, a gathering without invitations, counts equal to the totals of the overview, `GET /api/gatherings/{id}` without counts
- [x] 1.3 Regenerate the OpenAPI client and adapt `GatheringSection.tsx` and `PastYears.tsx` to the new item type

## 2. Gathering list

- [x] 2.1 Build the date block in `client/src/routes/_organizer/gatherings/-components/` with `Intl.DateTimeFormat`, with an accessible name for a span, and unit-test 1, 3, 7 and 14 days and a span across two months in German and English
- [x] 2.2 Rewrite the row in `GatheringList.tsx`: date block, title link, label "Abgesagt", location, `TallyBar` with counts text, deadline note for upcoming gatherings, "Noch niemand eingeladen.", the sentences of a cancelled gathering
- [x] 2.3 Add the texts to `server/locales/de.ftl` and `en.ftl`
- [x] 2.4 Show an `Alert` of the kind `error` when the list fails to load
- [x] 2.5 Keep the band between closed years readable at 390 px
- [x] 2.6 Extend `gatherings.integration.test.tsx` with the scenarios of "Gathering list"

## 3. Member list

- [x] 3.1 Replace the labelled `Input` with `SearchField` and the table with a stacked list in a `Section`, name as "First Last", labels "Inaktiv" and "Organisator", copy button as a ghost icon button without edge
- [x] 3.2 Add paging with 25 per page, the count with range, total and filter, scroll to top and focus on the count after a turn
- [x] 3.3 Show the empty result with the cause and "Suche und Filter zurücksetzen"
- [x] 3.4 Pass the name in the navigation state from `MemberForm.tsx` after a deletion and show the success `Alert` with the focus on it
- [x] 3.5 Show an `Alert` of the kind `error` when the list fails to load
- [x] 3.6 Extend `members.integration.test.tsx`: paging, focus, filter count, empty result and reset, alert after deletion and none on a plain visit, a click on the copy button with the clipboard, check mark and copy region

## 4. Evidence and documentation

- [x] 4.1 Update the row of `gatherings` in `docs/arc42/05-building-block-view.md`
- [x] 4.2 Check both lists with gatherings of 1, 3, 7 and 14 days, in light and dark, at 390 px and 1280 px with 200 % text, with test data only, and view the member list with an active search. Record the evidence in the pull request, and name as open what the worktree cannot check
- [ ] 4.3 Name screen readers, Windows in contrast mode and the largest text on a phone as open in the pull request
- [ ] 4.4 Write back to the redesign folder before the merge, with the number of the pull request: the section "Stand nach dem Change" in `pages/lists.md`, what passes on to other pages in their briefs, and what holds for every page under "Für alle Seiten" in `pages/README.md`. These files are outside the repository
