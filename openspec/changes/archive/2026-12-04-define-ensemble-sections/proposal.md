# Proposal

## Why

Ensembles sort their members into voice or instrument groups, such as soprano and alto or first violin and horn. Adunata knows no such group, so an organizer cannot record which groups the ensemble has and no later page can show them.

## What Changes

- Organizers keep a flat, ordered list of sections of the ensemble. The German interface says "Register", the English one "Section".
- A section has a name of 1 to 100 characters that no other section has, ignoring case, and a position in an order that organizers set.
- The header gains a third entry "Einstellungen" after the members. It opens the list of sections at `/settings/sections`.
- The list adds, renames, moves up and down and deletes sections. Deleting uses the withdraw period of ten seconds, as for a member.
- A saved or deleted section is confirmed by a success alert on the list.
- The server gains a feature module `sections` with its table, its routes for organizers and a route that moves a section by one place.
- The glossary gains the term Section.

## Capabilities

### New Capabilities
- `ensemble-sections`: the sections of an ensemble, their names and their order, and the pages where organizers keep them.

### Modified Capabilities
- `user-interface`: the requirement "Header" names the third entry "Einstellungen".

## Impact

- Server: new module `server/src/sections.rs`, merged in `server/src/api.rs`, and a migration `server/migrations/0008_create_sections.sql`.
- Client: new routes under `client/src/routes/_organizer/settings/sections/`, a new entry in `client/src/components/OrganizerNavigation.tsx` and new messages in `server/locales/de.ftl` and `server/locales/en.ftl`.
- API: `GET` and `POST /api/sections`, `PUT` and `DELETE /api/sections/{id}` and `POST /api/sections/{id}/move`, for organizers only.
- Docs: `docs/arc42/05-building-block-view.md`, `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/12-glossary.md`.
