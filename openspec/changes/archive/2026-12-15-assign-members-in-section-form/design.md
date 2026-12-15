# Design

## Context

See proposal.md for the motivation. Today `SectionForm.tsx` serves `/settings/sections/new` and `/settings/sections/<id>` with the field "Name" and the buttons in the flow of the form. `server/src/sections.rs` takes a `SectionChange` with only `name` on `POST /api/sections` and `PUT /api/sections/{id}`. The section of a member is the column `members.section_id`, a foreign key with `ON DELETE SET NULL`, and only `server/src/members.rs` writes it today. The page "Edit line-up" in `client/src/routes/_organizer/projects/$projectId/line-up/index.tsx` already has a list to tick with `SearchField`, a chip choice "Show", a status line through `usePausedValue` and the sticking `ActionBar`. Its row `LineUpRow` is private to that route and typed to the line-up. The counts on the list of sections and in `DeleteSection.tsx` come from the cached query of `GET /api/members`, which `done` in `SectionForm.tsx` refreshes only after a deletion.

## Goals / Non-Goals

**Goals:**
- One request stores the name and the members of a section atomically.
- Concurrent edits by two organizers lose as little as possible.
- The client reuses the parts of "Edit line-up" without a shared list component.

**Non-Goals:**
- A button that ticks every shown member, a filter for members of another section, more than one section per member, parts below a section. The issue rejects them.
- A new text of the success alert. It stays "{name} was saved.".

## Decisions

### Decisions taken from the issue and intake

Each decision under "Decisions" of the issue holds as written, and the scope of intake settles its three open questions. The success alert keeps "{name} was saved.", in German "{name} ist gespeichert.", also when members changed. The list also names inactive members, unlike "Edit line-up". A new section starts with no tick. A refused name stores no change of the members and keeps the ticks in the form. The addition to the warning of the deletion holds while the time runs and while it stands.

### Extend the existing routes with two lists of ids

`SectionChange` gets `memberIds` and `removedMemberIds`, both `Vec<i64>` with `#[serde(default)]`, as `LineUpChange` in `server/src/projects.rs` does. `POST /api/sections` and `PUT /api/sections/{id}` keep their paths, answers and status codes. A body with only `name` keeps working, so nothing else that calls these routes changes.

Alternatives: a new route `PUT /api/sections/{id}/members` would split name and members into two requests and break "together or not at all". A full list of the ticked ids would set the whole membership and silently clear a member whom another organizer put into this section after the form opened. The two lists only touch what this organizer changed.

### One transaction for name and members

`insert` and `rename` in `sections.rs` open a transaction, write the name and then call a new public function of `members`, say `members::assign_section(connection, section_id, member_ids, removed_member_ids)`, before the commit. The function returns at once when neither list holds an id that is not also in the other, as on a rename without ticks. The return only saves three statements, because with two empty lists the lock and both updates match no row anyway. Otherwise it first locks the rows of the members of both lists in the order of their ids, so two saves that touch the same members wait for each other instead of deadlocking. The lock also takes the rows of members whom the updates then skip, such as a member already in the section. Then it runs two updates. The first sets `section_id` to the section for the ids of `validation::only_in(member_ids, removed_member_ids)` only where the member is not in it yet, so a save locks a row that stays as it is but never rewrites it. The second sets `section_id` to `NULL` for the ids of `validation::only_in(removed_member_ids, member_ids)` only where `section_id` still is this section. An update by id skips an unknown or deleted id without error. A unique violation of the name rolls the transaction back before any member changes, and the existing retry in `add_section` and `change_section` runs the whole write again. Writing through `members` keeps the rule that each module owns its table and uses only what the other marks `pub`. `rename` and `insert` take a transaction instead of the pool, and the 404 of `rename` returns before the member update.

### Client: reuse parts, new private row

