# Proposal

## Why

The overview of a gathering can group its rows by section, but it always opens grouped by status. An organizer who plans by section has to choose that again on every visit.

## What Changes

- The overview of a gathering for organizers opens with "Section", in German "Register", chosen in "Group by", in German "Gruppieren nach", while the ensemble has a section.
- Without a section it opens with "Status" chosen, as today.
- An organizer can still choose another grouping. The choice holds while the page is open and Adunata does not remember it.
- The list of people who come on the response page stays as it is, because only organizers see the section of a person.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: The grouping that the overview opens with follows whether a section exists. Scenarios that relied on "Status" as the grouping at the start name their grouping.

## Impact

- Client: `client/src/routes/_organizer/gatherings/$gatheringId/-components/Overview.tsx`.
- Tests: `overview.integration.test.tsx` next to that folder, `client/e2e/overview.e2e.ts` and `client/e2e/invitation.e2e.ts`.
- No change to the server, the API, the texts in `server/locales/` or the dependencies.
