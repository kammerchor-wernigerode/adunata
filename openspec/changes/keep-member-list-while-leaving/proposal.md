## Why

An organizer filters the member list by section and opens another page. While that page loads, the member list drops its chips, jumps to its first page and its status region announces the number of all members, so a screen reader reads a count that belongs to no choice of the organizer. The same route also never loads the members again when an organizer presses "Members" in the header while the member list is open.

## What Changes

- While another page loads, the member list keeps its chosen chips, its page, its visible count, its status region and the alert after deleting a member, until the other page is shown.
- Two chips chosen while the session check of the organizer pages runs still add up, and the disclosure "More filters" still opens when a later address chooses a chip.
- Pressing "Members", in German "Mitglieder", in the header while the member list is open loads the members again. Turning a chip on or off still loads nothing.
- The test "adds up two chips chosen while the session reloads" releases its held request also when an assertion fails.
- `member-roster` gains a scenario for the disclosure that opens with a later address and one for two chips chosen while the session check runs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: the member list keeps what it shows while another page loads, pressing "Members" on the open member list loads the members again, and the requirements "Disclosure of the section filter" and "Section filter in the address" of the change `filter-members-by-section` gain one scenario each.

## Impact

- `client/src/routes/_organizer/members/index.tsx`: the address the page reads, the loader and its reload rule.
- `client/src/routes/_organizer/members/members.integration.test.tsx`: new tests and the repaired test.
- `client/src/router.ts`: the mark in the history state that a chip of the member list wrote the address.
- No change to server, API, database, catalog or documentation.