`SectionForm.tsx` keeps one form for both routes. It reuses `SearchField`, `FieldSet` with `FieldLegend`, `RadioGroup` with `RadioGroupChip`, `ActionBar`, `usePausedValue` with a pause of 500 ms, `matchesName`, `inSection` and `countMembers` from `client/src/lib/sectionFilter.ts`, and `LoadFailed`. The list with its search, choice, status line and empty state lives in a new component `MembersField.tsx` in `-components/` and the row in `SectionMemberRow.tsx` there, each one component per file. The capability `user-interface` puts controls that act on a list on the page colour, so the form spans several cards. The field "Name" has a card of its own. Legend, hint, search, choice and status line stand on the page colour below it, and the rows stand in a second card that ends with the `ActionBar`, which needs a card to stick in. While no list shows, the bar ends the card of the field "Name". The `<form>` and its disabling `fieldset` wrap both cards. `Section` lets a section follow a group of sections with the same band of 0.5rem as it follows a section, so the card of the deletion keeps its band on a narrow screen. The list and the page "Edit line-up" share no list component: their rows say different things, the line-up hides inactive members outside it and its save is a page of its own, so a shared component would need options for each difference.

The ticks are local state as on "Edit line-up", a map from member id to tick that holds only differences to the stored section. From it the form derives the two lists of ids for the save, the texts of the rows and the status line. Whether unsaved changes exist compares each entry with the section its member has now, so an entry that a refetch made equal to the stored state warns no more. "Selected" uses the set of ticked members taken when the search or "Show" changes, so a row stays in place after its checkbox changes. "No section" filters on the stored section, so it also stays stable. The member list stays in the order of `GET /api/members`, which sorts by last name and first name.

The search field stands inside the `<form>`. The list catches Enter in the search field with `preventDefault`, so the browser does not submit the form. Every other button inside the form that does not save has `type="button"`, the button "Try again" of the shared `LoadFailed` included.

`/settings/sections/new` loads the members and the sections, whose names the rows show, in its loader like `$sectionId` does, with `prefetchQuery`, so a failed load of either shows `LoadFailed` in place of the list instead of failing the route. "Save" then sends empty lists, also when a later load fails after ticks were set, because the organizer no longer sees them. The ticks stay in the state of the form and return with the list after "Try again". While the list does not show, the deletion warns of no unsaved changes.

`done` refreshes the query of `GET /api/members` after every save, not only after a deletion, before it opens the list. The counts there then show the saved state at once. It also refreshes the queries of projects and gatherings, as the form of a member does, because their line-ups and overviews name the section of each member.

`DeleteSection` gets a prop that says whether the list holds unsaved changes and appends the new sentence to the warning in both states. The sentence is a key of its own in `server/locales/en.ftl` and `de.ftl`.

### Texts

New keys in both catalogs cover the legend, the hint, the three row ends, the chips "No section" and "Selected", the parts of the status line with their plural forms and the button of the empty list. The empty list reuses `members-empty-search`, `members-empty-filter` and `members-empty-both` of the member list, which name the search term and the filter as the capability `user-interface` asks. "Show" and "All" reuse `members-filter` and `members-filter-all`, and "Inactive" reuses `member-inactive`. The status line takes its English parts from the issue and the plural forms from the prototype of the section form: "{n} of {total} selected", "one member moves from another section" or "{n} move from other sections", "one member loses its section" or "{n} lose their section".

### Architecture

The arc42 section [Building block view](../../../../docs/arc42/05-building-block-view.md) changes. `sections` depends on `members`, so the diagram gains `sections --> members`, the row of `sections` names `members` among its dependencies and the row of `members` names the function that sets the section of given members. No other section changes, because the data model and the runtime of other flows stay as they are.

Significance: no decision here is architecturally significant. Extending two routes with optional fields and writing a column through its owning module changes neither what an operator configures nor how a running instance behaves beyond the feature itself, so the change drafts no decision record.

## Risks / Trade-offs

- [One organizer moves a member into a section while another takes the same member out of it] → The removal only clears the section where the member still has this section, so the later move wins and nothing is lost silently.
- [A list of about 100 rows renders on every tick] → The list is small and "Edit line-up" does the same without trouble. No virtualization.
- [A save sends up to all member ids] → The lists only hold differences, and an organizer has a session. The server checks the session as for every other route of the sections and binds the ids as one array.
- [A future caller of the routes sends ids by accident] → Without the fields the routes behave as before, and the response stays the section.

## Migration Plan

No migration. The column `members.section_id` exists. The change `close-projects-wave-gaps` modifies "Notice while a section is deleted" too, and the delta here holds all of its text. Archive `close-projects-wave-gaps` first, so this delta replaces the requirement last and keeps the sentence about unsaved changes. Rollback is a revert of the code. Old clients keep working because the new fields are optional.
