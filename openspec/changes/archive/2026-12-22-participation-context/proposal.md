# Move Participation into its context

## Why

Participation is the core domain and the last context that does not follow the target architecture. Its seven modules in the binary depend on each other in both directions, join the tables of Roster, Planning and Delivery through views and reach Delivery through a bridge. Every transitional structure of the migration exists for this code, and the server takes no feature until it has moved.

## What Changes

- Participation gets the crates `participation-domain`, `participation-application` and `participation-adapters` in `server/participation/`, with the aggregates invitation and line-up, one use case per action, ports with mocks and adapters for HTTP, PostgreSQL, mail and the calendar file.
- Participation reads and locks data of Roster, Planning and Delivery only through ports. Planning offers the locks on a project and on its gatherings that a writer of a line-up needs. Roster offers the lock on the members that a join references. Delivery offers the state of the newest message per reference and member.
- The seven tables of Participation move into the schema `participation`.
- The adapters of Participation receive the domain events of Planning and Roster. The receivers in the old code, the bridge to Delivery and the extractor for the session of an organizer go.
- Each context runs the retention of its own data. One timer of the binary calls the use case of Participation and the use case of Access.
- The views `members`, `gatherings`, `projects`, `gathering_projects` and `mail_outbox` and the views of the seven tables of Participation go, together with the two indexes that serve only the view of the outbox and the copy of the check for control characters in `web`.
- The architecture documentation drops the state of the migration and the transitional structures, and `AGENTS.md` drops the two rules that exist only for the migration.
- Six scenarios of `gatherings` name columns of the outbox that no longer exist. They name the reference of a message instead.
- The API, the mails, the calendar file and the pages do not change.

The work arrives as three pull requests that each pass the checks. The first adds the domain and the application of Participation and what its suppliers must offer. The second adds the adapters and the schema, wires the context and removes the old production code. The third removes the views and what is left of the transitional structures.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: the scenarios of "Cancel gatherings", "Outbox after deleting a gathering" and "Mail on deleting an open gathering" describe a cancellation mail by the reference of its message instead of the columns `invitation_id`, `project_id` and `member_id` of the old outbox. No behavior changes.

## Impact

- New crates `participation-domain`, `participation-application` and `participation-adapters`. The workspace then has the 19 crates of the target.
- New use cases in `planning-application`, `roster-application` and `delivery-application` with their adapters.
- `server/src/invitations.rs`, `responses.rs`, `project_links.rs`, `line_ups.rs`, `joins.rs` and `gathering_lists.rs` keep only their integration tests. `calendar.rs` and `validation.rs` go. `planning.rs`, `roster.rs`, `delivery.rs`, `access.rs`, `api.rs` and `main.rs` lose every `#[deprecated]` item, and a new `participation.rs` wires the context.
- Three migrations. The first replaces the index on the reference of a message. The second moves the seven tables into the schema `participation`. The third drops the views.
- `dev/structure.py` loses the checks that exist only for the views and for the state of the migration, and it requires the folder of every building block. `nix/test.nix` names the table of Delivery instead of the view.
- `docs/arc42/` sections 5, 6, 8, 10, 11 and 12, `AGENTS.md` and `.idea/adunata.iml`.
- `client/openapi.json` changes at most in the descriptions of status 500.
- No new dependency.
