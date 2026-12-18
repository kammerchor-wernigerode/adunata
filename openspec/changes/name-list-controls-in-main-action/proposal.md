## Why

The scenario "Main action" of the capability `user-interface` gives the page colour to every button that acts on a list. The requirement "Controls of a list on the page colour" of the same capability names only search, filters and sorting. The buttons "Previous" and "Next" that turn the pages of a list have the surface colour, so a review that follows the scenario reports them as a fault that is none.

## What Changes

- The scenario "Main action" names the controls of a list with the page colour as the requirement "Controls of a list on the page colour" names them: search, filters and sorting.
- The scenario says that the buttons "Previous" and "Next" that turn the pages of a list have the surface colour and an edge, like every other button.
- No colour of a page changes and no code changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the scenario "Main action" of the requirement "Primary colour" names search, filters and sorting instead of every button that acts on a list.

## Impact

- `openspec/specs/user-interface/spec.md` once the change is archived.
- No code, no interface text and no documentation outside the spec changes. `client/src/components/Paging.tsx` already renders "Previous" and "Next" with the surface colour.
