# Quality requirements

The quality goals in [Introduction and goals](01-introduction-and-goals.md) name what matters. The scenarios below make them checkable. Each names the test or check that verifies it, or says that no check exists yet. Where a table has a priority, A weighs more than B.

## Operability

|Scenario|Context|Stimulus|Response|Verified by|
|-|-|-|-|-|
|Invalid configuration|An operator starts a new instance.|Two required settings are missing and one has the wrong format.|Adunata exits with status 78 before it opens a port or touches the database. The log names all three settings in one entry each. It shows no secret value.|[`server/tests/startup.rs`](../../server/tests/startup.rs) and `several_settings_missing` in [`server/src/configuration.rs`](../../server/src/configuration.rs)|
|Mail server outage|The mail server of the ensemble is unreachable for an evening and the night after it.|An organizer invites members during the outage.|The invitations exist at once. Their mails wait in the outbox and arrive at their next attempt, at most one hour after the server is reachable again.|`invitation_succeeds_while_the_mail_server_is_down` in [`server/src/invitations.rs`](../../server/src/invitations.rs) and `mail_server_comes_back` in [`server/src/delivery.rs`](../../server/src/delivery.rs). `the_attempt_after_the_longest_wait_fails_for_good_and_drops_the_content` and `the_delay_doubles_from_10_seconds_up_to_an_hour` in [`server/delivery/domain/src/message.rs`](../../server/delivery/domain/src/message.rs) for the length of the wait and of the longest pause|
|Update|An operator installs a newer release over a running instance.|The service starts.|Adunata applies the pending migrations.|`start_after_an_update` in [`server/src/database.rs`](../../server/src/database.rs)|
|Failed update|An operator installs a newer release with several pending migrations.|A migration fails after another one succeeded.|Adunata does not start. Schema, data and the table of applied migrations are as before, and the older release starts again.|`failed_migration_takes_back_the_whole_update` in [`server/src/database.rs`](../../server/src/database.rs) for the database, the error and the older release. No check yet that `serve` exits on this error.|
|Downgrade|An operator starts an older release against a database that a newer release migrated and that still supports the older one.|The service starts.|Adunata accepts requests, logs one warning and leaves the schema unchanged. The newer release starts again afterwards.|`start_after_a_downgrade` in [`server/src/database.rs`](../../server/src/database.rs) for the start, the warning and the newer release. The flake check `previousReleaseTests` for the functions of the previous minor release, once a stable release exists. Until then `nextReleaseSchema` runs the current tests on the schema of the next one.|
|Migration that would end the way back|A developer renames or removes something that the previous minor release still uses.|The build runs.|The build fails unless the removal waits for a later minor release. It also fails once the version reaches that release and the migration still waits.|`previousReleaseTests` in [`flake.nix`](../../flake.nix), once a stable release exists, and [`dev/test_next_schema.py`](../../dev/test_next_schema.py)|
|Data in both shapes|A database holds an old and a new shape of the same data.|The older and the newer release write in turn.|Each release reads what the other one wrote.|The tests in [`server/src/migration_patterns.rs`](../../server/src/migration_patterns.rs) for seven frequent changes|
|Downgrade without support|An operator starts an older release against a database that a newer release migrated and that no longer supports the older one.|The service starts.|Adunata exits with status 65 and changes nothing, so systemd does not restart it.|`start_after_a_downgrade_below_the_oldest_version` in [`server/src/database.rs`](../../server/src/database.rs)|

## Security

|Scenario|Context|Stimulus|Response|Verified by|
|-|-|-|-|-|
|Unknown address at sign-in|Someone tries to learn who organizes the ensemble.|A sign-in link is requested for an address that belongs to no active organizer.|Adunata answers exactly as for an organizer and sends no mail.|`unknown_address` in [`server/src/access.rs`](../../server/src/access.rs)|
|Request from another origin|An organizer is signed in and visits a page on another origin.|That page makes the browser send a request that changes data.|Adunata rejects it with status 403 and changes nothing.|`request_from_another_origin` in [`server/src/access.rs`](../../server/src/access.rs)|
|Guessed link|Someone tries secrets to reach invitations.|A request carries a secret that matches no invitation.|Adunata answers with status 404 and an empty body, the same as for a revoked link.|`guessed_link` in [`server/src/responses.rs`](../../server/src/responses.rs)|
|Personal link absent from logs|A member opens the response page and answers through it.|Adunata handles the requests.|No line that Adunata logs contains the secret, and no request line carries it, because it sits in the fragment.|`request_with_a_personal_link` in [`server/src/responses.rs`](../../server/src/responses.rs) and [`client/src/routes/invitation/invitation.integration.test.tsx`](../../client/src/routes/invitation/invitation.integration.test.tsx)|
|Expiring comments|The operator kept the default retention.|A gathering ended 31 days ago.|Its responses exist without their comments. After 365 days its invitations and responses are gone while the gathering stays.|`default_retention` and `responses_expire` in [`server/src/responses.rs`](../../server/src/responses.rs)|
|Organizer route without a session|A developer adds an organizer route and forgets the extractor.|The integration tests run.|The test that calls every operation without a session names the route and fails.|`every_organizer_operation_requires_a_session` in [`server/src/api.rs`](../../server/src/api.rs)|

