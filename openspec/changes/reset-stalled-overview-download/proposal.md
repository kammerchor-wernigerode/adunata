# Proposal

## Why

The overview of a gathering remembers whether its CSV download runs and whether the last one failed. An organizer who goes straight to another gathering can meet the state of the first one there, so an alert shows that nobody caused or a press does nothing. When a connection stalls, every further press is ignored without an alert until the browser gives up.

## What Changes

- The state of the download belongs to one gathering. Another gathering shows neither the alert nor the running download of the first one. After a return to the first gathering, its download still counts as running, and a failure in the meantime shows there. An alert that shows when the overview opens is not announced as a change.
- The state also belongs to the organizer who started the download. Another organizer who signs in afterwards in the same tab does not meet it.
- A download that has not finished after 30 seconds counts as failed. The overview shows the alert it shows for any other failed download, and the next press starts a new download.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: New requirements describe the state of the download per gathering and the time limit of the download. They build on the requirements "Alert after a failed download of the overview" and "One download of the overview at a time" of the change `keep-overview-on-failed-download`.

## Impact

- Client: `DownloadOverview.tsx` and `Overview.tsx` of the page of a gathering, a new hook `useOverviewDownload.ts` next to it and the tests of the overview.
- Server, API, catalogs, dependencies and architecture documentation do not change.
