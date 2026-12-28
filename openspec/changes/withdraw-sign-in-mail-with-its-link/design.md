# Design

## Context

See proposal.md for the motivation. These facts shape the approach:

- `take_role_in` in `server/access/application/src/departure.rs` deletes the role, the unused links and the sessions. The revocation (`revoke_role` in `roles.rs`), the event `AboutToBeDeactivated` and, through `forget_member_in`, the event `AboutToBeDeleted` use it. `stop_sign_in_links_to_old_address_in` in `old_address.rs` deletes the unused links after `AddressChanged`.
- `SignInMails` in `server/access/adapters/src/sign_in_mail.rs` queues the mail with `reference: None`.
- Delivery offers `withdraw_messages_in`, which locks the waiting messages with the given references, waits for a delivery in progress and deletes what still waits.
- A message comes last in the order of locks, as [Concurrency](../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) says. Once a use case holds one, it takes no lock of another kind.
- `Receivers` in `server/src/roster.rs` hands each event of Roster to Access, then to Participation and then to Delivery. One save can raise `AboutToBeDeactivated`, `AddressChanged` and `ContactChanged` in this order. Participation locks projects, gatherings and invitations at `AddressChanged`.

## Goals / Non-Goals

**Goals:**

- Links and waiting mail go in one transaction, on every path that deletes the unused links of a living member.
- The order of locks holds on every path.

**Non-Goals:**

- The hourly deletion of used and expired links. A sign-in mail expires with its link already.
- The deletion of a member. Delivery removes all mail of the member there.
- `adunata grant-organizer`. It gives the role and never takes it, so it has no mail to withdraw. No command of the operator takes the role today.

## Decisions

### The reference is `sign-in/<member id>`

Access gives each sign-in mail the reference `sign-in/<member id>` and withdraws by it with the existing `withdraw_messages_in`. One function in `sign_in_mail.rs` builds the reference, for queueing and for withdrawing.

All unused links of a member go at once, so one reference for all sign-in mails of the member is enough. The reference holds no secret and no id of a link.

Alternative: the constant `sign-in` with `withdraw_messages_of_member_in`. That function locks every waiting message of the member. A revocation holds the locks on the organizer roles and would then wait up to two minutes for the delivery of an unrelated invitation, and requests for a sign-in link would wait with it. Rejected.

Alternative: one reference per link. Access would have to read the ids before it deletes the links, for the same result. Rejected.

No record. The section [Mail delivery](../../../docs/arc42/08-cross-cutting-concepts.md#mail-delivery) holds the subject. ADR 0031 already gives each message one reference that its sender chooses. ADR 0034 names a reference only as a cost of an alternative for the expiry, and its decision stays.

### The withdrawal is a step of its own after all other locks

`take_role_in` does not withdraw. It runs too early in a deletion and in a save that also changes the address, because Participation locks projects and invitations after it. A reminder that holds a project and waits for a message of the member could then block the save for good.

The port `SignInMail` gets a second method that withdraws the waiting sign-in mail of a member. The withdrawal happens at these places:

|Path|Place|
|-|-|
|Revocation|`revoke_role`, after `take_role_in` succeeded and before the commit. The HTTP adapter passes `state.mails()`.|
|New address|A receiver of Access at `AddressChanged`, which `Receivers` calls after Participation. The links still go before Participation, so a save never waits for a link while it holds a message.|
|Deactivation|The same receiver at the new event `BecameInactive`.|

The receiver needs only the store of the messages, not the texts of `SignInMails`. Both call one function of the adapter. It stays silent for `AboutToBeDeactivated`, `AboutToBeDeleted`, `BecameActive` and `ContactChanged`.

A refused revocation or deactivation never reaches the withdrawal. The withdrawal does not ask whether the member held the role, because it finds nothing otherwise.

No record. The section [Concurrency](../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) holds the order of locks.

### Roster announces `BecameInactive` last

`change_member_in` announces `BecameInactive(MemberId)` after the member is stored and after `AddressChanged` and `ContactChanged`, and only if the member was active before. It is the counterpart of `BecameActive`. `AboutToBeDeactivated` stays where it is, because Access can refuse there.

Alternative: withdraw at `AboutToBeDeactivated` and accept that PostgreSQL ends one of two blocked transactions. Rejected, because one event avoids it.

Alternative: withdraw at `ContactChanged`. It comes last, but it is missing in a plain deactivation and also comes with a new name, which must keep the mail. Rejected.

No record. The table of notifications in [the building block view](../../../docs/arc42/05-building-block-view.md) holds the events.

### The export shows the reference

`about` shows `sign-in/<id>`. Delivery hands out the reference without reading it, as today. Hiding it would need a rule in Delivery about a reference of Access. No page reads `about`. No record, because the spec `member-data-export` holds the field.

### Affected sections of arc42

- Section 5: The table of notifications gains "a member who became inactive" for Access. The sentence on the three aggregates of Access says that the loss of the role also withdraws the waiting sign-in mail.
- Section 6: The course without a refusal says that Access withdraws the waiting sign-in mail after Roster stored the member.
- Section 8, Concurrency: The paragraph on the order of locks says that the event about a member who became inactive comes after the one about a new name or address, because its receiver locks only messages. The paragraph on a new address says that Access deletes its links first and withdraws its mail after Participation.
- Section 8, Mail delivery: Says when Access withdraws a sign-in mail and why the reference names the member.

## Risks / Trade-offs

- [A revocation, a deactivation or a new address now waits for a delivery of the sign-in mail in progress, up to the time limit of two minutes] → The spec asks for it. The reference keeps the revocation from waiting for other mail.
- [A sign-in mail that the earlier release queued has no reference and is not withdrawn] → It expires with its link at most one hour after the request. A migration for that hour is not worth it.
- [After a return to the earlier release, its export shows `sign-in/<id>` too] → Harmless. No code of that release reads the reference.
- [A save without a decision about new links counts them first and holds messages from then on. It could block a revocation of the same member at the same moment] → Only if an unused link has expired and its mail still waits, because an unused link that works ends the save with a question. PostgreSQL then ends one of the two, which stores nothing, and the person repeats the action.
