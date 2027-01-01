# Proposal

## Why

Only the page of one gathering shows what it has after 1 second. On the list of gatherings, the form of a gathering and the page of one invitation the page before stays for as long as the data take, and a direct visit shows an empty main area. A failed list of projects also takes away the whole form of a gathering, although every other field could be filled in.

## What Changes

- The list of gatherings, the form of a new and of a stored gathering and the page of one invitation appear 1 second after the press at the latest, with a skeleton for what is missing.
- `user-interface` gains three rules that other pages can use: for a list whose title needs no data, for a form and for a title that needs no data.
- The list of gatherings shows its title and its actions at once. The device remembers from this list whether projects exist, also when none exists any more.
- The form of a gathering appears in one piece. When the list of projects fails, the form shows with a notice at the field "Projects" instead of giving way to the error page. A save still keeps the project from which the form was opened and the projects of a stored gathering.
- The page of one invitation requests the line-up together with the gathering and the overview.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the meaning of critical data gets an exception for a list and for a field of a form, and three rules for lists, forms and titles join it.
- `gatherings`: the list and the form get their loading states, and the list of projects is no longer critical for the form.
- `responses`: the page of one invitation gets its critical data and its skeleton.

## Impact

- Client: the routes of the list, of both forms and of one invitation below `client/src/routes/_organizer/gatherings/`, `GatheringForm.tsx`, three new skeletons and their tests, including `client/e2e/loading.e2e.ts`.
- Documentation: the concept of loading in `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the API, the database or the dependencies.
