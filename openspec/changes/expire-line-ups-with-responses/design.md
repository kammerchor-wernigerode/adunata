## Context

`expire` in `server/src/responses.rs` runs once per hour in one transaction. With the period for whole responses it deletes the invitations of gatherings whose last day lies before `today - response-days`, and through three functions of `project_links` the stored declines, the record of named gatherings and the old links at those gatherings. It never deletes a row of `line_ups` or `project_links`.

`line_ups` and `project_links` cascade from `projects`. `asked_declines`, `project_mail_gatherings` and `project_link_old_links` cascade from `project_links`. Rows of `mail_outbox` with a `project_id` cascade only from `projects` and `members`, so they would outlive the links. After delivery such a row keeps the recipient, the member and the project.

Every writer of a line-up locks the project row first, then its gatherings, then the invitations. A save that joins a gathering to a project locks the named projects `FOR SHARE` or `FOR UPDATE`. The span of a project and the expiry of a link both take `max(gatherings.last_day)` over `gathering_projects`, cancelled gatherings included, and treat a project without a gathering as open. `LINK_WORKS` in `server/src/project_links.rs` holds that shape.

## Goals / Non-Goals

**Goals:**
- The rule of `projects` "Expiry of the line-up of a project" holds after each run of the retention.
- A gathering that joins a project while the retention runs never loses the line-up it just joined.

**Non-Goals:**
- A period of its own for projects and deleting old projects, as the issue says.
- Any change to the client. The page of a project already shows an empty line-up and hides "Asked" without an asked member.

## Decisions

### The line-up follows the period for whole responses
Taken from the issue. Once the last day of the last gathering lies before `today - response-days`, the line-up, the asked members and the links of the project go. The boundary is the one of `kept_since`, so with 365 days a project expires when its last day is 366 days back. `never` skips the step. The project with its name, description and gatherings stays.
Not significant for a record: it widens what an existing setting deletes under the concept "Retention of personal data" of arc42, with no new setting, structure, interface or dependency, and the configuration reference tells operators.

### Cancelled gatherings count for the last day
Settles the open question of the issue as intake did. The span of a project and the expiry of a link already count them, so a project has one last day everywhere.
Not significant for a record: it follows the existing requirement "Span and order of projects".

### A project without a gathering keeps everything
Taken from the issue. `max(last_day)` is NULL for such a project, and NULL keeps, as in `LINK_WORKS`. A project whose gatherings were all deleted is such a project.
Not significant for a record: it is a rule of the domain that the spec holds.

### The mails of an expired project leave the outbox
The issue asks that who was asked be gone. A delivered mail of the project still names its member and the project, so the same run deletes every row of `mail_outbox` of the expired projects. Mails about gatherings need nothing, because they go with their invitations. Alternative considered: keep them until the project is deleted, which would keep who was asked.
Not significant for a record: it applies the same retention to one more table and ADR 0013 on the content of mail stays as it is.

### Lock the projects first, then decide under the lock
The lock runs first in `expire`, before comments and invitations, so the retention takes the locks in the order of every writer of a line-up. `projects` selects the ids of projects past the period that still hold a line-up, a link or a mail `ORDER BY id FOR UPDATE`, so an old project with nothing left stays unlocked. A later statement of the same transaction then returns only those locked ids that are still past the period, which sees a join that committed while the run waited. The deletions touch only those ids and run after the deletion of the invitations of old gatherings, as the next decision explains. Alternative considered: one `DELETE` with the condition in a subquery, which under read committed can miss a gathering joined while the statement waited.
Not significant for a record: an operator notices no difference and the lock order is the existing one.

### Each module deletes its own rows
As arc42 08 requires. `projects` gets a function that locks the projects past a date and returns their ids, and one that deletes the line-ups of given projects. `project_links` gets a function that asks `mail` to delete the mails of given projects, asks `projects` to delete their line-ups and then deletes their links, so stored declines, named gatherings and old links go through foreign keys. `mail` gets its function. The migrations created the foreign keys from `members` to invitations, mails, line-ups and links in that order, and PostgreSQL usually cascades the deletion of a member in that order. A deletion of a gathering takes its invitations before the stored declines. So `expire` deletes the invitations of old gatherings first, then the rows of the expired projects, then the stored declines of old gatherings and last the record of named gatherings and the old links of old gatherings, and the retention takes the rows in the order of both cascades. The two then usually do not wait on each other in a circle. PostgreSQL does not guarantee the order of the cascade, and a deadlock fails one of the two transactions. `responses` calls `projects` and `project_links`, which it depends on already, so no module gains a dependency. The doc comment "The asked members stay." on `delete_declines_ended_before` goes, because it no longer holds in every case.
Not significant for a record: the module boundaries stay as ADR 0007 has them.

### No mail
Taken from the issue. The step queues nothing.
Not significant for a record: nothing changes for a running instance beyond the deletion.

## arc42

- `docs/arc42/08-cross-cutting-concepts.md`, "Retention of personal data": names the line-up, the asked members, the links of a project and the mails of the project in the outbox as expiring with the second period once the last gathering of the project is past it, counting cancelled gatherings, keeps a project without a gathering and the project itself, and says that the task locks the projects before their gatherings. The sentence that the asked members stay goes.
- `docs/arc42/05-building-block-view.md`: the rows of `projects`, `project_links` and `mail` name their new functions in the column of the interface.
- `docs/arc42/12-glossary.md` and `docs/arc42/04-solution-strategy.md`: the retention period also covers the line-up, the asked members and the links of a project.

## Risks / Trade-offs

- [The deletion cannot be undone] → The scenarios pin the boundary at one day past the period, and tests cover the cancelled gathering, the project without a gathering and `never`.
- [A gathering joins while the run waits] → The lock and the second statement under it keep that line-up.
- [A member is deleted while the run deletes the rows of a project] → The run deletes invitations, mails, line-ups and links in the order in which the migrations created the foreign keys from `members`, which is the usual order of the cascade of a member. PostgreSQL does not guarantee that order, so a deadlock remains possible and fails one of the two transactions.
- [A gathering is deleted while the run deletes the rows of a project] → The run deletes the invitations of old gatherings before the rows of the projects and their stored declines, as the deletion of a gathering does.
- [Deleting a gathering moves the last day back] → Wanted by the issue. The project expires at the next run.
- [An organizer finds an old project without its line-up] → The page shows the empty state it shows for a new project.

## Migration Plan

No migration of the schema. The first run after the upgrade deletes the line-ups, asked members, links and project mails of every project whose last gathering lies further back than the period. The pull request says so, so the release that carries it can tell operators. Rollback cannot bring the deleted rows back, and an operator who wants to keep them sets `retention.response-days` to `never` before the upgrade.
