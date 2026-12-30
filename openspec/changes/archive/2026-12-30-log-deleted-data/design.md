# Design

## Context

See proposal.md for the motivation. `delete_expired_data_once` in `server/src/main.rs` runs two parts, each in a transaction of its own. `access::delete_expired` deletes sessions and sign-in links. `participation::delete_expired` deletes the rest and depends on readable settings. Both return `Result<(), Failure>`.

Three facts shape the approach:

- Some rows go through `ON DELETE CASCADE`, so `rows_affected` of the parent misses them. Responses hang on invitations. Stored declines, named gatherings and old links hang on `participation.project_links`.
- `delete_expired` in `server/participation/application/src/retention.rs` removes the mails of invitations and projects in one call to its port to Delivery.
- The log of the binary always runs at the level `info`. No setting or variable changes that.

## Goals / Non-Goals

**Goals:**

- Numbers that are exact and reach the log only after the commit of their part.

**Non-Goals:**

- A setting for the log level. The entry at `debug` therefore reaches tests and later work on logging, and no operator today. The guide does not promise otherwise.
- Numbers for deletions outside the run, such as a deleted member or a signed-out session.

## Decisions

### One field for each group of the guide

|Field|Rows|
|-|-|
|`sessions`|Ended sessions|
|`sign_in_links`|Used or expired sign-in links|
|`comments`|Cleared comments of responses and of stored declines|
|`invitations_and_responses`|Invitations, responses, and by the period of a gathering stored declines, gatherings that mails of a project named and old links|
|`pending_changes`|`heard_schedules` and `waiting_change_mails`|
|`line_ups_and_links`|Line-ups and links to a project, with rows that still hang on such a link|
|`mails`|Messages of invitations and projects, waiting or with only their delivery record|

The fields follow the table under "Periods" in the guide, so an operator finds the period for a number. `mails` covers mails of two rows of that table, because the use case removes them together. The names say what goes. A field `projects` would suggest that projects were deleted. A field per table was rejected, because its names would tie the log to the schema.

### Counts travel as return values

Each use case returns a small struct with its counts after the commit. Access has two numbers and Participation five. The store methods that the run uses return the number of rows. No domain event and no counter outside the transaction is needed. A failed part returns its error as today, so rows that were rolled back never reach the log.

`remove_messages_in` in Delivery returns the number of identifiers that it locked and then deleted. The port of Participation to Delivery passes the number on. Callers outside the run ignore the numbers.

### Hanging rows are deleted by name

The store deletes responses before their invitations, and stored declines, named gatherings and old links before the links of the project. Each statement then reports its rows. The foreign keys keep their cascade. Counting with a `SELECT` before the deletion was rejected, because it is a second statement of the same condition that can drift from the first.

The run holds the invitations with `FOR UPDATE` and the projects through the port to Planning, and whoever writes the hanging rows takes the same locks first. The deletion of a member is the exception, because it holds no project. It deletes the links of the member, and the cascade then takes the rows that hang on them. The run and the deletion of a project therefore lock the links and the line-ups of their projects before they delete a hanging row. Without this lock, the run could hold a stored decline and wait for its link while the deletion of the member holds the link and waits for the decline.

A member can have rows in several projects or gatherings that expire in the same run. A `DELETE` takes them in the order in which the database finds them. The run and the deletion of the member therefore lock links and line-ups in the order of the project and `heard_schedules` in the order of the gathering before they delete them. Both take `heard_schedules` before the links, and so does the deletion of a gathering before the rows that hang on a link.

The run deletes the traces of ended gatherings before the line-ups. A stored decline for an ended gathering then always counts in `invitations_and_responses`, also when its project expires in the same run.

### The binary writes the entry

`delete_expired_data_once` collects the counts of both parts and writes one entry at its end, also when the settings cannot be read. The counts of a part that did not succeed are absent, because a zero would claim that nothing had expired. `tracing` leaves out a field whose value is `None`. The level is `info` when any count is above zero and `debug` otherwise. The use cases write no log, as the concept of logging asks.

### Records and documentation

No decision here needs a record. Logging, background work, retention and concurrency each have a section in arc42, and no existing record changes. In `docs/arc42/08-cross-cutting-concepts.md` these sections change:

- [Background work](../../../../docs/arc42/08-cross-cutting-concepts.md#background-work) says that a job logs only its failures. It gains the exception that the deletion of expired data also logs how many rows it deleted.
- [Retention of personal data](../../../../docs/arc42/08-cross-cutting-concepts.md#retention-of-personal-data) gains that each use case returns its counts, that the binary logs them in one entry and why the entry holds only numbers. The log can live longer than the data.
- [Concurrency](../../../../docs/arc42/08-cross-cutting-concepts.md#concurrency) gains the order in which the deletion of a member, the deletion of a project and the deletion of expired data lock changes that a member has yet to hear, links and line-ups. It also names the case without such an order, which are records of an ended gathering whose project has not expired.

In `docs/arc42/10-quality-requirements.md` the scenario "Order of locks" gains the two integration tests that run the deletion of a member against the deletion of expired data.

The names of message and fields live in `docs/operating/personal-data.md` and not in arc42.

## Risks / Trade-offs

- [A new table with a cascade escapes the count] → The scenarios for expired invitations and projects compare exact numbers for the tables of today. The section on retention says that a use case counts every row it deletes.
- [An answered invitation counts as 2] → The name of the field and the guide say that it counts rows of both.
- [In a small ensemble a number can hint at a person, such as one cleared comment] → The entry names no gathering and no member. The issue asks for the numbers.
- [The methods for deletion also serve the deletion of a gathering or a project] → They delete the same rows as before. Only the order and the return value change, and the existing tests of those actions cover them.
