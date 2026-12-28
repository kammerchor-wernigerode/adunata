# Design

## Context

See [proposal.md](proposal.md) for the motivation. The page lives in `client/src/routes/_organizer/gatherings/$gatheringId/invitations/$invitationId/index.tsx`. It already reads `firstDay` and `lastDay` from the loaded gathering. Below `PageTitle` a `div` with `-mt-3 max-w-reading` holds two paragraphs, the link and the status with its note.

`PageTitle` takes a `subtitle`, a muted line directly below the heading. The page "Line-up at this gathering" fills it with `formatSpan(firstDay, lastDay, locale)`.

## Goals / Non-Goals

**Goals:**

- The page reuses the line of the page "Line-up at this gathering" and adds no component, style or text of its own.

**Non-Goals:**

- "Cancel" and "All settings" on other pages.
- The title of the gathering in the main heading. It would repeat the breadcrumbs and makes the heading four lines long at 390 px.

## Decisions

### The breadcrumbs are the only way up

The issue decides that the link goes away, because the breadcrumbs directly above lead to the gathering at every width. Main heading, name of the browser tab and breadcrumbs stay as they are.

### The days use `subtitle` of `PageTitle`

The issue decides on the days as muted text without a link, for every gathering, in the format and look of the page "Line-up at this gathering". The same property and the same function give exactly that. A paragraph in the page itself was the alternative, but it would repeat the style.

### The status keeps its place without the wrapper

With the link gone the wrapper holds only the status, so its classes move to that paragraph. The paragraph gets `-mt-2` instead of `-mt-3`, which leaves 0.5rem between days and status, the distance that link and status have today.

### The scenario about the long title checks the page

The main area no longer shows the title of the gathering, so no link is left there that wraps. The breadcrumbs above still show it. The scenario "Long title of the gathering" and its end-to-end test therefore check that such a title neither parts the two groups nor makes the page scroll sideways. Dropping the scenario was the alternative, but `openspec validate` refuses a modified requirement that leaves out a scenario of the current one.

### The focus test moves to "Save response"

The test 'leaves the focus on a link the organizer moved to while "Resend" ran' needs another control in the main area. "Save response" stays enabled while "Resend" runs. The test keeps its proof, that a failed request leaves the focus where the organizer moved it, and its name says "control" instead of "link". "Limits of the focus after a failed request" of `user-interface` speaks of any control, and its scenario with another link still holds for the links of breadcrumbs and navigation, so that requirement stays.

## Architecture documentation

No section of `docs/arc42/` changes. The [cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) describe breadcrumbs and two groups without this link. No decision needs a record, because each one concerns the content of a single page and changes neither the architecture nor an existing record.

## Risks / Trade-offs

- [An organizer used to the link looks for it below the heading] → The breadcrumbs stand directly above the heading and carry the title of the gathering.
