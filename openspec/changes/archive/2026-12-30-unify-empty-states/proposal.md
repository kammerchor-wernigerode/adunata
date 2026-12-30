# Proposal

## Why

Each page answers an empty list in its own way: a titled card, a sentence, a heading alone or nothing. Some answers are wrong. The gathering list says "None yet." under "Upcoming" although gatherings took place, and a cancelled gathering without invitations says "Nobody matches the filters." although no filter is set. After a press on the button that resets a list the focus is lost.

## What Changes

- An empty state has one form per kind: a card with one button for the main content of a page, one sentence for a part of a page, a sentence with a button that resets for a search or a filter, and one sentence when nothing is left to do. All sentences are muted.
- The gathering list shows a card while neither a gathering nor a project exists. Otherwise "Upcoming" and "Without project" read "No upcoming gatherings.", "Current projects" reads "No current projects.", and "Past" and "Past projects" are left out when empty. "None yet." goes.
- The list of sections shows one shorter sentence.
- A cancelled or ended gathering without invitations shows "Nobody was invited." in place of its responses and leaves out the section of the invitations.
- The page behind a link to a project without a gathering shows "No upcoming gatherings."
- Both line-up editors answer an empty view, and a search in them quotes its term.
- The button that resets has one label, "Reset search and filters", on every list with a search and filters or views. It resets both, and the focus goes to a defined place.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: New requirements for the form, place and time of an empty state, for optional values, for the label of the button that resets and for the focus after it. "Empty list after filter or search" says what stays.
- `gatherings`: New requirement for the empty gathering list. The requirements for the sections, the head actions and the order of the list and for the focus after a failure of the responses change.
- `ensemble-sections`: The text of the list without sections and the label of the button that resets the list "Members" change.
- `responses`: New requirement for a closed gathering without invitations. The link to download and the search on the page "Line-up at this gathering" change.
- `projects`: New requirement for the page behind a link to a project without a gathering. The search on the page "Edit line-up" changes.
- `invitations`: The empty list of the step "Choice" gets the shared label and resets its view too.

## Impact

- Client and both catalogs only. No change to the API or the database and no new package.
- The shadcn component `empty` is copied into the client.
- The user interface section of the architecture documentation gets one rule.
