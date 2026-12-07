## Why

An artistic director prepares a gathering by asking which section is thin, which is full and who has not answered. The overview of a gathering counts answers for the whole ensemble only. It does not say in which section a member sings or plays, and it cannot narrow the list to one section. Every member can now belong to a section, so the overview can use it.

## What Changes

- The overview data for organizers carries the section of each row and the sections of the ensemble in their order. The response page, the personal link and the list of attendees stay without any section.
- The further filters of the overview gain the group "Sections", in German "Register", with one chip per section and the number of its invited members, such as "Alto 3", and the chip "No section 1", in German "Ohne Register 1", last while an invited member has no section.
- The count above the list names the chosen sections like the other filters, and resetting the filters clears them.
- A row of the list shows the section of its member, as a column between name and status in a wide container and on a line of its own below name and status in a narrow one.
- Without any section the overview shows no section group and no section in its rows.

This change is a first slice of issue #162. The block "Besetzung", the select "Gruppieren nach", the CSV column and the sentence in the empty list of sections follow in later changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the overview for organizers shows, filters and counts sections.

## Impact

- Server: `server/src/responses.rs` adds the section to `OverviewRow` and the sections to `Overview`. The OpenAPI document and the generated client model change with them.
- Client: `rows.ts`, `OverviewFilters.tsx`, `OverviewList.tsx`, `RowList.tsx`, `InvitationRow.tsx` and the count in `client/src/routes/_organizer/gatherings/$gatheringId/-components/`.
- Catalogs: new texts in `server/locales/en.ftl` and `server/locales/de.ftl`.
- No migration, because `members.section_id` exists.
