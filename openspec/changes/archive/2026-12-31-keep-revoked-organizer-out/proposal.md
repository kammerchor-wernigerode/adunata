# Proposal

## Why

An organizer whose role is being revoked can give the role back to themselves while the revocation still runs. The organizer who revokes it sees a success, but the member stays an organizer. The gap lasts up to two minutes when a sign-in mail of the member is in delivery, because the revocation waits for that delivery before it commits.

## What Changes

- A grant of the organizer role takes effect only if the acting organizer still holds the role when the grant commits. This holds for a grant to oneself and for a grant to any other member.
- A grant that meets a running revocation, deactivation or deletion of the acting organizer waits for it. If the organizer lost the role, the grant stores nothing and answers with status 401, like any request from someone who is no organizer.
- A grant by an organizer who keeps the role behaves as before, except that it may wait for a running loss of a role.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organizer-access`: a new requirement says that a grant counts only while the acting organizer holds the role.

## Impact

- `server/access/application/src/roles.rs`: the use case `grant_role` and its refusals.
- `server/access/adapters/src/organizers.rs`: the answer to the new refusal.
- Tests in `server/access/application/src/roles.rs`, `server/src/members.rs` and `server/src/sign_in_mails.rs`.
- `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/10-quality-requirements.md` and `docs/arc42/11-risks-and-technical-debt.md`.
- No change to the schema of the database, the dependencies, the client or its texts. The route already documents status 401.
