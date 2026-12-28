# Design

## Context

See [proposal.md](proposal.md) for the motivation. `DownloadOverview.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` keeps `running` in a ref and `failed` in state. `Overview.tsx` renders it without a key. When only the id in the address changes and the overview of the next gathering is in the cache, React keeps the component and with it both values. The function `saveFrom` calls `fetch` without a signal, so a stalled request holds `running` until the browser gives up.

The change `keep-overview-on-failed-download` describes the alert and the single download at a time. This change adds to its requirements and changes none of them.

## Goals / Non-Goals

**Goals:**

- Both wrong states disappear with the means that React and the browser offer.

**Non-Goals:**

- Search, filters, sorting and notices of the overview when an organizer goes straight to another gathering. They stay as they are.
- A sign of progress while a download runs, a button to cancel it and an automatic second attempt.
- A time limit for other requests, such as the calendar file or the export of a member.

## Decisions

### The state of each download lives outside of the page

The hook `useOverviewDownload` next to `DownloadOverview.tsx` keeps one entry per organizer and gathering in a map in memory, which is `running` or `failed`. The component reads the entry of its gathering through `useSyncExternalStore`. Another gathering has an entry of its own, so it shows neither the alert nor the running download of the first one. A successful download removes its entry, and a failed one keeps the mark `failed` until the next press or until the client loads anew. `useInvitationSend.ts` keeps the running send of invitations in the same way.

The user interface section of the [cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) asks for this place, because a second download must not start and the page can mount anew while the first one runs. After a return the page still knows the running download, and a failure in the meantime still shows.

The id of the signed-in organizer is part of the key, because signing out does not load the client anew. Without it, the next organizer in the same tab would see an alert that they did not cause, or a press would do nothing. Clearing the map on signing out was the alternative, but a download that fails after that would write its entry again.

The alert of a failure stays on its gathering until the next press or until the client loads anew. The requirement "Alert after a failed download of the overview" already removes it only on the next press.

Three alternatives were considered:

- State inside `DownloadOverview` with a key per gathering gives another gathering a fresh state. It also forgets a running download on a return, so a second one could start and a late failure would show nowhere.
- `remountDeps` on the route has the same gap. It would also reset search, filters and sorting of the overview, which the issue does not ask for.
- Removing the alert when the organizer leaves needs an effect and a rule for a failure that nobody has seen yet.

### An alert that shows on opening has no live role

The capability `user-interface` asks in "Alert" that an alert present when the page loads is not announced. `DownloadOverview` therefore remembers whether it mounted with a failed download and leaves `role="alert"` off until the next press. The press removes the alert and sets the role at once, so the region exists before the next failure, as "Alert after a failed download of the overview" asks. `Overview.tsx` gives `DownloadOverview` the gathering as key, so that going straight to another gathering counts as opening its overview. The key holds only this mark, while the state of the download stays outside of the page.

### A download goes on after the organizer leaves

The organizer asked for the file, so it is still saved when it arrives later. Ending the request on leaving was the alternative, but it would lose a file without a word.

### Time limit through `AbortSignal.timeout`

`saveFrom` passes `signal: AbortSignal.timeout(…)` to `fetch`, with the 30 seconds in a named constant in `useOverviewDownload.ts`. The signal ends the wait for the answer and also the reading of the body with `blob()`. Both then reject, and `succeeded` already turns a rejection into a failure. So the alert, the end of the running download and the next press need no further code. A timer with an `AbortController` was the alternative, but it repeats what the browser offers.

### 30 seconds

The file has one short row per invitation. A file of 200 kB, far more than an overview of several hundred members needs, takes about 25 seconds at 64 kbit/s. A longer limit would leave the organizer longer without an answer when the connection has stalled.

### Tests trigger the limit themselves

The tests replace `AbortSignal.timeout` with a spy that returns the signal of an `AbortController` and abort it at the moment they choose. They check that the spy was called with 30,000 ms. So no test waits for the limit. The entries in memory outlive a page, so the tests of the download clear them after each test. A spy fits better than fake timers of Vitest, because those do not control `AbortSignal.timeout`.

## Architecture documentation

No section of `docs/arc42/` changes. The [building block view](../../../../docs/arc42/05-building-block-view.md#important-interfaces) already names the download as a request that the client sends by hand, and that stays true. No decision needs a record. The user interface section of the cross-cutting concepts holds the subject of state and failures in the client, its rules stay true and no existing record changes.

## Risks / Trade-offs

- [A connection that is slow but alive can need more than 30 seconds] → The limit leaves ample room for the size of the file. The organizer sees the alert and can press again, or open the link in a new tab, where the limit does not apply.
