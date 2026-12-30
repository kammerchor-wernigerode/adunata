# Proposal

## Why

The chip "No section", in German "Ohne Register", disappears from the member list with the last member without a section, but the search parameter `sections` of the address can keep `none`. When a member without a section exists again, the chip turns itself on and the list jumps to page 1, although the organizer chose neither (issue #728).

## What Changes

- Once the member list is loaded and shows no chip "No section", the address loses `none`. `/members?sections=3,none` becomes `/members?sections=3`, and `/members?sections=none` becomes `/members`.
- This holds for the open list after a reload, for the return from the form of a member after a save or a deletion, and for a link that an organizer opens.
- The change of the address replaces the entry of the history, loads no members, organizers or sections, keeps the page of the list and moves no focus. The open dialog "Menu" of a narrow window stays open.
- While the members or sections reload, and after their last reload has failed, the address keeps `none`.
- A chip that appears again is off, also when a load of the list failed in between.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: gains the requirement that the address of the member list drops the chip "No section" once it is gone.
- `user-interface`: the dialog "Menu" also stays open when a page only changes its own address in place, and the requirement that every navigation closes it names this exception. A page that was still loading as the dialog opened closes it even if only its search parameters differ.

## Impact

- `client/src/routes/_organizer/members/index.tsx` and its tests in `members.integration.test.tsx`.
- `client/src/app/OrganizerMenu.tsx`.
- No change to the server, the API, the dependencies or the texts of the interface.
