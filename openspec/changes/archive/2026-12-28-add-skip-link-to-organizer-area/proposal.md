## Why

A person who uses the keyboard without a screen reader tabs through the whole navigation before reaching the content, on every first load, after a reload and after a link from a mail. Landmarks and headings do not help there, because browsers offer no key for them, and every new destination makes the way longer.

## What Changes

- The organizer area gets one skip link, "Skip to main content", in German "Zum Hauptinhalt springen". It is the first element that Tab reaches, in the wide and in the narrow form.
- A press moves the focus to the main area. Address, history and the state of the history entry stay as they are.
- The link is hidden until it has the focus. Then it stands at the top of the window beside the start of the block of sidebar and frame, above the page, and shifts nothing.
- The main area shows no outline when it receives the focus this way.
- Pages in the narrow frame get no skip link. The focus after a change of the page stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: new requirements for the skip link, its press and its place. The order of the focus in the organizer area starts with the skip link.

## Impact

- `client/src/app/`: a new component for the link, `OrganizerFrame.tsx`, which renders it, and `PageBody.tsx`, whose `main` gets an `id` and loses its outline
- `server/locales/en.ftl` and `server/locales/de.ftl`: one text each
- `client/e2e/navigation.e2e.ts`: the new flow, and tests that count presses of Tab from the start of the page
- `docs/arc42/08-cross-cutting-concepts.md`: one rule of the user interface
- No new dependency and no change to the API
