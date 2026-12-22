# Proposal

## Why

Adunata has no mark of its own. The browser tab shows the default sign of the browser, a phone that saves the page to its home screen gets a screenshot, and README and documentation open with plain text. People find the tab of Adunata among others only by reading its title.

## What Changes

- The client ships an icon, a white "a" in the serif typeface on the primary colour, for the browser tab and for the home screen of a phone.
- The header sets the name of the product in small letters, "adunata", like the wordmark. The name of an ensemble stays as the operator wrote it.
- README and the entry page of the architecture documentation open with the wordmark. It is the name in small letters under a wide, flat fermata and exists for a light and for a dark page.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: The requirement "Header" sets the name of the product in small letters. A new requirement covers the icon of the client.

## Impact

- `client/index.html`, new files in `client/public/`, `RootLayout`, `PageTitle` and the hook `useShownName`.
- `README.md`, `docs/arc42/README.md` and new pictures in `docs/images/`.
- No API, no setting and no dependency changes. The pages for sign-in and the mails stay as they are.
