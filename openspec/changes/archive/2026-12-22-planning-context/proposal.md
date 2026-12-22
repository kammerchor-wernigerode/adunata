# Proposal

## Why

The [target architecture](../../../../docs/arc42/05-building-block-view.md#white-box-server) cuts the server into five bounded contexts. Roster and Access follow it, and Planning is the next context, because Participation uses Planning and cannot move before it. Today `gatherings.rs` and `projects.rs` hold Planning and Participation in the same functions and in the same SQL, so a change of a rule about a gathering also touches invitations, line-ups and mails.

## What Changes

The change has two steps, and each step is a pull request that passes the checks.

Step one separates the two halves inside the old code.

- **BREAKING** A gathering no longer carries `invited` and `invitationCount`, neither in `GET /api/gatherings/{id}`, in the answers of creating and changing a gathering nor inside a list. A new read `GET /api/gatherings/{id}/counts` returns the counts of one gathering, as the gathering list carries them.
- **BREAKING** `GET /api/projects/{id}` and the answers of creating and changing a project no longer carry `activeLineUpCount`. The lists `GET /api/projects` and `GET /api/gatherings` keep it for each project.
- The form of a gathering reads the counts of its gathering from the new read, before a save for the step "Check the change" and after a save for the notice on the page of a project. A page shows what it showed, except that the preview below the field of projects waits for the counts and the notice after a save loses its second sentence when the counts fail to load.
- `gatherings.rs` and `projects.rs` keep only what Planning owns. The join of a gathering with invited members, the check of a join, the lists with counts and the line-up move to modules of Participation in the old code.
- Cancelling a gathering becomes an action of the gathering. The module of Participation queues the cancellation mails when it is told.

Step two moves Planning to the target.

- Three crates `planning-domain`, `planning-application` and `planning-adapters` in `server/planning/` hold gatherings and projects with their rules, use cases, ports and adapters.
- The tables `gatherings`, `projects` and `gathering_projects` move into the schema `planning`.
- Planning announces a cancelled gathering, a gathering about to be deleted, a gathering whose projects changed and a project about to be deleted as domain events. An adapter in the binary hands them to the old code of Participation and Delivery, in the transaction of the use case.
- The foreign keys from tables of Participation and Delivery into the tables of Planning lose their cascade. The receivers of the events delete their own rows.
- A technical error in an action on a gathering or a project answers with an identifier, and each such action writes one log entry.
- The shared kernel gains the identifiers of gathering and project.
- `dev/structure.py` and the architecture documentation follow.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: a new read returns the counts of one gathering. A gathering carries no data about invitations. The form, its preview and the notice after a save read the counts.
- `projects`: only the lists of projects carry the size of the line-up. Deleting a project removes everything in one action or nothing.
- `service-operation`: actions on gatherings and projects write one log entry each and answer a technical error with an identifier.

## Impact

- Server: new crates under `server/planning/`, `server/kernel`, the binary in `server/src/`, one migration, `server/Cargo.toml`.
- Client: the generated API, the form of a gathering with its preview and their tests.
- HTTP API: the two breaking changes above and the new read. Every other path stays, and every other answer stays besides the gatherings inside the lists.
- Database: the schema `planning`, three views in the old schema for the old code of Participation, seven foreign keys without a cascade.
- Build: three more crates. The pull request of step two reports the duration of the checks against the limit of 12 minutes in the [quality requirements](../../../../docs/arc42/10-quality-requirements.md).
- Documentation: `docs/arc42/` sections 5, 8 and 11. No new dependency.
