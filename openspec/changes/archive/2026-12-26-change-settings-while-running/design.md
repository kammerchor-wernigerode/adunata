# Design

## Context

See [proposal.md](proposal.md) for the motivation. `Configuration::load` in `server/src/configuration.rs` takes a list of sources and returns typed values. `server/src/main.rs` copies these values into `AppState`, `participation::Settings`, `delivery::Delivery` and the loop `delete_expired_data`, where they stay fixed for the life of the process. `legal_links`, `contact_mail` and `ensemble_name` sit in `AppState` as plain fields, and the synchronous methods of `Wiring` in `access.rs` and `participation.rs` read them. Mails are written into the outbox by the request, except for the header `Reply-To`, which the mailer adds at delivery.

`connect_to_current_schema` in `server/src/database.rs` holds the schema check of `grant-organizer`. Configuration is no context in the building block view, so it has no crates of its own.

## Goals / Non-Goals

**Goals:**

- One check and one order of sources for start, page and command.
- No path by which a failed read deletes data earlier than an organizer or operator asked for.

**Non-Goals:**

- Changing a setting of the start while Adunata runs.
- A history of changes or a record of who changed a value.
- Watching the environment or the configuration file for changes.

## Decisions

Decisions that the issue makes are marked "from the issue". The rest are calls of this design.

### Order of the sources and the seven settings (from the issue)

The order is environment, configuration file, database, default. Only the seven settings may come from the database. Nothing is imported, and every setting can still be set in the environment and the file. A value in one of these locks the setting.

The files `.env.local` and `.env` of a development build are sources of the operator too, so they rank above the database and lock. The alternative, ranking them below the database, would make them the only file that a page can override.

Documented in section 8, Configuration. It adds a source to [ADR 0014](../../../../docs/decisions/0014-optional-configuration-file-in-toml.md) without changing what that record decides, so it needs no record.

### Resolution in two steps

The start reads environment and files as today and reports all their problems at once with status 78, before it touches the database. That includes the seven settings where these sources set them. `Configuration` keeps, for every setting, the given text and the source that set it. A second step resolves the seven settings from these texts and the rows of the database. It runs the existing functions such as `load_retention`, `load_contact_mail` and `load_ensemble_name` with the database as the last source, so one check serves every source. Page, `--list` and the check before a write use the same functions. A problem of a value from the database names the key, such as `retention.comment-days`, because no variable is involved.

A name of only spaces already counts as not set. The resolution treats it so in each source, so it falls through to the next one and does not lock the setting with an empty value.

### A table with one row per setting

A migration creates the schema `configuration` with the table `settings`. It has the column `name` as primary key, such as `ensemble.name`, with a check for the seven names, and the column `value` as text that is not empty. A missing row means that the database does not set the setting. The value is text in the spelling of the environment, so it passes the same parser. The check on the names keeps a secret or a setting of the start out even if the code has a mistake.

One row with a typed column per setting was rejected, because it needs a second set of checks and a mapping for each column. The binary owns the schema, because configuration belongs to no context. A context of its own was rejected, because it has no domain and every context would depend on it.

Documented in section 8, Ownership of tables. No record, because that section holds the subject.

### Read on use instead of a notification

`AppState` holds a shared handle to the last resolved values instead of three plain fields. A layer around the API routes reads the seven rows and refreshes the handle before the handler runs, so each request sees every change that was stored before it began. The routes for health and for the catalogs need no setting and stay outside the layer. The loop of mail delivery reads before each pass and sets `reply_to` from the result. The hourly deletion reads before each run. `serve` reads once after the migration, before it creates the first organizer, and `grant-organizer` reads after its schema check.

Two requests can finish their reads in another order than they began. The handle therefore numbers each read when it starts and keeps a result only if no later read has stored one. It picks the last value for an invalid one under the same lock. Without the numbers, a slow old read could bring back an old value for a request that began after the change. After a save the request takes a number and reads once more. If that read fails, the handle keeps the saved values under the same number, so they never replace those of a later save. The number comes right after the commit and not with it. Another save that commits and takes its number in between can lose to the earlier one, but only when the read after the earlier save fails, and the next successful read corrects it.

