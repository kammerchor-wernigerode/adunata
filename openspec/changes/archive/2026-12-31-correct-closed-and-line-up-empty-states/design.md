# Design

## Context

See `proposal.md` for the motivation. Both places borrow a text that a second place also uses:

|Text|Place that changes|Place that keeps it|
|-|-|-|
|`gatherings-cancelled-invitees` with the count 0|`OverviewContent.tsx`|`GatheringResponses.tsx`, the row in the list of gatherings|
|`line-up-empty`|`line-up/index.tsx` of a gathering|`ProjectLineUp.tsx`, the page of a project|

The rows of the overview leave out members who are taken out, and the server lists only members with an invitation on the page "Line-up at this gathering". So the client gets the same empty list in the common and in the rare case.

## Goals / Non-Goals

**Goals:**

- Each of the two sentences is true for every reason why its list is empty.

**Non-Goals:**

- Telling the reasons apart, or showing the list "Taken out" on a cancelled or ended gathering.
- The row of a cancelled gathering in the list of gatherings. Its counts leave out members who are taken out too, so "Nobody was invited." there has the same rare case. The capability `gatherings` specifies that text and the issue names only two places, so it stays.
- The section "Line-up" on the page of a project. It lists inactive members, so its sentence is true.

## Decisions

### One sentence that is true in both cases

The issue asks for a sentence that makes no claim about who was invited. "Nobody is at this gathering." uses the words of "At this gathering" and "Nobody at this gathering yet". The line-up page takes the sentence that the issue proposes. A sentence per case was rejected, because the client would need more data from the server for a rare case.

### A text of its own for each place

`overview-closed-nobody` holds the sentence of the overview and `taken-out-nobody` that of the page "Line-up at this gathering", next to the other texts with these prefixes. A change of the shared texts was rejected, because it would change the list of gatherings and the page of a project. Both shared texts stay in use, including the case for the count 0.

### Documentation and records

No section of `docs/arc42/` changes. The section on the user interface names the forms of empty states and quotes no sentence, and the forms stay. No decision here concerns the architecture, so none needs a record.

## Risks / Trade-offs

- [An organizer does not learn from the overview why nobody is at a closed gathering.] → Accepted. The sentence makes no wrong claim, and the issue asks for no explanation.
