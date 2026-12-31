# Design

## Context

See `proposal.md` for the motivation. The check of the session runs in a transaction of its own before the use case, so a request can pass it while a revocation has deleted the role and the session but has not committed. `grant_role` in `server/access/application/src/roles.rs` ignores its `Organizer` argument and holds only the member who gets the role, with a share lock through `hold_person`. `store_role` inserts with `ON CONFLICT DO NOTHING`. The insert waits for an uncommitted deletion of the same row and stores the role again after it.

`RoleRepository::hold_role` already locks the role of one member with `FOR NO KEY UPDATE` and says whether it exists. The request for a sign-in link uses it after `hold_person`.

## Goals / Non-Goals

**Goals:**

- The grant and every loss of the role of the acting organizer take effect one after the other.
- The grant keeps the order of locks in the concept "Concurrency" of arc42.

**Non-Goals:**

- Other actions of an organizer who loses the role meanwhile. A change of a member or a revocation that passed the check of the session still ends as before. The issue is about the grant, which alone undoes the loss of the role.
- A shorter wait of the revocation for a mail in delivery.
- The two callers without a session that grant the role, which are the command of the binary and the first organizer at the start. They have no acting organizer.

## Decisions

### The grant holds the role of the acting organizer

`grant_role` calls `hold_role` for `organizer.person().id` in its transaction and stores the role only if that call finds one. The lock conflicts with the `FOR UPDATE` of `lock_holders` and with the deletion of the row. A grant that comes second waits and then finds no row. A grant that comes first keeps the role of the acting organizer until its commit, and the loss of the role waits for it. No new port and no new SQL are needed.

Alternatives:

- A plain read of the role in the transaction sees the row until the revocation commits, so the gap stays.
- A lock on all roles with `lock_holders` does more than the rule needs, because the rule is about one role.
- A new check of the session has the same gap as a plain read and gives the use case a secret that it does not need.

The subject belongs to "Concurrency" in `docs/arc42/08-cross-cutting-concepts.md`. The decision needs no record, because that section holds its subject and no existing record changes.

### The member first, then the role

The grant calls `hold_person` for the member who gets the role, then `hold_role` for the acting organizer and then `store_role`. This is the order of the concept, a member before the organizer roles. The check against the other use cases:

|Other use case|Its locks in order|Together with the grant|
|-|-|-|
|Revocation|All roles, links, sessions, sign-in mails|It locks no member. If it holds the role of the acting organizer, the grant waits and holds nothing that the revocation needs. If the grant holds that role, the revocation waits. The insert of the grant does not wait for a role that is only locked, so the grant ends.|
|Deactivation|The member, all roles, then rows of other contexts and mails|If it concerns the member who gets the role, one of the two waits at its first lock and holds nothing. If it concerns the acting organizer, it needs no lock on the member who gets the role, so the grant can wait for the roles.|
|Deletion of a member|The member, all roles, then rows of other contexts|As for the deactivation. The foreign key of the inserted role refers to a member that the grant already holds.|
|Another grant|A member with a share lock, one role, one inserted role|Share locks do not block each other. Two grants of one organizer take turns at the role. Two grants to one member meet only at the insert, which is the last step.|
|Request for a sign-in link|The member with a share lock, the role of the same member|It holds one role and waits for no other role and no lock that the grant holds.|

The reverse order was rejected. A grant that holds the role of the acting organizer and waits for the member would block a deactivation of that member for good if the member already holds the role, because the deactivation then holds the member and waits for all roles.

Like the first decision, this belongs to "Concurrency" and needs no record.

### Status 401 before every other refusal

`GrantRefusal` gets a variant for an acting organizer without the role, and the adapter answers it with status 401 and no body, as the check of the session does. The use case takes both locks before it judges, and this refusal comes before the ones for an unknown and an inactive member. Otherwise a deleted organizer who grants the role to themselves would get status 404 and a deactivated one status 422. The client already treats status 401 as the end of the session, so it needs no change. Status 403 was rejected, because no route for organizers uses it and the session has ended too.

"Concurrency" does not hold this and the behavior is part of the spec, so it needs neither a section nor a record.

### arc42

- `docs/arc42/08-cross-cutting-concepts.md`, "Concurrency": the paragraph that begins "A member stands first" says that the grant locks the role of the acting organizer after the member, why, and that a grant therefore waits for a running loss of any role. Its reason against a lock on every role becomes that the rule concerns one role only, because the grant now holds the member before it stores the role.
- `docs/arc42/10-quality-requirements.md`: the scenario "Order of locks" names the new test for the grant and the deactivation. The scenario "Simultaneous changes" names the regression test for the grant during a revocation.
- `docs/arc42/11-risks-and-technical-debt.md`: the risk about a mail server that stays silent says that a waiting loss of the role, also through the deletion of an organizer, holds up every grant by an organizer, and that a waiting grant holds up changes of the member who is to get the role.

## Risks / Trade-offs

- [A loss of the role locks all roles, so a grant by any organizer waits while a revocation waits for a mail in delivery, up to two minutes. Until now only a grant to the same member waited.] → Accepted. The request for a sign-in link waits in the same way, both cases are rare and the wait ends with the time limit for a delivery.
- [While the grant waits, it holds the member who gets the role, so a change of that member waits too.] → Accepted for the same reason. The other order can deadlock.
- [Three requests at once can still form a cycle: the grant, a deactivation of an organizer that also moves that organizer into a section, and the deletion of that section with the member who gets the role in it.] → Accepted. The request for a sign-in link can already take the place of the grant in it, because the deletion of a section locks the section before its members. PostgreSQL ends the cycle by failing one of the requests, which stores nothing.
