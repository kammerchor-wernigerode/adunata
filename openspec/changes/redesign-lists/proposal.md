# Proposal

## Why

An organizer opens the gathering list to find the next gathering and see how many members have answered. Each row shows only title, span and location, so the organizer opens every gathering to learn where it stands. A cancelled gathering shows only a badge. The member list shows every member on one long page and says nothing after a member is deleted. The redesign gives both lists the structure of the prototype and of the overview, which already built the shared search field and tally bar.

## What Changes

- The gathering list shows each gathering as a row with a date block, the title as a link, the location and the state of its responses: a tally bar with the counts as text and a note about the deadline, "Noch niemand eingeladen." without invitations, or one sentence about the members told of a cancellation.
- The API `GET /api/gatherings` carries for each gathering the counts accepted, tentative, declined and pending, counted like the totals of the overview.
- The member list uses the shared `SearchField`, shows members as stacked rows instead of a table, pages through them with 25 per page, names the cause of an empty result with a reset, and opens with a success alert after a deletion.
- Failures while loading either list become an `Alert` of the kind `error`.
- Everything both lists do today stays: sections, years with their count and remembered state, the role, the filter chips, the copy button for inactive members and its own status region.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: "Gathering list" describes the new rows and the counts. A new requirement describes the counts of the list in the API.
- `member-roster`: "Member list" describes the rows, the count with paging and the empty result. A new requirement describes the alert after a deletion.
- `user-interface`: new shared requirements for the date block and for paging a list.

## Impact

- Server: `server/src/gatherings.rs` (`GatheringList`, `list_gatherings`), the generated OpenAPI client.
- Client: `client/src/routes/_organizer/gatherings/` (`index.tsx`, `-components/GatheringList.tsx`, a new date block), `client/src/routes/_organizer/members/index.tsx`, `client/src/routes/_organizer/members/-components/MemberForm.tsx`, catalogs `server/locales/de.ftl` and `en.ftl`.
- Docs: `docs/arc42/05-building-block-view.md`.
- No migration, no change to mails.
