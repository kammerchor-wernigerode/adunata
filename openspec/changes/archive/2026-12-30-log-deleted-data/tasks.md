# Tasks

## 1. Counts of the use cases

- [x] 1.1 Let `delete_ended_sessions` and `delete_used_and_ended_links` return their number of rows and `access_application::delete_expired` return both counts after the commit. Verify with the existing unit tests in `server/access/application/src/expiry.rs`, extended by the expected counts.
- [x] 1.2 Let `remove_messages_in` in `server/delivery/application/src/messages.rs` and the `remove` of the port of Participation return the number of removed messages. Verify that `a_removal_takes_sent_messages_too` also expects the number 2.
- [x] 1.3 Let the store of Participation return the rows of each deletion that the run uses, and delete responses, stored declines, named gatherings and old links by name before the row they hang on, as design.md describes. Lock the links and the line-ups of the projects first, and lock the rows of a member in the same order in the deletion of the member. Verify with task 1.4, the existing tests for deleting a gathering and a project, an integration test in which the deletion of a member holds a link while the run waits and one in which a member has rows in two projects that expire in the same run.
- [x] 1.4 Let `participation_application::delete_expired` return its five counts after the commit, with the traces of gatherings deleted before the line-ups. Verify with the adapted order in `expired_data_goes_under_the_lock_of_its_project_and_with_its_mails` and with integration tests for each scenario of the requirement "Rows counted by the deletion of expired data".

## 2. Log entry

- [x] 2.1 Write the entry `expired data deleted` at the end of `delete_expired_data_once` in `server/src/main.rs`, with the level and the absent fields that the spec describes. Verify with integration tests for the scenarios of "Log entry of a deletion of expired data", "Failed part of a deletion of expired data" and "Content of the entry about deleted data", built on `logged_while` in `server/src/test_logs.rs`.
- [x] 2.2 Verify the scenario "Nothing has expired" with an integration test that captures the log at the level `debug`. Extend the helper in `server/src/test_logs.rs` for it, and look only at entries with the message `expired data deleted`, because the database library also logs at that level.

## 3. Documentation

- [x] 3.1 Name the message `expired data deleted` and its seven fields under "Periods" in `docs/operating/personal-data.md`. Say which data each field counts, that it counts rows, that a run without a deletion leaves no entry in the log and that a field is missing when its part failed. Verify each field against the table in design.md.
- [x] 3.2 Add the numbers of deleted rows to what the log holds under "Logs" in `docs/operating/personal-data.md`. Verify that the section still says that the log holds no personal data.
- [x] 3.3 Update "Background work", "Retention of personal data" and "Concurrency" in `docs/arc42/08-cross-cutting-concepts.md` and the scenario "Order of locks" in `docs/arc42/10-quality-requirements.md` as design.md describes. Verify that no sentence there still says that every job logs only failures, that the order of locks matches the statements in the stores of Participation, that the scenario names both tests of task 1.3 and that `python3 dev/markdown_links.py` prints nothing.
