# Design

## Context

Members are the pattern for every part. `server/src/members.rs` is a feature module with its table, its routes behind the extractor `Organizer` and field errors from `server/src/validation.rs`. On the client, `client/src/routes/_organizer/members/` holds the list, the form `-components/MemberForm.tsx` and the deletion with a withdraw period `-components/DeleteMember.tsx`. `client/src/components/OrganizerNavigation.tsx` holds the header entries. Texts live in `server/locales/de.ftl` and `server/locales/en.ftl`. The client already has an unrelated layout component `client/src/components/Section.tsx`.

## Goals / Non-Goals

**Goals:**
- An ordered list of sections that stays consistent under concurrent changes by several organizers.
- Reuse of the member patterns for list, form, deletion and alerts.

**Non-Goals:**
- Any link between members and sections, sections on other pages, parts of a section, projects, target sizes and restoring a deleted section. The issue leaves them out.
- A generic settings framework. "Einstellungen" opens the sections directly until a second setting exists.

## Decisions

### Decisions taken from the issue and intake
- The group is a `section` in code, specs and API. German says "Register", English says "Section".
- A section has only a name and a position. The list is flat.
- Names are unique ignoring case. A refused save marks the field, focuses it and says "Ein Register mit dem Namen Alt gibt es schon. Wähle einen anderen Namen."
- Sections live in the database and are kept in the interface. No setting of the instance names them and no switch turns them on or off.
- The header gets the third entry "Einstellungen" after the members, opening the list of sections.
- The texts, the move buttons, the status after a move, the focus rule, the empty state, the form, the deletion with ten seconds to withdraw and the alerts on the list are as the issue states them.
- A name has 1 to 100 characters after trimming, like the names of a member. A longer one is refused with `tooLong`.
- A saved section is confirmed by a success alert on the list, "Alt ist gespeichert.", with the name in the state of the navigation. Saving a member stays without an alert.
- Pages live under `/settings/sections`, `/settings/sections/new` and `/settings/sections/<id>`.
- English texts carry the meaning of the German ones. Where the member pages already have a term, such as "Withdraw deletion", the sections use the same.

### Table and constraints
Migration `0008_create_sections.sql` creates `sections` with `id`, `name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100)`, `position INTEGER NOT NULL` and `created_at`. A unique index on `lower(name)` enforces the unique name. A unique constraint on `position`, `DEFERRABLE INITIALLY DEFERRED`, lets a transaction swap two positions. Alternative: a fractional or gap-based position. Rejected, because a swap of neighbours is all the interface needs and integers stay readable.

### Concurrency
Every write that touches positions runs in a transaction that first takes a transaction-scoped advisory lock for the sections (`pg_advisory_xact_lock`). A lock on rows would not do, because two additions to an empty table lock no row and would take the same position. Adding takes `max(position) + 1` under that lock. Moving swaps the position of the section with its neighbour in the order under that lock. Deleting removes the row and leaves a gap, because only the order counts. Alternative: optimistic checks with a version. Rejected, because a list of a few sections never makes a lock costly and the lock needs no retry logic in the client.

### API
The routes follow those of the members: `GET /api/sections` lists the sections in order, `POST /api/sections` adds one, `PUT /api/sections/{id}` renames one and `DELETE /api/sections/{id}` deletes one. `POST /api/sections/{id}/move` with the body `{ "direction": "up" | "down" }` moves one by one place and answers with the whole list in its new order, so the client can name the new place from the response. A move past either end answers with the unchanged list and status 200. An unknown id answers 404. Every route needs the extractor `Organizer`. A taken name answers like a taken mail address, with the code `taken` and the stored name as `conflict`.

### Client
The routes sit in `client/src/routes/_organizer/settings/sections/` with `index.tsx`, `new/index.tsx` and `$sectionId/index.tsx`, and their own components in `-components/`. The form and the deletion follow `MemberForm.tsx` and `DeleteMember.tsx`. Names of new components start with `Section` only together with a further word, such as `SectionForm` or `DeleteSection`, so none collides with `client/src/components/Section.tsx`. Where the withdraw logic of `DeleteMember.tsx` can be shared without changing its behaviour, the builder extracts it rather than copying it.

### Architectural significance
None of these decisions is architecturally significant under ADR 0001. A new feature module follows ADR 0007 and a new table follows the existing migration concept, so an operator notices only a migration that runs on its own. No decision record is drafted.

### arc42 sections
- `05-building-block-view.md`: the module `sections` joins the feature modules in the diagram and the table, depending on `access` and `validation`.
- `08-cross-cutting-concepts.md`, Data model: the table `sections` written by `sections`, without relations.
- `12-glossary.md`: the term Section.

## Risks / Trade-offs

- [Two organizers rename to the same name at once] → The unique index decides and the loser gets `taken`.
- [A move against a list that another organizer changed] → The server answers with the current order and the client shows it.
- [Gaps in positions after deletions] → Positions are only compared, never shown. The status names the index in the returned list.

## Migration Plan

The migration only adds a table. Rolling back the binary leaves an unused table behind.
