# Tasks

## 1. Settings from the database

- [x] 1.1 Add the next migration in `server/migrations/` with the schema `configuration` and the table `settings` as in design.md, and verify with an integration test that the table refuses another name and an empty value
- [x] 1.2 Keep text and source of every setting in `Configuration` and resolve the seven settings from them and the rows of the database with the existing checks. Verify with tests for the order of the four sources, a name of only spaces, an invalid stored value behind a lock and an invalid stored value that applies
- [x] 1.3 Read the settings in `serve` after the migration and in `grant-organizer` after the schema check, and exit with 65 for an invalid stored value. Verify with tests for the status, for a log without the value and for the language of a granted organizer
- [x] 1.4 Update the sections Configuration and Ownership of tables in `docs/arc42/08-cross-cutting-concepts.md`, let the message in `dev/structure.py` say that the binary names no schema of a context, and verify that `python3 dev/structure.py` and `python3 dev/markdown_links.py` print nothing

## 2. Values that change in a running server

- [x] 2.1 Replace the fixed fields in `AppState` with the shared handle and refresh it before each API request except health and catalogs. Verify with integration tests against one router that a value stored by SQL shows in the next `GET /api/legal-links` and in the next queued mail, that a removed value is gone and that the last values stay when the database is down
- [x] 2.2 Number the reads of the handle, and verify with a unit test that an older read that finishes last does not replace a newer one
- [x] 2.3 Read the settings before each delivery pass and set `Reply-To` from them, and verify with a test that a mail delivered after a change carries the new address
- [x] 2.4 Read the settings before each run of the deletion and skip the run when that fails. Verify with tests that a changed period applies in the next run and that a failed read and an invalid value delete nothing
- [x] 2.5 Update Retention of personal data in `docs/arc42/08-cross-cutting-concepts.md` and verify the links

## 3. API

- [x] 3.1 Add `GET /api/settings` in a new module of the binary with the session check and `web::action`. Verify with integration tests for status 401, for the source of each kind of value and for an answer without the password, its path and every setting the spec leaves out
- [x] 3.2 Add the code `locked` in `server/web` and `PATCH /api/settings`. Verify with integration tests for a locked setting, a refused value next to a valid one, a removed value, a change that leaves other settings alone, a request without a session and a log entry without values
- [x] 3.3 Regenerate the OpenAPI document and the client as `CONTRIBUTING.md` describes, and verify that the contract checks pass
- [x] 3.4 Update the black box of the binary in `docs/arc42/05-building-block-view.md` and verify the links
- [x] 3.5 Refuse a shorter retention period without its confirmation with the code `unconfirmed`, under a lock on the table. Verify with integration tests for a missing confirmation, for a confirmation of only the other period and for another save at the same time

## 4. Command

- [x] 4.1 Add the subcommand `config` with reading, writing, `--unset` and `--list`. Verify with tests for each form, for the order of the exit statuses in design.md and for refusals that leave the database unchanged
- [x] 4.2 Mask secrets in every output, and verify with tests for both passwords, for a password file, for both places of a password in `database.url` and for a refused password argument
- [x] 4.3 Verify with an integration test that a write of the command shows in the next request to a router that was already running, and that the command exits with 65 against a database behind and one ahead of the release
- [x] 4.4 Describe the command and the database as a source in `docs/operating/configuration.md`, mark the seven settings in its table without breaking `dev/test_nixos_module.py`, and update the introduction, the list of sources and the meaning of the default language
- [x] 4.5 Add the command to `docs/operating/installation.md` with the note that it reads the same settings as the server and with the call for the container, the release binary and NixOS, and extend its table of exit statuses. Name the command in the technical context of `docs/arc42/03-context-and-scope.md`. Verify the links
- [x] 4.6 Say in `docs/operating/backup.md` that the dump of the database holds the settings stored there and that a restore brings them back, and in `docs/operating/personal-data.md` that `contact.mail` can live in the database. Verify the links

