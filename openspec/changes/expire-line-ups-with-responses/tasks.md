## 1. Deletion functions of the owning modules

- [x] 1.1 Add a public function to `server/src/mail.rs` that deletes every row of `mail_outbox` of the given project ids, and a test in its tests module that it deletes the sent, failed and waiting mails of a given project and keeps the mails of another project and of invitations
- [x] 1.2 Add a public function to `server/src/project_links.rs` that calls the function of 1.1, then the deletion of line-ups of 1.3, then deletes the rows of `project_links` of the given project ids, in the order in which the migrations created the foreign keys from `members`, and a test that the line-ups, the stored declines, the record of named gatherings and the old links of those projects go with them while another project keeps its links
- [x] 1.3 Add a public function to `server/src/projects.rs` that locks the projects whose last day of the last gathering, cancelled gatherings included, lies before a given date and that still hold a line-up, a link or a mail with `ORDER BY id FOR UPDATE`, then in a second statement returns the ids of the locked projects still past that date, and one that deletes `line_ups` of given project ids, and a test that a project without a gathering, a project with a later gathering, a project with a cancelled later gathering and an ended project with nothing left are not returned
- [x] 1.4 Remove "The asked members stay." from the doc comment of `delete_declines_ended_before` in `server/src/project_links.rs`

## 2. Retention task

- [x] 2.1 Call the locking function of 1.3 at the start of `expire` in `server/src/responses.rs` when the period for whole responses is not `never`, before comments and invitations, and the function of 1.2 after the deletion of the invitations of old gatherings and before the deletion of their stored declines, and verify with `cargo test` in `server/`
- [x] 2.2 Add tests to the tests module of `server/src/responses.rs`, built on `expire`, `retention` and the existing helpers, one for each scenario of "Expiry of the line-up of a project": past the period at 366 days, within it at 365 days, cancelled last gathering, project without a gathering, new gathering, deleted gathering at the next run, `never`, and no new row in `mail_outbox`
- [x] 2.3 Adjust `stored_declines_of_asked_members_expire` in `server/src/responses.rs` to the modified scenario, with the gathering in the project and a later gathering of the project that ended 30 days ago, and verify that the member stays asked
- [x] 2.4 Add a test in the tests of `server/src/responses.rs`, where `expire` is reachable, that the link of an asked member of an expired project answers with status 404 after `expire` ran, as the page of an invalid link needs

## 3. Documentation

- [x] 3.1 Name the line-up, the asked members, the links to a project and the mails of a project in the row of `retention.response-days` in `docs/operating/configuration.md`, counted from the last day of the last gathering of the project with cancelled ones, and say that a project without a gathering and the project itself stay
- [x] 3.2 Update "Retention of personal data" in `docs/arc42/08-cross-cutting-concepts.md` as design.md describes, replacing the statement that the asked members stay
- [x] 3.3 Name the new functions in the rows of `projects`, `project_links` and `mail` in `docs/arc42/05-building-block-view.md`
- [x] 3.4 Say in `docs/arc42/12-glossary.md` and `docs/arc42/04-solution-strategy.md` that the retention also covers the line-up, the asked members and the links of a project
- [x] 3.5 Run `python3 dev/markdown_links.py` and verify it prints nothing
