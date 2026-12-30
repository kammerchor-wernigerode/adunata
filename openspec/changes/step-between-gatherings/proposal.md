# Proposal

## Why

Organizers check gatherings one after the other, for example after they entered a season. From the page of a gathering they have to return to the list, find their place and open the next one. Two links on the page save this detour.

## What Changes

- The page of a gathering shows a link to the previous gathering and one to the next above its place and title.
- The links run through all gatherings in time order, cancelled and ended ones included, no matter where the organizer came from.
- Each link shows an arrow and the title of its target on one line, shortened with an ellipsis where it does not fit.
- At the first and at the last gathering the link without a target stays visible and is disabled.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: gains the two links, their order, their look, their names and their state while the list of gatherings is missing. The requirement about the areas of the page names them as an exception from the complete head. The requirement about the time between a deletion and the list tells a list that is already loaded from one that is not.
- `user-interface`: secondary data that only give a link its target need no area and no skeleton. The overview of a gathering starts with the two links where other pages have their main heading. The list of gatherings behind the links joins the data that fail without a message.

## Impact

- Client: the page at `client/src/routes/_organizer/gatherings/$gatheringId/`, its skeleton and one exported comparison in `client/src/routes/_organizer/gatherings/-components/projectGroups.ts`.
- Catalogs: new texts in `server/locales/en.ftl` and `server/locales/de.ftl`.
- API, database and dependencies stay as they are. The page additionally requests `GET /api/gatherings`.
- Documentation: section 8 of the architecture documentation.