The price is one small query per API request and one per delivery pass, which is every two seconds. `LISTEN` and `NOTIFY` was rejected, because it needs a connection of its own, breaks silently behind some connection poolers and needs a second path for a lost connection. Polling on a timer was rejected, because a change would then take effect after an unknown delay and a test would have to wait.

Documented in section 8, Configuration. No record.

### Failure to read never shortens a period

If a read fails, a request uses the last values and the log names the failure. If a stored value that applies is invalid, only its setting keeps the last value and the others apply, because a change that was saved would otherwise have no effect. This keeps `GET /api/legal-links` independent of the database, as it is today. The hourly deletion of Participation skips its run in both cases, because falling back to the default of 30 days would destroy comments that `never` protects. Access deletes ended sessions and sign-in links in every run, because that needs no setting. At start there are no last values, so an invalid stored value that applies ends `serve` with status 65, which means that the data does not fit the release and which the supervisors do not restart. The operator repairs it with `adunata config`, which can therefore write and unset without resolving the other settings. An invalid stored value of a locked setting has no effect in any of these cases, and the command refuses to change it while the lock holds.

Documented in section 8, Configuration and Retention of personal data.

### API

`GET /api/settings` returns a list of entries with `key`, `value`, `default` and `source`, and a flag for the password of the mail server. `source` is `operator`, `database` or `default`, because the page needs no finer answer. Building the answer from an explicit list of keys means that a new setting stays hidden until someone adds it.

`PATCH /api/settings` takes a list of changes with a key of the seven and a value, where `null` or an empty text removes it. It checks every change first and then stores all in one transaction. It answers with the same body as the read. A refusal has status 422 and the shape of `web::ValidationErrors`, with the key as the field. The new codes `locked` and `unconfirmed` join `invalid` and `tooLong`. Sending only changed settings keeps two organizers from undoing each other and keeps defaults out of the database. `PUT` of all seven was rejected for that reason.

The routes live in the binary, next to the legal links, and call the session check of Access through `access_adapters::check`. They use `web::action`, so the existing layer logs them.

### Page (layout from the prototype)

`/settings` is an overview to read, and each table of the configuration file with a changeable setting has a form at `/settings/<table>`. Members and sections work the same way, where a list leads to a form and back. One form with every setting was rejected, because it grows with each setting and puts an error far from "Save". The price is one more press for each change.

A table has one panel. It stands under "Details and rules" when an organizer can change one of its settings, otherwise under "Server". So the time zone stands next to the default language, although only the operator sets it. A setting without a table would stand in the panel "General". No such setting exists, so nothing is built for it.

The overview shows text, because a field promises an input. The forms share one component, which gets the settings of its table and holds the check, the save, the question and the focus. The route of each table names its fields. A form sends only the changed settings of its table and waits for a fresh read when it opens. "Cancel" discards the input without a question, as every form does.

`never` is a checkbox, because a person should not have to know the word that the configuration uses. An unlocked field is empty while the default applies, and its description names the default. Prefilling the default was rejected, because an organizer could then not tell a chosen 30 from the default.

The question uses `QuestionDialog`, the dialog of `DestructiveQuestion` without its trigger. The form opens it when the entered period is shorter than the one it shows. Another organizer can still make the period longer while the form is open. The server therefore enforces the question. It takes a lock on the table that every other write waits for, compares the periods before and after the change and refuses a shorter one that the change does not confirm. For an invalid stored period both sides of the comparison use the same last value, so a read that ends meanwhile cannot look like a shorter period. The form then reads the periods again and asks. A period that the organizer did not change takes the value just read, because the form would otherwise send its old value as a change. When the operator has locked a changed period meanwhile, the form shows the lock and its error as after a refused save, because a question about a value that can no longer be saved would be wrong. The confirmation belongs to one period, because a question about comments does not cover the responses. A fresh read right before the save was rejected as the only guard, because another save can still come between the read and the write. The command does not ask, because a script must be able to run it.