## 5. Page "Settings"

- [x] 5.1 Extract the dialog of `DestructiveQuestion.tsx` so that a form can open it, and verify that the existing tests of the question pass unchanged
- [x] 5.2 Add the texts to `server/locales/en.ftl` and `server/locales/de.ftl` as the spec quotes them, with a message for the code `locked`, and verify that the checks of the catalogs pass
- [x] 5.3 Add the route `client/src/routes/_organizer/settings/index.tsx` with the form for the seven settings, the check in the client, the locked fields and the section "Set by the operator". Verify with integration tests for the empty field with its default, a locked field with its accessible description, two invalid fields, a refusal of the server, a request that holds only changed settings, an emptied field and both states of the password
- [x] 5.4 Open the question before a shorter period. Verify with integration tests for fewer days, `never` to the default, a longer period, "Back", an invalid value next to a shorter period and a refusal after the confirmation
- [x] 5.5 Show the values of the server and "Saved." after a save and refresh the legal links, and verify with a test that the header shows the new name
- [x] 5.6 Verify the page at 320 px, at 390 px with text at 200 % and at 1280 px in both colour schemes and both languages. It scrolls only vertically and every label is whole
- [x] 5.7 Ask when the server refuses an unconfirmed period. Verify with integration tests for a period that got longer while the page was open and for a question that is already open
- [x] 5.8 Show the value just read for a period that the organizer did not change. Verify with an integration test in which another organizer changes both periods and the page sends only one

## 6. Overview, forms and locked fields

- [x] 6.1 Give disabled and read-only fields the new look in `input.tsx`, `textarea.tsx`, `native-select.tsx`, `checkbox.tsx`, `command.tsx` and `DatePicker.tsx` of `client/src/components/`. Verify the forms of a member, a gathering, a project and a section and the response page in both colour schemes, also while they save, and the check mark under forced colours
- [x] 6.2 Add `tooltip.tsx` with the command line tool of shadcn, its provider around the app and a component for the lock. Verify in a browser the keyboard below the edge of the window, Escape, repeated taps and a tap beside the lock
- [x] 6.3 Turn `/settings` into the overview with its three groups, panels and values in words. Verify with integration tests for the default, a setting without a value, the periods, a locked setting, a table that is locked as a whole, both states of the password and the row of the sections
- [x] 6.4 Show failures of sections and settings separately and move the focus after "Try again". Verify with an integration test for each of the three cases
- [x] 6.5 Replace the one form by the forms of the five tables and move its tests there. Verify with integration tests for "All settings" after a save, the next change after a save, the hints, a tick next to an error and the focus on the lock of a setting that the operator set meanwhile
- [x] 6.6 Open `/settings` from the header and remove the link "All settings" from the list of sections. Verify with a test that the entry is the current one on a form and on the list
- [x] 6.7 Correct the way to the page in `docs/operating/configuration.md` and verify the links
- [x] 6.8 Keep the focus and the outcome when a save finds the whole table locked and when only one of two failed loads succeeds. Ask no question about a period that the operator locked meanwhile. Verify with integration tests for each of the three
- [x] 6.9 Open the explanation upwards right above its lock when the window has no room below the value. Verify with an end-to-end test that scrolls the lock to the lower edge
- [x] 6.10 Verify overview and forms at 320 px, at 390 px with text at 200 % and at 1280 px in both colour schemes and both languages. They scroll only vertically and every label is whole

## 7. NixOS module

- [x] 7.1 Give `localization.defaultLanguage` in `nix/module.nix` the default `null`, set its variable only when the option is set and let the descriptions of the seven options name the page and the command. Verify in `nix/test.nix` that a unit without these options sets none of the seven variables
- [x] 7.2 Update the paragraph on `services.adunata.configFile` in `docs/operating/installation.md`, which counts `default-language` among the keys without effect in the file, and verify the links
