# Proposal

## Why

The response page and the page behind a link to a project show an empty window below the header until their data are there. Members open them from a mail, often on a phone with a slow connection, and cannot tell whether anything happens. The capability `user-interface` asks for a skeleton after 1 second, but both pages load in a way that starts no clock.

## What Changes

- Both pages keep the main area empty for up to 1 second and then show a skeleton for at least 500 milliseconds. Data that arrive earlier show the page without a skeleton.
- The skeleton of the response page shows two cards, one for the gathering and one for the question with its answers.
- The skeleton of the page behind a link to a project shows a card for the project and two cards in the form of a gathering.
- The page behind a link to a project waits for the legal links within the same second.
- A gathering that moved into a project leads to the page of the project within one wait.
- Another link opened in the same tab takes the page of the first link away and starts its own clock.

The error page, the page of an invalid link and the warning about the last state stay as they are. The window before the app has started and the sign-in pages are out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: adds the wait of a page behind a link and the change to another link in the same tab.
- `responses`: adds the skeleton of the response page.
- `projects`: adds the skeleton of the page behind a link to a project, its wait for the legal links and the single wait of a moved gathering, and names the error page for a shown gathering whose link stops working.

## Impact

- Client: `client/src/routes/_public/invitation/`, `client/src/routes/_public/project/`, `client/src/participation/`, `client/src/components/PageSkeleton.tsx`, `client/src/hooks/loadingAnnouncement.ts` and `client/src/router.ts`.
- Tests: the integration tests of both pages and `client/e2e/loading.e2e.ts`.
- Documentation: section 8 of `docs/arc42/`.
- No change to server, API, catalog texts or dependencies.