### Locked fields and their explanation (from the prototype)

A locked text field is read-only and not disabled, so a keyboard reaches it and its value can be copied. Select and checkbox have no such state in HTML and stay disabled. The look sits in the shared fields, so every form has it, also for the moment in which it saves. The soft text colour of the earlier look reaches only 3.96:1 on the new fill, so the text keeps the text colour.

The lock is a `Button` with the `Tooltip` of shadcn. Radix opens no tooltip on a tap and closes it on scrolling, so the component controls the open state itself. The accessible name of the button holds the explanation. The component drops the description that Radix adds, because a screen reader would read the sentence twice. When the operator locks a setting while its form is open, the focus goes to that lock with the error as its description, because "Save" can be gone by then. The same holds for a save that succeeds and finds the whole table locked. The bar then stays for "Saved." and "All settings", so the status region is not mounted anew and a screen reader hears it.

Below a label the tooltip has to clear the value first. That distance counts only downwards, as a shift of the content and as room that Radix needs below. As the offset of Radix it would also apply after a flip and lift the tooltip far above its icon.

### Command

`adunata config` follows the grammar of the issue. It first checks its arguments and a new value (status 2), then the configuration (78), then the connection and the schema (75 or 65) and last whether the setting can change (1). So every form behaves as `grant-organizer` does against another schema, even one that only reads the environment. A refused value counts as a wrong argument, as a wrong mail address of `grant-organizer` does.

The value and the list go to standard output as plain text, separated by tabs, so a script can read them. The list and the value of a single setting show a control character as a space and leave out line breaks at the end, because the environment can set a value of several lines, such as the trusted proxies. Refusals go to standard error. Output that cannot be written, as on a full disk, ends with status 1, so that a script does not keep a truncated list. A reader that closes the output early, such as `head`, is no failure. Problems of the configuration and the database stay log entries, as for `grant-organizer`, but this command writes its log to standard error, so that a warning never mixes with a value. A value that starts with a dash and is no number counts as an option that the command does not offer, because it would otherwise store a mistyped option as a name. After `--` such a value goes through the same check as every other, because a name may start with a dash. The password in `database.url` can sit in the user part or in the query, and both are masked. The path in a `password-file` setting is no secret and is printed.

An operator who runs the command without the environment of the service sees other locks than the server. The installation guide therefore gives the call for each way of installing.

### NixOS module (from the issue)

`localization.defaultLanguage` becomes nullable with the default `null`, like the other six options, and its variable moves to `lib.optionalAttrs`.

## Architecture documentation

|Section|Change|
|-|-|
|3, Technical context|The row of the operator names the command `adunata config`.|
|5, Building block view|The black box of the binary names the settings that change while Adunata runs and their module.|
|8, Ownership of tables|The binary owns the schema `configuration` and names no schema of a context.|
|8, Configuration|The database as a source, locks, the read on use, the failure rule and the rejected alternatives. The sentence that the binary reads all settings once at start changes.|
|8, Retention of personal data|Participation deletes nothing in a run without usable settings.|

No decision needs a record in `docs/decisions/`, because each has a section above and none changes an existing record.

## Risks / Trade-offs

- [An organizer shortens a period by mistake and data is gone after at most an hour] → The question names the consequence. An operator can lock the period.
- [Any organizer can change the contact address and the legal links, which are public] → This is what the issue asks for. The check allows only `http` and `https` links of at most 2000 characters, because every request reads them and every mail carries them, and an operator can lock each setting.
- [A lost database makes `GET /api/legal-links` wait for the connection timeout of five seconds] → It then answers with the last values. No other page works without the database either.
- [A restored backup brings its settings back, retention periods included] → The backup guide says so.

## Migration Plan

`serve` applies the migration. The new table is empty, so every instance keeps its values, with one exception. The NixOS module no longer sets the default language, so a `default-language` in the configuration file of such an instance starts to apply, and an unsupported one stops the service with status 78. Without one the language stays `en` through the default of Adunata. An older release refuses the migrated database as after any migration.
