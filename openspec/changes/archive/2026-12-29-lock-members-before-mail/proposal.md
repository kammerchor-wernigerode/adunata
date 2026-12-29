# Proposal

## Why

An organizer can change the address of a member while another action queues a mail to that member. The mail can then keep the old address, and its personal link reaches a mailbox that the organizer just replaced. Neither transaction sees the other one until it commits, so the correction of waiting mails misses a mail that is not committed yet.

## What Changes

- Every action of Participation that queues a mail first locks the members it addresses with a shared lock and reads their name and address under it. A change of a member then waits for the action, and its correction finds the stored mail.
- This lock comes before the locks on projects, gatherings and invitations, also for the cancellation and the deletion of a gathering, which Planning starts.
- A mail that is queued during a change of the address or the name carries the new values once both are saved. The specification no longer allows the old ones.
- The documentation names the lock in the order of locks, and the row of this risk goes away.

Out of scope are a mail whose delivery has already started when the address changes and the sign-in mail, which Access queues.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: "Waiting mail follows the member" also covers a mail that an action queues during the change. "Change of a recipient during a withdrawal" loses its exception for a second action.
- `gatherings`: "Deletion waits for the lock of the gathering" no longer says that the deletion reads nothing before that lock. It decides from what it reads under the lock.

## Impact

- Roster gets a query that reads members under a shared lock, in `server/roster/application` and `server/roster/adapters`.
- Participation takes that lock first in every use case that queues a mail, in `server/participation/application` and `server/participation/adapters`.
- Delivery reads the waiting messages of a member once when it corrects them, in `server/delivery/application`.
- Planning announces a cancellation or deletion before it locks the gathering, in `server/planning/domain` and `server/planning/application`.
- The sections 4, 5, 8, 9, 10 and 11 of `docs/arc42/` change. A new record supersedes one consequence of ADR 0031.
- The API, the database schema, the client and the dependencies stay as they are.
