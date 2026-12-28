# Design

## Context

See proposal.md for the motivation. `Overview.tsx` keeps the chosen grouping in the state of the component, starts it with `status` and derives the grouping it shows on each render. That derivation already turns `section` into `status` while the overview has no section. The sections arrive with the rows in the response of the overview, so they are unknown when the state starts.

## Goals / Non-Goals

**Goals:**

- The grouping at the start follows the sections through the derivation that exists.

**Non-Goals:**

- No stored choice, neither on the device nor on the server nor in the address.
- No change to the options of "Group by", to the groups themselves or to "Sort by".
- No change to the response page or its list of people who come.

## Decisions

### The issue settles the behavior

- The overview opens grouped by section when the instance has sections and grouped by status when it has none.
- An organizer can choose another grouping, which holds while the page is open. Adunata does not remember it.
- The list of people who come on the response page stays as it is.

### The state starts with `section`

The state starts with `section` instead of `status`, and the existing fallback to `status` covers an instance without sections. The alternative is an effect that sets the grouping once the data has loaded. It would render the rows by status first and could overwrite a choice after a refetch.

### Without a choice the grouping follows the sections

When the first section appears while the page is open and the organizer has chosen nothing, the next load of the overview groups the rows by section. This follows from the derivation and matches what a reload of the page shows. Freezing the grouping of the first load would need more state for a rare case.

### Every section counts, not only those with invited members

The default depends on whether the ensemble has a section, as the issue says and as the option "Section" already does. When no invited member has a section, all rows stand under "No section", in German "Ohne Register". A default that also looks at the rows would be a second rule that the issue does not ask for.

### Architecture documentation

No section of `docs/arc42/` changes, because the change adds no building block, no data flow and no concept. No decision needs a record, because each concerns the behavior of one page and none changes an existing record.

## Risks / Trade-offs

- [The rows show no section while they are grouped by it, so tests of the section in a row find nothing at the start] → These tests choose "Status" first.
- [End-to-end tests share one instance, so a section of one test changes the grouping at the start in another] → A test that depends on a grouping chooses it.
