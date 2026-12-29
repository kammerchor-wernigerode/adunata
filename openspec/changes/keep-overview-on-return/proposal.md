# Proposal

## Why

An organizer who searches, filters, sorts or groups the overview of a gathering and opens a member from the list finds the default list on the way back. Someone who goes through the pending members one by one sets the filter again after each member. The member list already keeps its state on such a return.

## What Changes

- The overview of a gathering keeps its search, all filters, "Sort by", "Group by" and the open or closed state of "More filters" when an organizer returns from a page of the same gathering. These pages are the page of one invitation, "Invite members", the line-up of the gathering, the line-up of a project opened from the overview and the form that changes the gathering.
- Every way back keeps the state: "Cancel", "Save", the breadcrumbs, the end of an action such as taking a member off the gathering and Back in the browser.
- The state belongs to one gathering. It ends when the organizer opens any other page, reloads the page or signs out. The gathering then opens with the defaults.
- A section chip that disappears while it is on stays off when it appears again, as in the member list.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: New requirements for the return to the overview, for the end of the kept state, for the privacy of the search term and for a section chip that disappears. "View of the overview" and "Grouping of the overview" no longer reset the choice on a return from a page of the same gathering.

## Impact

- Client only: the overview of a gathering, the router and a new store in the domain module `participation`.
- No change to the API, the database, the texts or the dependencies.
