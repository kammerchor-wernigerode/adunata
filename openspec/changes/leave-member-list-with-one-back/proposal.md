## Why

A chip of the group "Sections", in German "Register", marks the history entry of the member list, and the mark stays. "Members", in German "Mitglieder", in the header then leads to the same address with other state, so the router pushes a second entry `/members` and "Back" needs two presses to leave the list. The review of the change `keep-member-list-while-leaving` found three more gaps at the same place. A chip chosen during the session check may drop while another page loads. A failed reload may send a second request. Three tests count requests before a background reload could reach the mock.

## What Changes

- A chip change leaves nothing in the history entry that tells it apart from a click on "Members" in the header. Turning a chip on and off and then choosing "Members" adds no entry to the history and one press of "Back" leaves the list.
- A chip still loads nothing. "Members" in the header and Back or Forward within the member list still load the members again.
- A chip chosen right before choosing another page in the header stays chosen while that page loads, also while the session check is pending. The builder reproduces this first and changes nothing if it does not occur.
- A failed reload of the members sends one request `GET /api/members`, not two. The builder reproduces this first and changes nothing if it does not occur.
- The tests that count requests wait until no query fetches any more. New tests cover the history, Back and Forward within the list and a click on "Members" that supersedes a chip during the session check.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: adds requirements for the history of the member list, for chips chosen right before leaving it and for a failed reload from the navigation.

## Impact

- `client/src/routes/_organizer/members/index.tsx`: the chip navigation, the reload rule, the loader and the address the page reads while another page loads.
- `client/src/router.ts`: the history state loses the key `sectionChip`.
- `client/src/routes/_organizer/members/members.integration.test.tsx`: three tests wait for idle queries and new tests join them.
- No change to the server, the API or the look of the filter controls.
