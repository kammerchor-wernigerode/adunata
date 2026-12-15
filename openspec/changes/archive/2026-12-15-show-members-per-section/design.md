# Design

## Context

`GET /api/sections` answers with `Section` (`id`, `name`) in order, and `POST /api/sections/{id}/move` answers with the same list, which the page writes straight into the query cache. `GET /api/members` already answers with every member, active or not, with `sectionId`. The member list at `client/src/routes/_organizer/members/index.tsx` reads the chips of the section filter from `?sections=`, and `none` chooses "No section" once a section exists and a member has none. `DeleteMember.tsx` shows its consequence text as a paragraph below its heading. `SectionForm.done()` invalidates only the sections query before it navigates to the list with `{ deleted: name }` in the state of the navigation.

The issue settles every text and state. Its decisions stand as written in the delta spec: the number per row as "23 members", "One member" or "No member", counting inactive members too, the number below the name in a narrow container, the line below the list with "Show these" and missing while every member has a section, the texts below "Delete section" for several, one and no member, the alert after the deletion with the number and unchanged without members, and the reflow at 320 px and at 390 px with text at 200 %. Intake added that the line is also missing while no section exists, and that the warning `section-delete-pending` stays.

## Goals / Non-Goals

**Goals:**
- Every number on the list, in the text below "Delete section" and in the alert comes from one source, so they agree with each other and with the chip "No section" of the member list.

**Non-Goals:**
- The list "Members" in the form of a section and its warning about unsaved changes.
- Numbers per section on other pages.
- Any change to the server, the API or the generated client.

## Decisions

### Numbers come from the member list of the API

The open question of the issue asked whether the list of sections returns the numbers or a route of its own does. Neither: the client counts the members from `GET /api/members` through `useListMembers`, which it already has. The list of sections and the form of a section load it next to the sections in their loaders with `getListMembersQueryOptions`, as the member list does. A section counts the members whose `sectionId` is its `id`, and the line counts those whose `sectionId` is missing or null, through `inSection(member, 'none')`. `inSection` moves from the folder of the member list to `client/src/lib/sectionFilter.ts`, next to a `countMembers` that counts with it. The list of sections, the form of a section and the chips of the member list all count through it, so the numbers always agree with the chip "No section".

Alternatives rejected:
- A field `memberCount` on `Section`: the move route answers with `Section` too and its answer replaces the cache, so it would have to count as well. The number without a section belongs to no row, so `GET /api/sections` would need an envelope that breaks every caller. `Section` also reaches the overview of a gathering through `responses.rs`.
- A route of its own such as `GET /api/sections/counts`: a second request and a second source that can disagree with the member list, for numbers the client already has.

Not architecturally significant: no operator and no running instance notices where the client counts, because the API stays as it is.

### The number of the alert travels with the name

`DeleteSection` knows the number it shows below its heading. `onDeleted` passes it on, and `SectionForm.done()` navigates with `{ deleted: name, deletedMembers: count }` in the state of the navigation. `HistoryState` in `client/src/router.ts` gains `deletedMembers`. The list chooses the text of the alert from it. A DELETE that answers 404, which the form already treats as done, shows the same alert with the number the form knew.

Not architecturally significant: it stays inside the client.

### Delete waits for the number

The button "Delete section" stays disabled until the members are loaded, so the alert never lacks its number. The text keeps the number it showed when the withdraw period started until the deletion ends, and keeps it after a successful deletion while the form is still shown, with the button disabled. The alert after the deletion names that number. A refetch of the members during the period or after the deletion, failed or not, changes neither. When they fail to load, `LoadFailed` stands where the text would be and offers "Try again". The list of sections treats a failed member list like a failed section list and shows `LoadFailed` in place of the list, as the member list does with its two queries. The page action "Add section" and the page "No sections yet" need no members, so they follow the sections alone, and without a section a failed member list shows no alert.

Not architecturally significant: it is behaviour of one page.

### Fresh members after a deletion

`SectionForm.done()` also invalidates `getListMembersQueryKey()` after a deletion, because the server sets `section_id` to null for every member of the deleted section. It awaits the invalidated members before it invalidates the sections. Navigation follows the invalidated sections at once, and the loader of the list finds both fresh. The page of the form keeps the deleted section once the DELETE has answered, so it never redirects to the list without the state of the alert, even when the sections refetch while `done()` waits for the members or while the loader of the list loads members that failed. The list then opens once with the alert. The list of sections then shows them in its line, and "Show these" opens a member list that shows them too, although its route has `shouldReload: false`.

Not architecturally significant: cache handling in the client.

### Texts and plurals

The catalogs `server/locales/en.ftl` and `server/locales/de.ftl` select by `$count` with `[0]`, `[one]` and `*[other]`, as `invitations-sent` does. New keys: `sections-member-count` for the row, `sections-unassigned` for the line, `sections-unassigned-show` for "Show these" and `section-delete-consequence` for the text below "Delete section". `sections-deleted` gains the variable `$count` with the variants of the alert and keeps "{ $name } was deleted." for `[0]`. `section-delete-pending` does not change.

Not architecturally significant: texts of the interface.

### Layout follows the rows of the list

The row keeps its grid with the name first and the move buttons last. The number sits next to the name when the list is wide enough and below it otherwise, decided by a container query on the list as "Columns follow the width of the list" of the user interface requires. The name keeps `min-w-0` and `wrap-anywhere` so that a long name wraps inside the row. The line below the list sits outside the card with the rows, and "Show these" is a `Link` of TanStack Router with `search={{ sections: 'none' }}`, styled like every link on a page.

Not architecturally significant: layout of one page.

### Architecture documentation

No arc42 section changes. The building block view keeps `sections` with the same interface and dependencies, and the crosscutting concept already says that deleting a section leaves its members without one. No decision record is drafted, because no decision above is significant.

## Risks / Trade-offs

- [The number in the alert may be off by a member another organizer moved during the ten seconds] → Accepted. The text below the button showed the same number, and the list right below the alert shows the fresh count in its line.
- [Every visit of the list of sections now loads every member] → The member list already loads all of them in one request, and an ensemble has some hundred members at most.
