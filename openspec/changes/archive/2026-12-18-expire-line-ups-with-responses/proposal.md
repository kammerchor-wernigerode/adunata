## Why

Personal data expires by default in Adunata, but the line-up of a project, its asked members and their links to the project have no end. Who took part in which project and who was asked stays stored until an organizer deletes the project, even after the retention deleted every invitation and response that supported it.

## What Changes

- The hourly retention task deletes the line-up of a project, its asked members and every link to the project once the last day of the last gathering of the project, counting cancelled gatherings, lies further back than `retention.response-days`.
- The rows that hang on a link go with it: stored declines, the record of the gatherings that mails of the project named and old links to gatherings that open the project. The record of the mails of the project in the outbox goes too.
- The project stays with its name, its description and its gatherings. Its page shows the existing empty state of the line-up and no section "Asked".
- A project without a gathering keeps everything. The period counts from the last day of the last gathering at the time of each run, so a new gathering keeps the line-up and a deleted gathering can let it expire at the next run.
- With `never` nothing expires. Nobody receives a mail. Operators get no new setting.
- **BREAKING** for operators: the first run after the upgrade deletes the line-ups and asked members of every project that ended longer ago than the period.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: adds the expiry of the line-up, the asked members and the links of a project with the period for whole responses.
- `responses`: the scenario on stored declines of asked members under "Retention" no longer holds that the member stays asked in every case.

## Impact

- `server/src/responses.rs`: `expire` locks the projects it expires first and deletes their rows after the invitations of old gatherings.
- `server/src/projects.rs`: a public function that locks the projects past the period that still hold something to delete and returns their ids, and one that deletes the line-ups of given projects.
- `server/src/project_links.rs`: a public function that deletes the record of the mails of given projects through `mail`, their line-ups through `projects` and their links with the dependent rows through foreign keys, in the order the deletion of a member takes them.
- `server/src/mail.rs`: a public function that deletes the mails of given projects from the outbox.
- Documentation: `docs/operating/configuration.md`, `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/05-building-block-view.md`, `docs/arc42/04-solution-strategy.md` and `docs/arc42/12-glossary.md`.
- No migration, no new setting, no change to the API or the client.
