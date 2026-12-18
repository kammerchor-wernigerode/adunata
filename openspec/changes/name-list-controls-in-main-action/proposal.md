## Why

The scenario "Main action" of the capability `user-interface` gives the page colour to every button that acts on a list. The requirement "Controls of a list on the page colour" of the same capability names search, filters and sorting, but its list is open, so the buttons "Previous" and "Next" that turn the pages of a list could count as such controls too. These buttons have the surface colour, so a review that follows either text reports them as a fault that is none.

## What Changes

- The scenario "Main action" names search, filters and sorting as examples of the controls of a list, as the requirement "Controls of a list on the page colour" does, and refers to that requirement for their colour, instead of giving every button that acts on a list the page colour. Each of these controls keeps its edge. The exceptions of that requirement, the same controls inside a form and a chosen chip, then hold for the scenario too.
- The scenario says that the buttons "Previous" and "Next" that turn the pages of a list have the surface colour and an edge, like every other button that is no control of a list in the sense of that requirement.
- The requirement "Controls of a list on the page colour" says that "Previous" and "Next" are no controls of a list in its sense and keep the surface colour and an edge. A new scenario of that requirement checks them on the member list.
- An end-to-end test checks the colour and the edge of "Previous" and "Next" in light and in dark colours.
- No colour of a page changes and no code under `client/src` changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the scenario "Main action" of the requirement "Primary colour" names search, filters and sorting and refers to the requirement "Controls of a list on the page colour" for their colour, instead of naming every button that acts on a list. The requirement "Controls of a list on the page colour" names "Previous" and "Next" as buttons that keep the surface colour and gains the scenario "Paging buttons on the surface colour".

## Impact

- `openspec/specs/user-interface/spec.md` once the change is archived.
- `client/e2e/member-list.e2e.ts` gains a test of the paging buttons.
- No code under `client/src`, no interface text and no documentation outside the spec changes. `client/src/components/Paging.tsx` already renders "Previous" and "Next" with the surface colour.
