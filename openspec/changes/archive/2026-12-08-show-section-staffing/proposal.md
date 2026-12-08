# Proposal

## Why

An artistic director prepares a gathering by asking which section is thin, which is full and who has not answered. The overview of a gathering can filter its list by section, but it shows no count per section next to the others. The director has to choose each section in turn and read the count above the list.

## What Changes

- The overview gets the block "Staffing", in German "Besetzung", between the summary and the search field. It has one row per section with one box per invited member in groups of five, a sentence with the counts per status and two buttons that filter the list.
- In a narrow container the block folds. The device remembers a fold choice for every gathering.
- The empty list of sections in the settings gains a sentence that names the block.
- The work stays in the client. The overview data already carries every section in order and the section of each row.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: the overview gains the block of the staffing of the sections.
- `ensemble-sections`: the list without sections names what sections give the overview.

## Impact

- `client/src/routes/_organizer/gatherings/$gatheringId/-components/`: a new component for the block, its storage of the fold choice next to it, and `Overview.tsx`, which places it and shares its filter state.
- `client/src/routes/_organizer/settings/sections/index.tsx`: the empty list.
- `server/locales/en.ftl` and `server/locales/de.ftl`: new texts.
- No change to the server, its API or the data.
