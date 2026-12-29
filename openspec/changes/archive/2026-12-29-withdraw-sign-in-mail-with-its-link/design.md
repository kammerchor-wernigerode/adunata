# Design

## Context

See proposal.md for the motivation. These facts shape the approach:

- `take_role_in` in `server/access/application/src/departure.rs` deletes the role, the unused links and the sessions. The revocation (`revoke_role` in `roles.rs`), the event `AboutToBeDeactivated` and, through `forget_member_in`, the event `AboutToBeDeleted` use it. `stop_sign_in_links_to_old_address_in` in `old_address.rs` deletes the unused links after `AddressChanged`.
- `SignInMails` in `server/access/adapters/src/sign_in_mail.rs` queues the mail with `reference: None`.
- Delivery offers `withdraw_messages_in`, which locks the waiting messages with the given references, waits for a delivery in progress and deletes what still waits.
- A message comes last in the order of locks, as [Concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) says. Once a use case holds one, it takes no lock of another kind.
- `Receivers` in `server/src/roster.rs` hands each event of Roster to Access, then to Participation and then to Delivery. One save can raise `AboutToBeDeactivated`, `AddressChanged` and `ContactChanged` in this order. Participation locks projects, gatherings and invitations at `AddressChanged`.
- An action that mails members about a gathering or a project first holds them with a share lock, as [ADR 0038](../../../../docs/decisions/0038-share-lock-on-members-before-mail-is-queued.md) says. The request for a sign-in link holds its member in the same way. A save of a member waits for each of them before it takes any other lock. A revocation takes no lock on the member.

## Goals / Non-Goals

**Goals:**

- Links and waiting mail go in one transaction, on every path that deletes the unused links of a living member.
- The order of locks holds on every path.

**Non-Goals:**

- A withdrawal in the hourly deletion of used and expired links. A sign-in mail expires with its link already.
- The deletion of a member. Delivery removes all mail of the member there.
- `adunata grant-organizer`. It gives the role and never takes it, so it has no mail to withdraw. No command of the operator takes the role today.

## Decisions

### The reference is `sign-in/<member id>`

Access gives each sign-in mail the reference `sign-in/<member id>` and withdraws by it with the existing `withdraw_messages_in`. One function in `sign_in_mail.rs` builds the reference, for queueing and for withdrawing.

All unused links of a member go at once, so one reference for all sign-in mails of the member is enough. The reference holds no secret and no id of a link.

Alternative: the constant `sign-in` with `withdraw_messages_of_member_in`. That function locks every waiting message of the member. A revocation holds the locks on the organizer roles and would then wait up to two minutes for the delivery of an unrelated invitation, and requests for a sign-in link would wait with it. Rejected.

Alternative: one reference per link. Access would have to read the ids before it deletes the links, for the same result. Rejected.

