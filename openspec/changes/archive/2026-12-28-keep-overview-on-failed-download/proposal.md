# Proposal

## Why

An organizer who presses "Download CSV" loses the overview when the download fails, for example because the session has expired or the gathering was deleted in the meantime. The browser then opens the error answer in place of the page.

## What Changes

- A failed download leaves the overview on the screen with its search, filters and rows.
- The overview shows "Something went wrong. Try again." as an error alert next to the link, as its other actions do.
- A press while a download runs starts no second download.
- A press with Ctrl, Cmd or Shift still opens the link in a new tab or window, as the browser does with any link.
- A successful download gives the same file under the same name as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: "Overview as a CSV file" says that a failed download keeps the overview. New requirements describe the alert, the single download at a time and the press with a modifier key.

## Impact

- Client: `DownloadOverview.tsx` of the overview, and `CalendarDownload.tsx`, which shares the code that hands a file to the browser.
- Architecture documentation: the building block view names the download as a request that the client sends by hand.
- Server, API, catalogs and dependencies do not change.
