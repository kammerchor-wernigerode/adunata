# Proposal

## Why

Five modules of the client still keep state by hand, although the architecture names one place for each kind of state and Zustand as the library. They serve as a template for the next feature. One of them also keeps the ticked members and the search text of an invitation after the session of the organizer has ended, so the next person who signs in in the same tab can still find them.

## What Changes

- The open years of the gathering list, the fold of the staffing block, the folds of the line-up, the stored choices of an invitation and the record of sent invitations move to Zustand stores behind the shared storage adapter.
- The stored choices of an invitation are cleared when the session of the organizer ends, after signing out and after a session that expired. An organizer whose session expired in the step "Choice" starts the choice again.
- The three preferences of the device follow a change that another tab makes, and a choice that the browser refuses to store lasts until the page reloads. The choice "Order" of the gathering list already behaves like this.
- The architecture documentation names the language as the exception to the rule for a preference of the device and names only the gaps that are still open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: the stored choices of an invitation end with the session of the organizer.
- `gatherings`: open years follow another tab and outlast a refusal of the browser to store them.
- `responses`: the fold of the staffing block follows another tab and outlasts a refusal of the browser to store it.
- `projects`: a fold of the line-up follows another tab, also after a refusal of the browser to store it.

## Impact

- Client only: the five modules, the components that use them, `client/src/app/expiredSession.ts`, `client/src/app/useSignOut.ts`, the forms for members, projects, sections, settings and gatherings, the step "Choice" in `client/src/participation/invite/ChoiceStep.tsx` and the test helpers in `client/src/testing/`.
- `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/11-risks-and-technical-debt.md` and `docs/operating/personal-data.md`.
- No change of the server, the API, the texts or the dependencies.
