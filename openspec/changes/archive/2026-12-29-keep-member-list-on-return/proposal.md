# Proposal

## Why

An organizer who searches or filters the member list and opens a member finds the unfiltered first page on the way back. Someone who edits several members of one section sets the search and the filters again after each member.

## What Changes

- The member list keeps its search, the filter "Show", the chips of the group "Sections" and its page when an organizer returns from the form of a member or of a new member. The ways back are "Cancel", "Save", the deletion of the member, the link "Members" in the breadcrumbs and Back in the browser.
- "Members" in the header starts again. It also clears the search, the filter "Show" and the page when the member list is already open.
- The kept state ends when the organizer opens a page outside the members, reloads the page or signs out.
- A page behind the end of the list shows the last page that exists.
- After a deletion the address of the member list keeps the chips. It still never holds the name of the member.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: New requirements for the return to the member list, for starting again, for the end of the kept state, for the privacy of the search term and for a page behind the end. "Alert after deleting a member" allows the chips in the address.

## Impact

- Client only: the member list, the form of a member, the page of a member, the breadcrumbs, the navigation of the organizer area, the router and a new store in the domain module `roster`.
- No change to the API, the database, the texts or the dependencies.
