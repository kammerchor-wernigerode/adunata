# Design

## Context

See proposal.md for the motivation. `change_member_in` in `server/roster/application/src/members.rs` stores a member and announces `MemberEvent::ContactChanged` for a new name or address. Only Delivery reacts, in `server/delivery/adapters/src/member_events.rs`, and corrects the mails that wait. `server/src/roster.rs` hands each event to Access, Participation and Delivery in the transaction of the use case.

Resending exists as `resend_invitation`, `ask_members` and `remind_line_up` in `server/participation/application/src/`. `Invitation::revoke` and `LineUp::revoke_link` stop links, and `delete_unused_links_of` deletes unused sign-in links. The form is `client/src/routes/_organizer/members/-components/MemberForm.tsx`.

## Goals / Non-Goals

**Goals:**

- No link in the old mailbox works after a change of the address, and the organizer learns it before the save.
- New links use the mails, texts and rules that exist.

**Non-Goals:**

- No way to end the sessions of an organizer without taking the role.
- No change for mail that is queued in the same moment as the change, which issue #477 covers.
- No new kind of mail and no change to when "Resend", "Invite again" or a reminder is possible.

## Decisions

### The issue settles the behavior

- Personal links and unused sign-in links that went to the old address stop. Sessions stay.
- A dialog asks before the save when at least one link stops, names the number and offers three choices. Sending is preselected.
- Without such a link the form saves as it does today.

### A link went to the old address once its mail was sent or failed

The newest mail about an invitation or a project tells where its link is. The records of mail live as long as the invitation or the project, so the state is always known.

- After a sent or failed mail the link stops and counts. A failed mail counts, because an attempt may have reached the mailbox.
- While the mail waits, the link stays. "Waiting mail follows the member" of `mail-delivery` already sends that mail to the new address, and stopping its link would deliver a dead one. A cancellation mail carries no link, so at a cancelled gathering the link stops whatever waits.
- Without any mail the link stays. A mail of a project gives each invitation a link of its own that nobody receives. Counting these would name nine links for one mail and send nine mails in reply.

Stopping every active link was the alternative. It is simpler, but it breaks waiting mail and inflates the number. An unused sign-in link always stops, because its mail carries no reference that would show its state and the organizer requests a new one at no cost.

An old link to a gathering that opens a project always went out, so it always stops. When the mail of the project itself still waits, only the old links stop, which needs one new method on `LineUp`.

### The route asks, not a separate read

`PUT /api/members/{id}` without `newLinks` answers 409 with the number when a counted link would stop. The form opens the dialog on that answer and repeats the request with the decision. So one transaction decides, all other refusals come first, and a member without links costs one request as today. A route that reads the number before the save was rejected. It would need the comparison of the addresses in the client and would show the dialog for a save that the server then refuses.

A request that carries the decision never gets the 409, so links that came up meanwhile stop without a second question.

### An event with the decision and a port for the number

- `Member::revise` also reports `AddressChanged` when the address differs ignoring case. The event carries the decision about new links, which Roster hands on unread, as the concept [how contexts connect](../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) allows. `ContactChanged` stays as it is for Delivery.
- Roster gets a port in its application ring that answers how many links of a member stop. The binary implements it in `server/src/roster.rs` as the sum of a query of Access and one of Participation. Roster still names no other context. A refusal of the event with a number was rejected, because each receiver knows only its own links.
- `change_member_in` asks the port after it stored the member and before it announces `AddressChanged`. A missing decision becomes a refusal, which rolls the transaction back. An organizer who is deactivated in the same save has lost the sign-in links by then, as today, so these do not count.
- Access reacts with `delete_unused_links_of`. Participation reacts with one new use case. The number and the stop in Participation share one rule in the domain, so they cannot drift apart.

### Order of locks

The use case of Participation follows the order of the concept [concurrency](../../../docs/arc42/08-cross-cutting-concepts.md#concurrency). It locks the projects with a link of the member, then the gatherings in one ascending order, then all invitations of the member and last the waiting messages of the member. The lock on the messages waits for a delivery in flight, so only the state read after it decides. It takes all of these before it sends the first mail, because sending locks messages and must take no other lock after that.

`AddressChanged` is announced after `BecameActive` and before `ContactChanged`. The receiver of `ContactChanged` locks messages, which come last. The new mails read the member from the transaction and carry the new address already.

### New mails reuse the existing senders

The parts of `resend`, `ask` and `remind` that work inside a transaction send the new mails. The new use case checks first whether a mail is possible and skips the link otherwise. A reminder is the only mail with a link that a member of the line-up can get today, so a member who answered everything gets none. The text of the dialog says that new links go out only where Adunata can still send a mail. An additional mail that only carries a link was rejected, because the issue leaves the mail open and the scope of the job names the existing ones.

### A dialog of its own next to the form

`QuestionDialog` has exactly two buttons, puts the focus on "Back" and confirms a loss in the error colour. This dialog has three choices and preselects the one that repairs the loss. It is a new component beside `MemberForm.tsx`, built from `client/src/components/ui/dialog.tsx` like `RemindPending.tsx`, and it is no question before a destructive action in the sense of `user-interface`. "Cancel" reuses `member-cancel`.

### Architecture documentation

- `docs/arc42/05-building-block-view.md`: the table of notifications and the black boxes of Roster, Participation and Access name the event about a new address and the port for the number.
- `docs/arc42/08-cross-cutting-concepts.md`, concurrency: the order of the three events and the locks of the new use case.

No decision needs a record. The event, the port and the locks have their place in these two sections, and no existing record changes.

## Risks / Trade-offs

- [A save waits for a delivery in flight to the member] → This holds today for the correction of waiting mail and has the same limit.
- [A sign-in mail that waits reaches the new address with a dead link] → The same happens after a loss of the role. The page of the link offers "Request a new link".
- [A mail queued in the same moment can carry a working link to the old address] → Known risk in `docs/arc42/11-risks-and-technical-debt.md`, which issue #477 closes.
- [An invitation that got a link without a mail after an earlier mail was sent counts one link too many] → The error is on the safe side. The member gets one more invitation mail.
- [Another client of the API that changes an address now gets a 409] → The answer holds the number and the field `newLinks` settles it.
