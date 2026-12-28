# Proposal

## Why

The page of one invitation shows two links to the same gathering, the breadcrumbs and a link below the main heading. The second one takes a line and leads nowhere new, while the page never says when the gathering takes place.

## What Changes

- The link with the title of the gathering below the main heading goes away. The breadcrumbs lead to the gathering at every width.
- The days of the gathering take its place as muted text, such as "Fri, March 12 – Sun, March 14, 2027". They show for every gathering, also for one that is cancelled or has ended.
- The status and the note on who changed the response stay below the days and above both groups.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: a new requirement describes the days on the page of one invitation. "Page of one invitation in two groups" names the days instead of the link, and its scenario "Long title of the gathering" no longer checks how the link wraps.
- `user-interface`: "Steps stay with the page" and "Order of the focus in two groups" no longer name the link.

## Impact

- Client: the page of one invitation, its integration test and `client/e2e/two-groups.e2e.ts`.
- Server, API, catalogs, dependencies and documentation do not change.
