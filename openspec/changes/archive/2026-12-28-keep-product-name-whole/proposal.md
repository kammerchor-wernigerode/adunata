# Proposal

## Why

On a narrow screen the product name in the header of a page without navigation breaks inside the word. The sign-in page is the first page a person sees, and at 320 px it can show `adunat` on one line and `a` on the next.

## What Changes

- Without a name of the ensemble, "Adunata" stays on one line with the language select beside it at 320 px and at 360 px.
- The word also stays whole when the header shows the link "To the gatherings", in German "Zu den Treffen".
- In a wider typeface or larger text the word stays whole too, and the language select moves to the next row where it does not fit beside it.
- A long name of an ensemble still wraps beside the language select.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: gains a requirement that the product name in the header of a page without navigation stays whole.

## Impact

- `client/src/app/PageHeader.tsx` and `client/src/app/EnsembleName.tsx` change their layout classes.
- `client/e2e/language.e2e.ts` gains tests.
- The header of the organizer area, the language select, the server and the dependencies stay as they are.
