# Design

## Context

See [proposal.md](proposal.md) for the motivation. `DownloadOverview.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` renders a shadcn `Button` around a plain link to `/api/gatherings/{id}/overview.csv?language=…`. Three facts of the current code shape the approach:

- The generated function `overviewCsv` reads the answer with `text()`, which drops the byte order mark that "Format of the CSV file" requires.
- The server names the file in `Content-Disposition`, as an ASCII fallback in `filename` and in full in `filename*=UTF-8''…`.
- The hook `useSubmission` checks the session after each failure, and an ended session then leads to the sign-in page.

`CalendarDownload.tsx` in `client/src/participation/` already hands a fetched file to the browser through an object URL.

## Goals / Non-Goals

**Goals:**

- The page learns whether the download worked, and the saved file keeps every byte and its name.

**Non-Goals:**

- The content of the file, the server and the export on the page of a member.
- The reaction to an expired session elsewhere. A later request of the page, such as a reload of its data, still leads to the sign-in page.

## Decisions

### The page fetches the file

The issue decides that the overview stays and that the organizer learns of the failure. The attribute `download` alone would keep the page, but the page would not learn of the failure. So a press on the link prevents the navigation, fetches the address with `fetch` and `getOverviewCsvUrl`, and saves the answer as a blob. The blob keeps the byte order mark. Adding the mark again to the text of `overviewCsv` was the alternative, but it would repeat a rule of the server in the client.

### The name comes from the answer

The client decodes `filename*` of `Content-Disposition`. Building the name in the client would repeat the rule of "Name of the CSV file". An answer with status 200 without that name is no file of Adunata and counts as a failure.

### The control stays a link

It keeps its address, its label, the notice that describes it and its place in the order of the keyboard. "Download link on the overview" therefore holds unchanged. A button would fit a script as well, but it would change that requirement for no gain to the organizer.

A press with Ctrl, Cmd or Shift stays with the browser, as in `SkipLink.tsx`. It opens the address in a new tab or window, so the overview stays without the script and a failure shows its answer there. An alert of an earlier failure stays too, because the page does not learn whether the file arrived in the other tab.

### No check of the session after a failure

The control does not use `useSubmission`, because its check of the session would replace the overview with the sign-in page after a 401. The component keeps the state of the failure itself and runs the request through `succeeded` in `client/src/lib/succeeded.ts`. An option on the hook was the alternative, but the link needs nothing else from it. The link is never disabled, so the focus stays on it and needs no return.

### Alert like the other actions

The alert follows `TakenOutList.tsx`: a `div` with `role="alert"` and `empty:hidden` that is always in the page, with `<Alert variant="error">` and `error-unexpected`. It stands below the row of link and notice and is no wider than the reading width.

### One shared way to save a file

The steps from blob to saved file move from `CalendarDownload.tsx` into one function in `client/src/lib/`, which both components call.

## Architecture documentation

The [building block view](../../../../docs/arc42/05-building-block-view.md#important-interfaces) names the places where the client sends a request without the generated code. It names the download of the CSV file there instead of the link, because the link takes its address from the generated `getOverviewCsvUrl` and only the `fetch` is written by hand.

No other section changes. The user interface section of the [cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) holds the subject of these decisions, and its rules stay true. Its sentence "Every other control calls it through `useSubmission`" speaks of the hook `useFocusAfterSave` and of controls that disable their pressed button while the request runs. This link is never disabled, so the sentence does not cover it. No decision needs a record, because that section holds the subject and no existing record changes.

## Risks / Trade-offs

- [The browser holds the whole file in memory before it saves it] → The file has one row per invitation and stays small.
- [An organizer with an expired session reads only "Something went wrong. Try again."] → The issue asks to keep the page, and the next request of the page for its data leads to the sign-in page.
