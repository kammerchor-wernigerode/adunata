# Proposal

## Why

Below 62rem the dialog "Menu" does not fit the bars of the browser and the edges of the screen of a phone. The areas around the page turn dark at once while the backdrop fades, they stay dark for too long on closing, and on a phone held upright they cut off the light dialog at the top and at the bottom. In Chrome 133 on Android the dialog does not slide at all.

## What Changes

- Every page fills the whole screen of a phone and keeps its content clear of the Dynamic Island and the rounded corners. The links at its end stand above the home indicator.
- The sidebar, the skip link, the bar with the buttons of a form and the other dialogs keep clear of these areas too.
- In a window that is at least as high as wide and narrower than 30rem, and in every window narrower than 19rem, the dialog "Menu" is as wide as the window and has no edge. In every other window below 62rem it stays 18rem wide, plus the safe area on the left.
- The surface of the dialog continues under the bars of the browser, while its content stays inside the window.
- The colour around the page changes in step with the backdrop, for the dialog "Menu" and for every other dialog.
- The dialog slides in Chrome 133 too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: The dialog "Menu" changes its width, its edge and its extent. The room of the scroll bar follows the surface of a dialog as wide as the window. The width that decides the form leaves out the safe area, and so does the width of a destination. New requirements cover the safe area, the colour around the page and the place of page and dialog.

## Impact

- Client: `client/index.html`, `client/src/index.css`, `client/src/components/ui/` with `sheet.tsx`, `sidebar.tsx`, `dialog.tsx` and `alert-dialog.tsx`, `client/src/components/ActionBar.tsx`, `client/src/app/SkipLink.tsx`, `client/src/app/OrganizerMenu.tsx`, `client/src/app/LegalFooter.tsx` and the three dialogs that set their own height.
- Tests: `client/e2e/navigation.e2e.ts` and `client/e2e/frame.e2e.ts`.
- Documentation: section 8 of `docs/arc42/`.
- No change to the server, the API, the Content Security Policy or the dependencies.
