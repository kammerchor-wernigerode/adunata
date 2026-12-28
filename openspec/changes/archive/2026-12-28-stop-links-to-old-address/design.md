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
- While the mail waits, the link stays. "Waiting mail follows the member" of `mail-delivery` already sends that mail to the new address, and stopping its link would deliver a dead one. A cancellation mail carries no link, so it neither keeps a link nor proves that one went out. At a cancelled gathering the link stops and counts when a mail left that was queued before the cancellation, whatever waits. The cancellation therefore takes its time once it holds the gathering, so every mail of a sender it waited for is older.
- Without any mail the link stays. A mail of a project gives each invitation a link of its own that nobody receives. Counting these would name nine links for one mail and send nine mails in reply.

Stopping every active link was the alternative. It is simpler, but it breaks waiting mail and inflates the number. An unused sign-in link always stops, because its mail carries no reference that would show its state and the organizer requests a new one at no cost.

An old link to a gathering that opens a project always stops and counts. A gathering that joins a project turns the link of each invitation into an old link and withdraws a waiting invitation mail, so nothing tells later whether the link went out. When the mail of the project itself still waits, only the old links stop, which needs one new method on `LineUp`. New links then replace the waiting mail as "Invite again" and the reminder do. The waiting mail can stem from before "Stop asking" or a removal from the line-up, and `projects` lets such a mail go out with its dead link, so its state does not prove that the member gets a working one. The member still gets one mail of the project. Withdrawing the mail at "Stop asking" and at a removal was rejected, because it would change these two requirements of `projects`.

### The route asks, not a separate read

`PUT /api/members/{id}` without `newLinks` answers 409 with the number when a counted link would stop. The form opens the dialog on that answer and repeats the request with the decision. So one transaction decides, all other refusals come first, and a member without links costs one request as today. A route that reads the number before the save was rejected. It would need the comparison of the addresses in the client and would show the dialog for a save that the server then refuses.

A request that carries the decision never gets the 409, so links that came up meanwhile stop without a second question.

### An event with the decision and a port for the number

- `Member::revise` also reports `AddressChanged` when the address differs ignoring case. The event carries the decision about new links, which Roster hands on unread, as the concept [how contexts connect](../../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) allows. `ContactChanged` stays as it is for Delivery.
- Roster gets a port in its application ring that answers how many links of a member stop. The binary implements it in `server/src/roster.rs` as the sum of a query of Access and one of Participation. Roster still names no other context. A refusal of the event with a number was rejected, because each receiver knows only its own links.
- `change_member_in` asks the port after it stored the member and before it announces `AddressChanged`. A missing decision becomes a refusal, which rolls the transaction back. An organizer who is deactivated in the same save has lost the sign-in links by then, as today, so these do not count.
- Access has one use case for the number and one that deletes the unused sign-in links. Participation reacts with one new use case. The number and the stop in Participation share one rule in the domain, so they cannot drift apart.

### Order of locks

The use case of Participation follows the order of the concept [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency). It locks the projects with a link of the member, then the gatherings in one ascending order, then all invitations of the member and last the waiting messages of the member. The lock on the messages waits for a delivery in flight, so only the state read after it decides. It takes all of these before it sends the first mail, because sending locks messages and must take no other lock after that.

A gathering can join a project between the read of the projects and the lock on the gatherings. The link of its invitation is then an old link to a project that the use case does not hold. So the use case reads the projects again once it holds the gatherings. A project that is new fails the save as an unexpected error. Nothing is stored, the form offers to try again and the second save sees the project. Locking the project at that point was rejected, because a lock on a project after one on a gathering breaks the order. A restart inside the request was rejected, because the transaction belongs to Roster and has changed the member already.

A save can activate a member and change the address at once. The receiver of `BecameActive` therefore holds every project with the member in the line-up or with a link of the member and every gathering that the new address locks, before it locks its first invitation. Its own work stays limited to the projects of the line-up.

`AddressChanged` is announced after `BecameActive` and before `ContactChanged`. The receiver of `ContactChanged` locks messages, which come last. The new mails read the member from the transaction and carry the new address already.

### New mails reuse the existing senders

The parts of `resend`, `ask` and `remind` that work inside a transaction send the new mails. The new use case checks first whether a mail is possible and skips the link otherwise. A reminder is the only mail with a link that a member of the line-up can get today, so a member who answered everything gets none. The text of the dialog says that new links go out only where Adunata can still send a mail. An additional mail that only carries a link was rejected, because the issue leaves the mail open and the scope of the job names the existing ones.

### A dialog of its own next to the form

`QuestionDialog` has exactly two buttons, puts the focus on "Back" and confirms a loss in the error colour. This dialog has three choices and preselects the one that repairs the loss. It is a new component beside `MemberForm.tsx`, built from `client/src/components/ui/dialog.tsx` like `RemindPending.tsx`, and it is no question before a destructive action in the sense of `user-interface`. "Cancel" reuses `member-cancel`. Three labels do not fit into one row of the dialog, so its buttons stand below each other at every width, with the primary one on top.

### Architecture documentation

- `docs/arc42/05-building-block-view.md`: the table of notifications and the black boxes of Roster, Participation and Access name the event about a new address and the port for the number.
- `docs/arc42/08-cross-cutting-concepts.md`, concurrency: the order of the three events and the locks of the new use case.
- `docs/arc42/10-quality-requirements.md`: the scenario on the order of locks names the test for a new address and a gathering that joins a project at the same time.
- `docs/arc42/11-risks-and-technical-debt.md`: the risk of a mail queued in the same moment gets narrower, because a change of the address also waits for a sender that holds a project or a gathering with a link of the member. A new risk names the attempt that the mail server accepted without a confirmation.

No decision needs a record. The event, the port, the locks and the risks have their place in these four sections, and no existing record changes.

## Risks / Trade-offs

- [A save waits for a delivery in flight to the member] → This holds today for the correction of waiting mail and has the same limit.
- [A sign-in mail that waits reaches the new address with a dead link] → The same happens after a loss of the role. The page of the link offers "Request a new link".
- [A mail queued in the same moment can carry a working link to the old address] → Known risk in `docs/arc42/11-risks-and-technical-debt.md`, which issue #477 closes.
- [An attempt that the mail server accepted without a confirmation leaves its mail waiting, so the link in the old mailbox keeps working] → Accepted. A waiting mail keeps its link, also while the mail server is unreachable and attempts fail. Counting an attempt as sent would open the dialog for mails that never left Adunata. The organizer can send the invitation again, which replaces the link.
- [An old link whose mail never left Adunata counts and stops] → The error is on the safe side. The dialog names one link too many, and the member gets at most one more mail of the project. Dropping such a link when its gathering joins the project was rejected, because an attempt without a confirmation may have delivered it.
- [A project that asks the member between the two receivers of a save that also activates the member is locked after invitations] → The two events follow each other in one transaction, so the time span is short. PostgreSQL ends one of the two if they block each other, and the person repeats the action.
- [An invitation that got a link without a mail after an earlier mail was sent counts one link too many] → The error is on the safe side. The member gets one more invitation mail.
- [A link to a project that a join created after "Stop asking" or a removal from the line-up counts although no mail carried it, when an earlier mail of the project was sent or failed] → The error is on the safe side. The dialog names one link too many or opens for this link alone, and the member gets at most one more mail of the project. Telling the two links apart was rejected, because Adunata would have to store when each link was made and compare that with the time of the newest mail.
- [Another client of the API that changes an address now gets a 409] → The answer holds the number and the field `newLinks` settles it.
