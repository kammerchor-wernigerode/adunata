# Proposal

## Why

The member list marks a chip of the group "Sections" as loading and bounds that mark by its own load. Several guards of that code have no test that fails without them, and one test can fail on a slow runner. A later edit can then break the rule unseen. The spec also covers "Reset search and filters" only for a chip that is on, while the page also resets an address that names a section it does not have.

## What Changes

- The test of a chip chosen while the reload of "Members" in the header runs waits until the router is idle, holds the request of the reload until after the chip and counts the calls of `invalidateQueries` for the members, one per run of the loader. It also waits until the member list is no longer fetching, which tells a skipped chip load from one that shares the running loader. Its title says what it asserts.
- The test of the reset on `/members?sections=999` also counts the requests and checks the search field and the list.
- A new test reloads through "Members" in the header, lets the reload settle, toggles two chips and expects no further request.
- The check of a repeated event in `startLoad` and the comparison `sameAddress` each get a test that fails without them, or go where no case through the page needs them.
- New tests choose a chip while another page loads and after the organizer left the member list and came back. Each fails without the guard it covers: the clause of `startLoad` that only a load of `/members` can be superseded, and the unsubscription of `startLoad` when the page unmounts.
- The capability `member-roster` gains a scenario for "Reset search and filters" on an address that names a section the page does not have.
- Two tests of the project page wait until the only alert sits in the section "Line-up" before they read its section.
- What an organizer sees does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: the requirement "Member list" gains the scenario "Reset with a section the page does not have". The requirement "Reload of the member list from the navigation" gains four scenarios: a chip after "Members" in the header, a chip while "Members" still loads, a chip while another page loads and a chip after the organizer left the member list and came back. The scenario "Other page shown" of the requirement "Member list while another page loads" applies only when the organizer chose no chip meanwhile.

## Impact

- `client/src/routes/_organizer/members/members.integration.test.tsx`: tests tightened and added.
- `client/src/routes/_organizer/members/index.tsx`: changes only where a guard serves no case and goes.
- `client/src/routes/_organizer/projects/projects.integration.test.tsx`: two tests wait for the alert in "Line-up" before they read its section. The members asked can fail before the sections, so for a moment the one alert sits in "Asked".
- No API, dependency, documentation or operator change.