## Reliability

The scenarios follow the concepts for [transactions](08-cross-cutting-concepts.md#transactions) and [error handling](08-cross-cutting-concepts.md#validation-and-error-handling).

|Scenario|Context|Stimulus|Response|Priority|Verified by|
|-|-|-|-|-|-|
|Technical error in an action|A person runs an action.|A technical error occurs in the middle of the action.|The action changes nothing. The log holds one entry with an identifier, and the person sees only the identifier. No partial change and no error without a log entry remain.|A|`a_port_that_fails_in_the_middle_stores_nothing_and_logs_one_identifier` in [`server/src/sections.rs`](../../server/src/sections.rs) for the routes of Roster, and `a_failed_step_commits_nothing` in [`server/roster/application/src/sections.rs`](../../server/roster/application/src/sections.rs). `a_revocation_that_fails_in_the_database_keeps_role_and_session` in [`server/src/members.rs`](../../server/src/members.rs) for the routes of Access, and `a_revocation_that_fails_at_any_step_commits_nothing` in [`server/access/application/src/roles.rs`](../../server/access/application/src/roles.rs). `a_cancellation_whose_mails_fail_stores_nothing_and_names_one_identifier` in [`server/src/gatherings.rs`](../../server/src/gatherings.rs) for the routes of Planning, and `a_technical_error_after_the_event_commits_nothing` in [`server/planning/application/src/gatherings.rs`](../../server/planning/application/src/gatherings.rs). `an_invitation_whose_mail_fails_stores_nothing_and_names_one_identifier` in [`server/src/participation.rs`](../../server/src/participation.rs) for the routes of Participation, and `a_mail_that_cannot_be_queued_commits_nothing` in [`server/participation/application/src/invitations.rs`](../../server/participation/application/src/invitations.rs).|
|Simultaneous changes|Two people work on the same data.|They change it at the same time.|The result equals one of the two orders. No change is lost.|A|`two_concurrent_revocations_leave_one_organizer` and `two_concurrent_deactivations_leave_one_organizer` in [`server/src/members.rs`](../../server/src/members.rs) for the last organizer. `concurrent_grant_and_deactivation_leave_no_inactive_organizer` in the same file for the grant of the role. `two_sign_ins_with_one_link_at_the_same_time_start_one_session` in [`server/src/access.rs`](../../server/src/access.rs) for a sign-in link. `concurrent_moves_leave_distinct_positions` in [`server/src/sections.rs`](../../server/src/sections.rs) proves only that no two sections share a position. `second_save_into_the_same_project_waits_for_the_first` in [`server/src/joins.rs`](../../server/src/joins.rs) for two gatherings that join one project. `answer_waits_for_a_cancellation_in_progress` and `cancellation_waits_for_an_answer_in_progress` in [`server/src/project_links.rs`](../../server/src/project_links.rs) for an answer and a cancellation. No check yet for the others.|
|Order of locks|A use case changes several aggregates in one transaction.|A second use case changes the same aggregates at the same time.|Both use cases lock in the order of the [concurrency](08-cross-cutting-concepts.md#concurrency) concept. Neither blocks the other for good.|A|`deletion_lets_a_writer_of_a_line_up_reference_an_organizer` and `deletion_lets_a_writer_of_an_invitation_reference_an_organizer` in [`server/src/members.rs`](../../server/src/members.rs) for a member and the writers that reference it. `join_holds_no_invitation_while_it_waits_for_a_member_about_to_be_deleted` and `move_between_projects_never_holds_its_gathering_while_it_waits_for_an_earlier_one` in [`server/src/joins.rs`](../../server/src/joins.rs) for a gathering that joins a project. `deletion_of_a_member_holds_no_mail_while_it_waits_for_an_invitation` in [`server/src/gatherings.rs`](../../server/src/gatherings.rs) for a message of the outbox. No check yet for the others.|

## Accessibility

|Scenario|Context|Stimulus|Response|Verified by|
|-|-|-|-|-|
|Member form at 200 % on a phone|A member with low vision opens the personal link on a phone 390 px wide with the text enlarged to 200 %.|The member answers.|The response form and the overview scroll only vertically, axe finds no violation in light or dark mode and no control breaks the Content Security Policy.|[`client/e2e/invitation.e2e.ts`](../../client/e2e/invitation.e2e.ts)|
|Calendar by keyboard|A member uses a keyboard and a screen reader.|The member picks the day of arrival.|The calendar offers only the days of the gathering, moves with the arrow keys and names its grid and each day.|`operates the calendar by keyboard and offers only the days of the gathering` in [`client/src/routes/invitation/invitation.integration.test.tsx`](../../client/src/routes/invitation/invitation.integration.test.tsx)|

## Localization

|Scenario|Context|Stimulus|Response|Verified by|
|-|-|-|-|-|
|Plural forms|A member reads the client or a mail in German or English.|A text states a count of 0, 1 or 2.|Each count uses the grammatically correct form of the language, such as "braucht ein Bett" and "braucht 2 Betten"|`plural_forms_in_german` and `plural_forms_in_english` in [`server/src/localization.rs`](../../server/src/localization.rs) and [`client/src/l10n/bundle.integration.test.ts`](../../client/src/l10n/bundle.integration.test.ts)|

## Maintainability

The goal covers the sub-characteristics modularity, modifiability, testability and analysability. Reusability has no scenario, because Adunata is one product and flexibility without a need only adds abstraction. The [testing concept](08-cross-cutting-concepts.md#testing) says what each level of tests proves.

|Scenario|Context|Stimulus|Response|Priority|Verified by|
|-|-|-|-|-|-|
|Forbidden dependency|A contributor works on the server.|A change adds a dependency in a forbidden direction or a cycle.|The build fails and names both building blocks. No cycle and no forbidden dependency passes any build.|A|[`dev/structure.py`](../../dev/structure.py), and Cargo refuses a cycle|
|Infrastructure in the domain|A contributor works on a building block of the domain.|The building block uses the database, HTTP or mail.|The build fails. The domain imports none of them.|A|[`dev/structure.py`](../../dev/structure.py)|
|Foreign table|A contributor works on a context.|The context reads or writes a table that it does not own.|The build fails. Each table has one owner and no other context accesses it.|A|[`dev/structure.py`](../../dev/structure.py) for the schemas that an adapter crate and the binary name.|
|Change of a domain rule|A rule of the domain changes, such as the deadline for responses.|A contributor implements the change.|The change lies in one building block of the domain. No adapter changes.|A|No check yet.|
|New action in a context|A context gets an action.|A contributor implements it.|No other context changes. One context is touched.|A|No check yet.|
|Other delivery or sign-in|An operator needs another way of delivery or of sign-in.|A contributor adds it.|An adapter appears and the domain stays as it is.|B|No check yet.|
|Change of a table|The structure of a table changes.|A contributor changes it.|Only its owner changes. One context is touched.|B|No check yet.|
|Major version of a framework|A major version of the web framework or of the database library appears.|A contributor upgrades it.|Only adapters change. The domain stays as it is.|A|No check yet.|
|New layout of a page|A page gets a layout.|A contributor changes it.|Only the folder of its route in the client changes. The server stays as it is.|B|No check yet.|
|Test of a rule|A rule has a defect.|A unit test runs.|The test shows the defect without I/O. It runs without a service in less than one second.|A|The check `serverUnitTests` of the flake, which runs the tests of the domain crates in the sandbox of Nix without a service|
|Test of an action|A contributor tests the course of an action.|The test runs.|The test replaces the ports and needs no PostgreSQL. Every test of domain and use cases runs without a service.|A|The check `serverUnitTests` of the flake, which runs the tests of the application crates in the sandbox of Nix without a service|
|Duration of the build|The server consists of 19 crates.|A contributor pushes a change to a pull request.|The checks that run on every push finish within 12 minutes.|B|No check yet. A change that adds a crate reports the duration in its pull request.|
|Place of a rule|A coding agent looks for the place of a rule.|The agent reads the building block view.|The view leads to one building block. Names in documentation and code are equal, checked in the build.|A|[`dev/structure.py`](../../dev/structure.py) for the places of the crates|
|Structure of a change|The maintainer reviews the structure of a change.|The maintainer reads the changed paths.|The path of each file shows its context and its ring. No look into the file is needed.|B|No check yet.|
|Building block added|A context or a building block appears.|A contributor adds it.|It has the same inner structure as every other one. No deviation passes the build.|B|[`dev/structure.py`](../../dev/structure.py)|
|Reason of a structural rule|A reader asks why a rule of the structure holds.|The reader looks it up.|The documentation names the decision, its reason and the rejected alternatives. Each rule of the structure has one such place.|B|No check yet.|
|One concept per task|A building block needs error handling, a transaction, persistence or logging.|A contributor implements it.|The building block uses the documented concept. No second solution for the same task exists.|A|No check yet.|
|Change of the API|A contributor changes a route or a type of the server.|The checks run.|The contract test fails until the tracked OpenAPI document and the generated client code match the server again.|B|`the_client_holds_the_current_document` in [`server/src/api.rs`](../../server/src/api.rs) and `pnpm run check:generated` in `client/`|

## Compatibility

Compatibility is no quality goal of its own. The scenario covers the two formats that other programs read, which are mail and the calendar file.

|Scenario|Context|Stimulus|Response|Priority|Verified by|
|-|-|-|-|-|-|
|Output read by other programs|A mail program or a calendar reads what Adunata sends.|Adunata sends a mail or a calendar file.|The output follows the standard.|B|No check yet.|
