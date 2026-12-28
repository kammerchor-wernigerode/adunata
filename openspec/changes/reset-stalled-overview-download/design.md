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

### A key per gathering on the download

`Overview.tsx` renders `<DownloadOverview key={gathering.id} … />`. React then mounts the component anew for another gathering, with a fresh ref and fresh state. The end of an earlier download reaches only the component that has left the page, so it shows nothing. `index.tsx` of the same route already gives `DeleteGathering` and `InvitationActions` a key for the same reason.

`remountDeps` on the route, as the neighbouring routes for edit, invite and line-up set it, was the alternative. It would also reset search, filters and sorting of the overview, which the issue does not ask for.

### A download goes on after the organizer leaves

The organizer asked for the file, so it is still saved when it arrives later. Ending the request on leaving was the alternative, but it would lose a file without a word.

An organizer who returns to the first gathering while its download still runs can start a second one. That costs at most a second copy of the file, because the request only reads. The rule for "a request that must not run twice" in the user interface section of the [cross-cutting concepts](../../../docs/arc42/08-cross-cutting-concepts.md#user-interface) therefore does not apply, and the state needs no place outside of the page.

### Time limit through `AbortSignal.timeout`

`saveFrom` passes `signal: AbortSignal.timeout(…)` to `fetch`, with the 30 seconds in a named constant in `DownloadOverview.tsx`. The signal ends the wait for the answer and also the reading of the body with `blob()`. Both then reject, and `succeeded` already turns a rejection into a failure. So the alert, the end of `running` and the next press need no further code. A timer with an `AbortController` was the alternative, but it repeats what the browser offers.

### 30 seconds

The file has one short row per invitation. A file of 200 kB, far more than an overview of several hundred members needs, takes about 25 seconds at 64 kbit/s. A longer limit would leave the organizer longer without an answer when the connection has stalled.

### Tests trigger the limit themselves

The tests replace `AbortSignal.timeout` with a spy that returns the signal of an `AbortController` and abort it at the moment they choose. They check that the spy was called with 30,000 ms. So no test waits for the limit. A spy fits better than fake timers of Vitest, because those do not control `AbortSignal.timeout`.

## Architecture documentation

No section of `docs/arc42/` changes. The [building block view](../../../docs/arc42/05-building-block-view.md#important-interfaces) already names the download as a request that the client sends by hand, and that stays true. No decision needs a record. The user interface section of the cross-cutting concepts holds the subject of state and failures in the client, its rules stay true and no existing record changes.

## Risks / Trade-offs

- [A connection that is slow but alive can need more than 30 seconds] → The limit leaves ample room for the size of the file. The organizer sees the alert and can press again, or open the link in a new tab, where the limit does not apply.
