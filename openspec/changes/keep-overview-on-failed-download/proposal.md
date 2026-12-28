# Proposal

## Why

An organizer who presses "Download CSV" loses the overview when the download fails, for example because the session has expired or the gathering was deleted in the meantime. The browser then opens the error answer in place of the page.

## What Changes

- A failed download leaves the overview on the screen with its search, filters and rows.
- The overview shows "Something went wrong. Try again." as an error alert next to the link, as its other actions do.
- A press while a download runs starts no second download.
- A successful download gives the same file under the same name as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: "Overview as a CSV file" says that a failed download keeps the overview. New requirements describe the alert and the single download at a time.

## Impact

- Client: `DownloadOverview.tsx` of the overview, and `CalendarDownload.tsx`, which shares the code that hands a file to the browser.
- Server, API, catalogs and dependencies do not change.
