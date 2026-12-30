# Design

## Context

See `proposal.md` for the motivation. `InvitationActions.tsx` passes `cancellationMails` of the cached overview to `CancelGathering.tsx` when the last load succeeded and none runs. `CancelGathering.tsx` turns the number into the description, with `line-up-cancel-consequence` for an unknown number and no description for 0. `DestructiveQuestion.tsx` copies title and description into its state when it opens and ignores later changes, so an open question keeps its text. Seven other questions rely on that.

## Goals / Non-Goals

**Goals:**

- No number that was loaded before the question opened decides its description.
- The organizer confirms the text they read.

**Non-Goals:**

- The question of "Delete gathering". It repeats the sentence that its section shows on the page and can be old in the same way. The issue does not name it.
- The other texts about old links, such as `mail-replaces-link`, `line-up-remind-text` and `overview-remind-text`.
- The page that replaces the step "Check" later.
- A guarantee that the number still holds when the organizer confirms. Someone can notify members while the question is open.

## Decisions

### The question sends a request of its own

`CancelGathering` calls the generated function `overview(gathering.id)` when the question opens, as it already calls `cancel`, and reads `cancellationMails` from an answer with status 200. Any other status, a request that throws and an answer without a number leave the general sentence. The generated type promises the number, but an empty answer with status 200 reaches the component as an empty object, and without the check it would read as "nobody gets a mail". The failure shows no message, because the general sentence is a complete consequence and the organizer can still cancel. `user-interface` lists this load with the others that fail without a message. The prop `mails` and the constant `cancellationMails` in `InvitationActions.tsx` go, because no loaded number counts any more.

Alternative: `refetch` of the cached query. It would also refresh the rows behind the question. But `showQueuedMail` cancels a running load of that query, for example at the end of a resend that started before the question opened. The query library then restores the old state and `refetch` resolves with the old number as a success, which is the very bug. A failed `refetch` would also put a warning on the page behind the question. The rows behind the question therefore stay as they are until the page loads them, as today.

The section "User interface" of `docs/arc42/08-cross-cutting-concepts.md` holds the subject, so the decision needs no record.

### One late description in `DestructiveQuestion`

`DestructiveQuestion` gets one optional prop, a function that it calls when it opens and that resolves with the description to show, with a value that says "no description", or with a value that says "keep the text". It takes the result only while the same opening is still open and unconfirmed. An answer for an earlier opening, or one that arrives after the press on the confirming button, changes nothing. Without the prop the component behaves as today, so the other questions keep their text.

One way without a counter: the state set at the opening is an object, the late result replaces it only if the state is still that object, and the press on the confirming button replaces the object with a copy.

Alternative: let the description follow the prop at all times. That would change the text of every open question with each load of the page.

It is a detail of one component and needs neither a section nor a record.

### The general sentence comes first on every opening

The question opens at once and shows the general sentence, also when the page holds a fresh number. A question that opens only after the answer would delay the press, and a placeholder would hide the consequence. The general sentence is true in every case, also when nobody has a mail. This belongs to the spec and needs no record.

### Wording that holds for every link

Both plural forms of `project-invite-check-asked` end with the wording that the issue proposes. A text that depends on the state of each link was rejected, because it needs more cases for a page that is going to be replaced. This is a text and needs no record.

### arc42

`docs/arc42/08-cross-cutting-concepts.md`: the row that names `DestructiveQuestion` says in addition that an open question keeps its text, that the question before cancelling a gathering alone replaces its description once with the number of mails it requests when it opens, and why. No other section changes.

## Risks / Trade-offs

- [The description changes shortly after the question opens, and a screen reader does not announce the change.] → Accepted. The sentence it read first stays true, and the change only makes it exact.
- [An organizer who confirms at once reads the general sentence and no number.] → Accepted. It announces the mail, which is what the issue asks for.
- [Each opening costs one more request.] → Accepted. Cancelling is rare.