No record. The section [Mail delivery](../../../../docs/arc42/08-cross-cutting-concepts.md#mail-delivery) holds the subject. ADR 0031 already gives each message one reference that its sender chooses. ADR 0034 names a reference only as a cost of an alternative for the expiry, and its decision stays.

### The withdrawal is a step of its own after all other locks

`take_role_in` does not withdraw. It runs too early in a deletion and in a save that also changes the address, because Participation locks projects and invitations after it. The save would then hold the sign-in mail while it waits for these locks, and a revocation would wait with it. The two could not block each other for good through a reminder, because a reminder holds its members first. That would rest on every action that locks messages, though, while a message that comes last is safe on its own.

A port of its own, `WaitingSignInMail`, withdraws the waiting sign-in mail of a member. The withdrawal happens at these places:

|Path|Place|
|-|-|
|Revocation|`revoke_role`, after `take_role_in` succeeded and before the commit. The HTTP adapter passes `state.waiting_mails()`.|
|New address|A receiver of Access at `AddressChanged`, which `Receivers` calls after Participation. The links still go before Participation, so a save never waits for a link while it holds a message.|
|Deactivation|The same receiver at the new event `BecameInactive`.|

The port is separate from `SignInMail`, because the receiver needs only the store of the messages and not the texts of `SignInMails`. The revocation and the receiver call one use case of Access, `withdraw_sign_in_mail_in`. It stays silent for `AboutToBeDeactivated`, `AboutToBeDeleted`, `BecameActive` and `ContactChanged`.

A refused revocation or deactivation never reaches the withdrawal. The withdrawal does not ask whether the member held the role, because it finds nothing otherwise.

No record. The section [Concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) holds the order of locks.

### The count of the links locks the expired ones

A save without a decision about new links counts the links and holds messages from then on. An unused link that has expired does not count, but the save deletes it later. A revocation at the same moment could hold that link and wait for a message, and each would wait for the other. Access therefore locks the expired unused links of the member before Participation locks messages. Both paths then lock links before messages.

The count of the links that still work takes no lock. A save that finds one ends with the question and deletes nothing, so it cannot block a revocation for good. The number can include a link that a revocation deletes at the same moment. The save then asks although that link is about to go, which does no harm.

Alternative: lock every unused link. A revocation would then wait behind a save that only asks, for as long as that save waits for the delivery of an invitation. Rejected.

No record. The section [Concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) holds the order of locks.

### The hourly run skips rows that another action holds

A save can hold expired links, and a revocation can hold sessions, while each waits for the delivery of a mail. The hourly deletion of Access would wait behind them and keep the rows that it already locked, so other actions would wait for it in turn. It also locks sessions before links, while a revocation locks links before sessions. It therefore selects its rows with `FOR UPDATE SKIP LOCKED`, and the next run deletes what it skipped.

Alternative: delete the links before the sessions. The run would still wait for up to two minutes. Rejected.

No record. The section [Retention of personal data](../../../../docs/arc42/08-cross-cutting-concepts.md#retention-of-personal-data) holds the behaviour of the run.

### Roster announces `BecameInactive` last

`change_member_in` announces `BecameInactive(MemberId)` after the member is stored and after `AddressChanged` and `ContactChanged`, and only if the member was active before. It is the counterpart of `BecameActive`. `AboutToBeDeactivated` stays where it is, because Access can refuse there.

Alternative: withdraw at `AboutToBeDeactivated` and break the rule that a message comes last. Rejected, because one event avoids it.

Alternative: withdraw at `ContactChanged`. It comes last, but it is missing in a plain deactivation and also comes with a new name, which must keep the mail. Rejected.

No record. The table of notifications in [the building block view](../../../../docs/arc42/05-building-block-view.md) holds the events.

### The export shows the reference

`about` shows `sign-in/<id>`. Delivery hands out the reference without reading it, as today. Hiding it would need a rule in Delivery about a reference of Access. No page reads `about`. No record, because the spec `member-data-export` holds the field.

### The delta repeats the text of `lock-members-before-mail`

The change `lock-members-before-mail` modifies the requirement "Waiting mail follows the member" too. The delta of this change holds its whole text and adds the exception for a sign-in mail with one scenario. Archive `lock-members-before-mail` first, because the later delta replaces the requirement.

### Affected sections of arc42

- Section 5: The table of notifications gains "a member who became inactive" for Access. The sentence on the three aggregates of Access says that the loss of the role also withdraws the waiting sign-in mail.
- Section 6: The course without a refusal says that Access withdraws the waiting sign-in mail after Roster stored the member.
- Section 8, Concurrency: The paragraph on the order of locks says that the event about a member who became inactive comes after the one about a new name or address, because its receiver locks only messages. The paragraph on a new address says that Access deletes its links first and withdraws its mail after Participation. It also says that the count locks the expired links and no working one.
- Section 8, Mail delivery: Says when Access withdraws a sign-in mail and why the reference names the member.
- Section 8, Retention of personal data: Says that Access leaves a row that another action holds to the next run.
- Section 10: The scenario "Order of locks" names the tests of the withdrawal.
- Section 11: The risk about a silent mail server names the revocation and what the duration of a request for a sign-in link can show.

## Risks / Trade-offs

- [A revocation, a deactivation or a new address now waits for a delivery of the sign-in mail in progress, up to the time limit of two minutes] → The spec asks for it. The reference keeps the revocation from locking other mail.
- [A sign-in mail that the earlier release queued has no reference and is not withdrawn] → It expires with its link at most one hour after the request. A migration for that hour is not worth it.
- [After a return to the earlier release, its export shows `sign-in/<id>` too] → Harmless. No code of that release reads the reference.
- [A revocation can wait behind an action that sends newer mail or changes the name, because such an action locks every waiting message of the member] → Accepted. The wait ends with that action. The revocation itself locks only the sign-in mail.
- [A revocation can wait behind a save of a new address that holds a sign-in link of the member and waits for the delivery of an invitation, even when no sign-in mail waits. A save with a decision about new links has deleted every unused link by then, and a save without one has locked the expired links] → Accepted. The first save has to delete the links before it holds a message. Without the lock of the second one, the two could block each other for good. The wait ends with the save.
- [A revocation can also wait behind a deletion of an active organizer, or a deactivation that also changes the name or the address, while that action waits for the delivery of a mail. Both hold the organizer roles, whichever organizer they concern] → Accepted. The rule for the last organizer needs these locks, and this change does not add them.
- [While a revocation or a deactivation waits for the sign-in mail in delivery, it holds the locks on the organizer roles. The sessions of the member still work, requests for a sign-in link wait, and an aborted request leaves the role in place] → Accepted. The wait lasts two minutes at most and occurs only while this mail is in delivery. Taking the role first and deleting the mail in a second transaction was rejected, because a stop in between would leave the mail with its dead link.
- [During such a wait only a request with the address of an organizer waits, so its duration can show that the address belongs to one] → Accepted. The answer itself stays the same. It needs a silent mail server and a revocation or deactivation at that moment, and a deletion of an active organizer that waits for a mail has the same effect without this change.
