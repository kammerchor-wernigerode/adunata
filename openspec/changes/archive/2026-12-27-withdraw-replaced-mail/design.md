# Design

## Context

See proposal.md for the motivation. Three places in `server/participation/application/src/` queue the mails concerned: `send` in `invitations.rs`, `send` in `projects.rs` and `queue_cancellations` in `events.rs`. None of them touches a waiting mail.

The port `Messages` in `suppliers.rs` has `withdraw`, which takes only a `MailSubject`. The reference to an invitation belongs to one member. The reference to a project is the same for all its members.

Delivery sends a mail inside the transaction that locks its row. `load_waiting_of_member_for_change` therefore waits for an attempt in flight and then reads whether the mail still waits.

The concept of [concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) puts messages of the outbox last in the order of locks.

## Goals / Non-Goals

**Goals:**

- The member finds only the newest mail about an invitation or a project, as far as the older one has not left the outbox.
- One mechanism serves all three places.

**Non-Goals:**

- "Stop asking", "Revoke link" and taking a member out of the line-up keep their behaviour, because they queue no newer mail.
- A mail of a project and a mail about an invitation never withdraw each other, because they have different subjects.
- An expired sign-in link (#587) and the resend of a failed cancellation (#492).

## Decisions

### A method of its own on the port of Participation

`Messages` gets `withdraw_for_member`, which takes the member and the subjects, next to `withdraw`. The callers of `withdraw` mean the mails of all members. A member inside `MailSubject` was rejected, because `newest`, `release` and `remove` use it too and a member has no meaning there.

Record: none. The section on mail delivery in `docs/arc42/08-cross-cutting-concepts.md` holds the subject.

### A use case of its own in Delivery without a new query

`withdraw_messages_of_member_in` in `server/delivery/application/src/messages.rs` loads the waiting messages of the member through `load_waiting_of_member_for_change` and deletes those whose reference is among the given ones. The price is that it also locks waiting mails of the member about other subjects until the transaction ends. A query by member and reference was rejected, because a member has few waiting mails.

Record: none. The building block Delivery and the section on mail delivery hold the subject.

### Withdraw everything first, then queue

Each place withdraws before it queues the first mail. `send` in `invitations.rs` does so for the recipients who were notified before, `send` in `projects.rs` for every recipient and `queue_cancellations` for every recipient with a notified invitation. For each of these members the withdrawal locks all waiting mails, also when none of them is about the invitation or the project. The transaction sees its own rows, so a withdrawal after the queueing would delete the new mail as well. It happens after the invitations and the line-up are stored, so messages stay last in the order of locks. Queueing afterwards inserts new rows and refers only to members that the use case already holds.

Record: none. The section on concurrency holds the subject.

### Read the recipients after the withdrawal

The withdrawal can wait for a delivery in flight, and the name or address of a recipient can change meanwhile. The change corrects the waiting mail, which the action then deletes. Each place therefore reads its recipients after the withdrawal and before it queues.

The change of an address can also wait for the action. Its single query with a lock does not see the mail that the action queued meanwhile, so `correct_recipient_in` loads the waiting messages a second time. A shared lock on the member was rejected here, because #477 decides about it for every sender and changes the order of locks. Two actions that follow each other while one change waits can still leave the old address, which the requirement excludes and section 11 names. The requirement also excludes a newer mail whose delivery starts between the commit of the action and the second read. The save then waits for that delivery, as it does for every delivery in flight, and the mail has left before the save ends.

A member can also be deactivated during the wait. The action does not choose its recipients again, because their new links are stored already and a member without the mail would be left with a dead link. The result is the same as when the deactivation follows the action, since a deactivation leaves waiting mails and links alone.

Record: none. The section on concurrency and section 11 hold the subject.

### A first invitation withdraws nothing

`send` in `invitations.rs` withdraws only for invitations whose member was notified before. A new or silent invitation has no earlier mail, and taking a member out withdraws the mails about the invitation already. "Invite" and "Notify" therefore wait for no delivery. A first mail of a project still withdraws, because "Stop asking" leaves a waiting mail in the outbox. It can therefore wait for a delivery to the same member about something else, such as a sign-in mail. A cancellation withdraws nothing for a recipient without a notified invitation, whom only a mail of a project named.

Record: none. The section on concurrency holds the subject.

### Members in ascending order

One helper in `placing.rs` takes pairs of member and subject, sorts them by member and withdraws one after the other. Invitations and cancellations use it too, although their reference names one member. Two actions that share recipients then lock the messages in the same order, whatever their mails are about. `withdraw` for invitations and the new method only for projects was rejected, because the two would lock the same messages in different orders.

Record: none. The section on concurrency holds the subject.

### The deletion of a gathering does not withdraw

`queue_cancellations` also serves the deletion of an open gathering, with `about_invitation` set to `false`. It withdraws only when that flag is `true`. The deletion locks the invitations after it has queued its mails, so a withdrawal there would lock messages before invitations. The deletion removes every mail about the invitations at its end anyway, and its cancellation mails carry no reference.

Record: none. The section on concurrency already describes this order.

### A cancellation mail also without an earlier mail

A member whose invitation mail was withdrawn unsent still gets the cancellation mail. One mail too many does little harm. A missing one lets a member travel to a gathering that does not take place. The recipients of a cancellation therefore stay as they are.

Record: none, because it is behaviour that the capability `gatherings` states.

### Only the requirement for "Invite again" changes in `projects`

The requirements for "Stop asking", "Revoke link" and taking a member out of the line-up stay, because these actions queue no newer mail. The requirement for "Invite again" says today that a waiting mail goes out with the replaced link. That contradicts the withdrawal, so it changes.

Record: none, because it is behaviour that the capability `projects` states.

### Architecture documentation

- `docs/arc42/08-cross-cutting-concepts.md`, section "Mail delivery": a newer mail withdraws the waiting ones to the same member with the same reference, and why the member belongs to the withdrawal.
- `docs/arc42/08-cross-cutting-concepts.md`, section "Concurrency": the order of locks of a withdrawal for several members, that the action waits for a delivery in flight and when it reads its recipients.
- `docs/arc42/11-risks-and-technical-debt.md`: what is left of the risk about a change of the address, the possible deadlock and the connections that waiting requests hold.
- `docs/arc42/05-building-block-view.md`, building block Delivery: the interface names the withdrawal for one member.

ADR 0033 stays as it is. Its decision about how long a mail waits does not change. It names the older mail after a newer one as a consequence, and the section on mail delivery states the current behaviour.

## Risks / Trade-offs

- [An action waits for a delivery in flight, up to its limit of two minutes, and holds its locks meanwhile. A mail server that accepts connections and stays silent can cause this wait more than once in an action for many members, because the delivery goes on with the next mail.] → Accepted. A refused connection ends an attempt at once. Skipping the locked mail would let the older mail go out later.
- [Each action that waits, and each request that waits for its locks, holds a connection to the database. With a pool of five, three such requests next to the action and the delivery could stop the whole instance.] → The pool grows to 20 connections, which the installation guide names. Section 11 names the risk that is left. A `lock_timeout` was rejected, because the action would then fail as long as the mail server stays silent, while the requirement lets it end after the attempt.
- [The action also waits for a delivery to the same member about something else. This holds for a first mail of a project too, even when the member has no earlier mail about the subject, and for a cancellation to a member with a notified invitation.] → Accepted, because the limit is the same and a member has few waiting mails.
- [`withdraw` and `remove` lock the messages of several members by the identifier of the message. Together with an action that goes member by member, PostgreSQL can find a deadlock.] → It ends one of the two transactions, which then stores nothing and shows the usual error. This needs two actions at the same moment that share at least two members with waiting mails.
- [A mail that the mail server accepted while the attempt counted as failed is withdrawn after the member got it.] → The newer mail follows, so the member misses nothing.
