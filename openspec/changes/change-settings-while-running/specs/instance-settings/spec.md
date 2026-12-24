# Spec Delta

## Purpose

Lets organizers and operators see the settings of an instance and change the optional ones while Adunata runs, without weakening what the operator fixed in the environment or the configuration file.

## ADDED Requirements

### Requirement: Settings in the database
Adunata SHALL take each changeable setting from the environment, then the configuration file, then the database, then its default. The changeable settings SHALL be `ensemble.name`, `contact.mail`, `legal.privacy-url`, `legal.imprint-url`, `localization.default-language`, `retention.comment-days` and `retention.response-days`. Every other setting SHALL be a setting of the start and SHALL never come from the database.

#### Scenario: Value from the database
- **WHEN** neither the environment nor the configuration file sets `ensemble.name` and the database holds `Vocal Ensemble Lindenhall` for it
- **THEN** `GET /api/legal-links` returns `ensembleName` as `Vocal Ensemble Lindenhall`

#### Scenario: Configuration file wins over the database
- **WHEN** the configuration file sets `comment-days = 10` in the table `retention` and the database holds `90` for it
- **THEN** Adunata deletes comments 10 days after the last day of a gathering

#### Scenario: No source sets the value
- **WHEN** no source sets `localization.default-language`
- **THEN** the default language is `en`

#### Scenario: Required setting missing
- **WHEN** neither the environment nor the configuration file sets `smtp.host`
- **THEN** `serve` exits with status 78 before it touches the database, as without this capability

### Requirement: Same effect from every source
Where another capability describes what follows when the operator set or configured a changeable setting, the same SHALL follow from a value in the database. Where it describes what follows without a value, that SHALL hold only when no source sets one.

#### Scenario: Contact mail address from the database
- **WHEN** only the database sets `contact.mail`, to `orga@example.org`, and Adunata delivers a mail
- **THEN** the mail carries the header `Reply-To: orga@example.org`

#### Scenario: Language of a granted organizer
- **WHEN** only the database sets `localization.default-language`, to `de`, and an operator runs `grant-organizer` for an address that no member has
- **THEN** the new member has the language `de`

### Requirement: Locked settings
A changeable setting that the environment or the configuration file sets SHALL be locked. The page and the command SHALL show its value and refuse to change or remove it. In a development build a value from `.env.local` or `.env` SHALL lock the setting too. A name of the ensemble of only spaces SHALL count as not set and lock nothing.

#### Scenario: Locked by the environment
- **WHEN** `ADNT_ENSEMBLE_NAME` is set and an organizer sends a change of `ensemble.name` to the API
- **THEN** the server answers with status 422, names the field `ensemble.name` with the code `locked` and changes nothing

#### Scenario: Value in the database behind a lock
- **WHEN** the database holds a name and the operator then sets `ADNT_ENSEMBLE_NAME` to another one, restarts, removes the variable and restarts again
- **THEN** the name from the environment applies while the variable is set, and the name from the database applies afterwards

### Requirement: Check of a value for the database
A value for the database SHALL pass the same check as the same value in the environment. Adunata SHALL store nothing of a change that holds a value it refuses. It SHALL store the name of the ensemble without spaces at both ends. The link to the privacy notice or the imprint SHALL leave out spaces at both ends of its address, also non-breaking ones, whichever source sets it. Adunata SHALL refuse an address with a control character, such as a tab or a line break, also at its ends.

#### Scenario: Refused value among valid ones
- **WHEN** an organizer sends a valid name and the privacy address `example.org/privacy` in one change
- **THEN** the server answers with status 422, names the field `legal.privacy-url` and stores neither value

#### Scenario: Values that the environment refuses
- **WHEN** a change holds a name of 61 characters, a contact mail address `büro@example.org`, the language `fr` or the retention period `-1`
- **THEN** the page's route and the command each refuse the value

#### Scenario: Space at the end of an address
- **WHEN** the environment sets `legal.privacy-url` to `https://example.org/privacy` followed by a space
- **THEN** `GET /api/legal-links` returns `https://example.org/privacy` as the address of the privacy notice

#### Scenario: Non-breaking space at the end of an address
- **WHEN** an operator stores `https://example.org/privacy` followed by a non-breaking space for `legal.privacy-url`
- **THEN** `GET /api/legal-links` returns `https://example.org/privacy` as the address of the privacy notice

#### Scenario: Tab at the end of an address
- **WHEN** an operator runs `adunata config legal.privacy-url` with `https://example.org/privacy` followed by a tab as the value
- **THEN** the command refuses the value and the database is unchanged

### Requirement: Longest values
Whichever source sets it, Adunata SHALL refuse an address of a page with more than 2000 characters and a number of days with more than 10 digits. Spaces around an address SHALL not count, and the database SHALL hold the address without them.

#### Scenario: Address that is too long
- **WHEN** an organizer sends a privacy address of 2001 characters
- **THEN** the server answers with status 422, names the field `legal.privacy-url` with the code `tooLong` and stores nothing

#### Scenario: Longest address with a space at its end
- **WHEN** a client of the API sends a privacy address of 2000 characters followed by a space
- **THEN** the server stores the address without the space

### Requirement: Invalid value in the database
When a changeable setting applies from the database and its stored value fails the check, `serve` and `grant-organizer` SHALL exit with status 65. The log SHALL name the setting and the database as its source but not the value. An invalid stored value of a locked setting SHALL have no effect.

#### Scenario: Value changed by hand
- **WHEN** someone writes `soon` for `retention.comment-days` into the database by hand and starts Adunata without that setting in the environment and the file
- **THEN** Adunata exits with status 65, deletes no data, and the log names `retention.comment-days` and not `soon`

#### Scenario: Way out through the command
- **WHEN** the database holds that value and an operator runs `adunata config --unset retention.comment-days`
- **THEN** the command exits with 0 and Adunata starts with the default

### Requirement: Change without a restart
A request that reaches a running server after a change was stored SHALL see the new value, whether the page or the command stored it. A mail SHALL carry the contact mail address that applies when its delivery pass begins. The deletion of expired data SHALL use the periods that apply when its hourly run begins.

#### Scenario: Command next to a running server
- **WHEN** a server runs, `adunata config ensemble.name "Vocal Ensemble Lindenhall"` ends with status 0 and a browser then requests `GET /api/legal-links`
- **THEN** the answer of the same server process holds the new name

#### Scenario: New mail after a change
- **WHEN** an organizer changes the name of the ensemble on the page and then sends an invitation
- **THEN** the invitation mail shows the new name

#### Scenario: Removed value
- **WHEN** a server runs with a contact mail address from the database and an operator removes it with the command
- **THEN** the next `GET /api/legal-links` has no field `contactMail`

### Requirement: Settings that cannot be read
When a running server cannot read the settings from the database, it SHALL answer requests with the last values it read. When it finds an invalid value, only that setting SHALL keep its last value. In both cases the deletion after a retention period SHALL skip that run and SHALL never fall back to a default period, while ended sessions and sign-in links SHALL still be deleted. The log SHALL name the failure and no value.

#### Scenario: Deletion while the settings are unreadable
- **WHEN** the database holds `never` for `retention.comment-days` and reading the settings fails at the start of an hourly run
- **THEN** the run deletes no comment and no response, and a later run that reads them keeps the comments

#### Scenario: Change next to an invalid value
- **WHEN** someone writes `soon` for `retention.comment-days` into the database of a running server by hand and an organizer then saves a new name
- **THEN** the next `GET /api/legal-links` holds the new name and the next hourly run deletes no comment

#### Scenario: Legal links while the database is down
- **WHEN** the database stops answering after the server read a privacy address from it
- **THEN** `GET /api/legal-links` still returns that address

#### Scenario: Database lost right after a save
- **WHEN** an organizer saves a privacy address and the database stops answering before the next request
- **THEN** `GET /api/legal-links` returns the saved address

#### Scenario: Two saves and a failed read
- **WHEN** two organizers save one after the other, the server reads the settings after the second save and the read after the first save then fails
- **THEN** the values of the second save stay the last ones

### Requirement: Access to the settings
Only an organizer SHALL be able to read or change the settings through the API. Every organizer SHALL be able to change every changeable setting that is not locked.

#### Scenario: Request without a session
- **WHEN** a request without a valid session reads or changes the settings
- **THEN** the server answers with status 401 and changes nothing

### Requirement: Settings the API returns
The API SHALL return the changeable settings and `http.public-url`, `localization.time-zone`, `mail.sender`, `mail.max-attempts`, `smtp.host`, `smtp.port`, `smtp.encryption` and `smtp.username`. For the password of the mail server it SHALL return only whether one is set. It SHALL return nothing of the tables `database` and `bootstrap`, of `http.listen-address`, of `http.trusted-proxies` and of mail confinement.

#### Scenario: Password of the mail server
- **WHEN** the operator set `ADNT_SMTP_PASSWORD_FILE` to a file with a password and an organizer reads the settings
- **THEN** the answer says that a password is set and holds neither the password nor the path of the file

#### Scenario: Settings the page leaves out
- **WHEN** an organizer reads the settings of an instance with mail confinement
- **THEN** the answer names neither the database, the first organizer, the listen address, the trusted proxies nor the redirect address

### Requirement: Change of single settings
A change through the API SHALL touch only the settings it names and SHALL store all of them or none. The page SHALL send only the settings whose fields the organizer changed.

#### Scenario: Two organizers at the same time
- **WHEN** two organizers open the page, one saves a new name and the other then saves a new imprint address
- **THEN** both new values apply

#### Scenario: Default stays a default
- **WHEN** an organizer saves a new name while no source sets a retention period
- **THEN** the database holds the name and no retention period

### Requirement: Confirmation of a shorter period
A change through the API that shortens a retention period SHALL say for that period that the organizer confirmed the earlier deletion. Without it the server SHALL answer with status 422, name the setting with the code `unconfirmed` and store nothing of the change. It SHALL compare with the period that applies at the moment of the save, also when another save runs at the same time. The command SHALL need no confirmation.

#### Scenario: Period made longer in the meantime
- **WHEN** an organizer opens the page while 30 days apply for the comments, another one saves 365 and the first one then sends 90 without a confirmation
- **THEN** the server answers with status 422 and 365 days still apply

#### Scenario: Confirmation of another period
- **WHEN** a change shortens both periods and confirms only the one of the comments
- **THEN** the server names `retention.response-days` with the code `unconfirmed` and stores neither period

### Requirement: Log entry for each action on the settings
For each read or change of the settings by an organizer, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no value of a setting. A technical error SHALL store nothing, SHALL answer with status 500 and a unique identifier, and SHALL put that identifier into the log.

#### Scenario: Changed contact mail address
- **WHEN** an organizer changes the contact mail address
- **THEN** the log holds one entry with the name of the action and the status 200 and without the address

### Requirement: Page "Settings"
The page at `/settings` SHALL have the reading width, the main heading "Settings", in German "Einstellungen", and one form with a field for each changeable setting. A field SHALL hold the value of its setting, and it SHALL be empty while the default applies. A setting with a default SHALL name that default at its field, also when a value is set. The language SHALL be a select, whose first option stands for the default.

#### Scenario: Default applies
- **WHEN** no source sets `retention.comment-days` and an organizer opens the page
- **THEN** the field "Days until comments are deleted", in German "Tage bis zum Löschen der Kommentare", is empty and its description reads "Without a value: 30 days.", in German "Ohne Angabe: 30 Tage."

#### Scenario: Value from the database
- **WHEN** the database holds a name and an organizer opens the page
- **THEN** the field "Name of the ensemble", in German "Name des Ensembles", holds that name and can be changed

#### Scenario: Page does not load
- **WHEN** the request for the settings fails
- **THEN** the page shows the alert for a failed load with "Try again", in German "Erneut versuchen", and no form

### Requirement: Way to the page
The page "Sections", in German "Register", SHALL link to the page "Settings" with the text "All settings", in German "Alle Einstellungen", also while no section exists. The navigation of the header SHALL stay as it is.

#### Scenario: From the header to the page
- **WHEN** an organizer chooses "Settings" in the header and then "All settings"
- **THEN** the list of sections opens first and the page at `/settings` second

### Requirement: Locked field
A locked setting SHALL show its value in a disabled field whose description reads "The operator set this value.", in German "Diesen Wert hat der Betreiber gesetzt." The description SHALL be the accessible description of the field.

#### Scenario: Locked name
- **WHEN** `ADNT_ENSEMBLE_NAME` is set and an organizer opens the page
- **THEN** the field for the name holds the value, is disabled and has the accessible description "The operator set this value."

### Requirement: Settings of the start on the page
Below the changeable settings the page SHALL show, under the heading "Set by the operator", in German "Vom Betreiber gesetzt", the public address, the time zone, the sender, the number of attempts and the host, port, encryption and user name of the mail server, each in a disabled field. For the password of the mail server it SHALL say "A password is set." or "No password is set.", in German "Ein Passwort ist gesetzt." or "Kein Passwort ist gesetzt."

#### Scenario: Mail server on the page
- **WHEN** the operator set the mail server `mail.example.org` with a user name and a password and an organizer opens the page
- **THEN** the page shows host, port, encryption and user name in disabled fields and "A password is set.", and the password is nowhere in the page

### Requirement: Retention periods on the page
Each retention period SHALL have a field for a whole number of days and a checkbox for `never`, labelled "Never delete comments", in German "Kommentare nie löschen", and "Never delete responses", in German "Rückmeldungen nie löschen". While the checkbox is ticked, the field for the days SHALL be disabled and the setting SHALL be `never`.

#### Scenario: Keep comments
- **WHEN** an organizer ticks "Never delete comments" and saves
- **THEN** the database holds `never` for `retention.comment-days`

### Requirement: Comments and their responses
The checkbox "Never delete comments" SHALL have the description "Deleting a response always deletes its comment too.", in German "Mit einer Rückmeldung wird immer auch ihr Kommentar gelöscht."

#### Scenario: Comments kept longer than responses
- **WHEN** an organizer opens the page while no operator locks the period of the comments
- **THEN** the checkbox "Never delete comments" has that description

### Requirement: Check in the client
The form SHALL check each changed value before it sends anything. It SHALL refuse a value with a control character, a name of more than 60 characters, an address of a page that is no absolute HTTP or HTTPS URL or has more than 2000 characters, an incomplete mail address or one with characters outside ASCII before the at sign, and a period that is no whole number from 0 to 4294967295. It SHALL show an error at each refused field and put the focus on the first one.

#### Scenario: Two invalid fields
- **WHEN** an organizer enters `example.org/imprint` as the imprint address and `1.5` as the days of the comments and presses "Save", in German "Speichern"
- **THEN** no request goes out, both fields show an error and the focus is on the first of them

#### Scenario: Refusal of the server
- **WHEN** the client lets a contact mail address pass and the server refuses it
- **THEN** the error stands at the field of the contact mail address, the field has the focus and the other entered values stay

### Requirement: Emptied field
A save with an emptied field SHALL remove the value of its setting from the database, so that the default applies again or the setting is not set.

#### Scenario: Emptied name
- **WHEN** the database holds a name and an organizer empties the field and saves
- **THEN** the database holds no name and the header shows "Adunata"

### Requirement: Outcome of a save
After a save the form SHALL stay open, show the values that the server reports and say "Saved.", in German "Gespeichert.". The header, the browser tab and the footer SHALL show the new values without a reload of the page.

#### Scenario: New name in the header
- **WHEN** an organizer saves the name `Vocal Ensemble Lindenhall`
- **THEN** the page says "Saved." and the header shows "Vocal Ensemble Lindenhall"

### Requirement: Text of the question about a shorter period
The question about a shorter retention period SHALL have the title "Delete data earlier?", in German "Daten früher löschen?", and a description that names the data. When only the period of the comments gets shorter, it SHALL read "Adunata then deletes comments on past gatherings earlier. Deleted data does not come back.", in German "Adunata löscht Kommentare zu vergangenen Treffen dann früher. Gelöschte Daten kommen nicht zurück." Its confirming button SHALL read "Save", in German "Speichern".

#### Scenario: Open question
- **WHEN** an organizer with an English interface shortens the period of the comments and presses "Save"
- **THEN** a dialog with the role `alertdialog` shows this title, this description and the buttons "Back" and "Save"

### Requirement: Question about the responses
When the period of the responses gets shorter, alone or with the one of the comments, the description SHALL read "Adunata then deletes invitations, responses and comments of past gatherings earlier, and also line-ups, links and mails of past projects. Deleted data does not come back.", in German "Adunata löscht Einladungen, Rückmeldungen und Kommentare vergangener Treffen dann früher, ebenso Listen der Mitwirkenden, Links und Mails vergangener Projekte. Gelöschte Daten kommen nicht zurück."

#### Scenario: Data of projects
- **WHEN** an organizer shortens both periods and presses "Save"
- **THEN** the question names the line-ups, links and mails of past projects

### Requirement: Question before a shorter retention period
A press on "Save" that shortens a retention period the page shows SHALL send nothing and SHALL open that question. Only its confirming button SHALL save. In everything else the question SHALL follow the requirements of the capability user-interface for a question before a destructive action.

#### Scenario: Fewer days
- **WHEN** 90 days apply for the comments and an organizer enters 30 and presses "Save"
- **THEN** no request goes out, the question is open with the focus on "Back", in German "Zurück", and a press on the confirming "Save" stores 30

#### Scenario: Back
- **WHEN** the question is open and the organizer presses "Back"
- **THEN** nothing is stored, the form keeps the entered values and "Save" of the form has the focus

#### Scenario: From never to the default
- **WHEN** `never` applies for the responses and an organizer clears the checkbox, leaves the days empty and presses "Save"
- **THEN** the question opens, because the default of 365 days is shorter

#### Scenario: Longer period
- **WHEN** 30 days apply for the comments and an organizer enters 90 or ticks "Never delete comments" and presses "Save"
- **THEN** the form saves without a question

#### Scenario: Invalid value next to a shorter period
- **WHEN** an organizer shortens a period, enters an invalid imprint address and presses "Save"
- **THEN** the form shows the error at the imprint address and opens no question

#### Scenario: Refusal after the confirmation
- **WHEN** the organizer confirms the question and the server refuses a value with status 422
- **THEN** the question closes, the error stands at its field and that field has the focus

### Requirement: Question after a change in the meantime
When the server answers that a period is not confirmed, the page SHALL read the periods again and SHALL ask with the sentence "The period has changed in the meantime.", in German "Die Frist hat sich inzwischen geändert.", also when the question is already open. A period that the organizer did not change SHALL then show the value just read.

#### Scenario: Longer than the page shows
- **WHEN** the page shows 30 days for the comments, another organizer has saved 365 since and the organizer enters 90 and presses "Save"
- **THEN** nothing is stored and the question opens with "The period has changed in the meantime."

#### Scenario: Other period changed as well
- **WHEN** the organizer changed only the period of the comments, another organizer has changed both periods since and the organizer confirms that question
- **THEN** the page sends only the period of the comments, and the period of the responses keeps the value of the other organizer

### Requirement: Command that reads a setting
`adunata config <table>.<key>` SHALL print the value that applies, and nothing else, as one line to standard output and exit with 0. It SHALL accept every setting of the configuration reference. For a setting that no source sets and that has no default, it SHALL print nothing and exit with 0.

#### Scenario: Value that applies
- **WHEN** the environment sets no `ADNT_SMTP_PORT` and an operator runs `adunata config smtp.port`
- **THEN** standard output holds the line `587` and nothing else

#### Scenario: Name not set
- **WHEN** no source sets a name and an operator runs `adunata config ensemble.name`
- **THEN** the command prints nothing and exits with 0

### Requirement: Command that writes a setting
`adunata config <table>.<key> <value>` SHALL store the value in the database. `adunata config --unset <table>.<key>` SHALL remove it from there and SHALL succeed when the database holds none. Both SHALL print nothing and exit with 0. For a changeable setting the command SHALL refuse an empty value and point to `--unset`.

#### Scenario: Write and remove
- **WHEN** an operator runs `adunata config retention.comment-days never` and later `adunata config --unset retention.comment-days`
- **THEN** `adunata config retention.comment-days` prints `never` after the first and `30` after the second

### Requirement: Command that lists the settings
`adunata config --list` SHALL print one line for every setting of the configuration reference with its key, its value and its source, separated by tabs. The source SHALL be `environment`, `configuration file`, `database` or `default`. In a development build it SHALL name `.env.local` or `.env` for a value from that file. A setting that no source sets SHALL have the source `default`, with an empty value if it has no default.

#### Scenario: Values from three sources
- **WHEN** the environment sets `smtp.host` to `mail.example.org`, the database holds `90` for `retention.comment-days` and no source sets `smtp.port`
- **THEN** the list holds the lines `smtp.host`, `mail.example.org`, `environment` and `retention.comment-days`, `90`, `database` and `smtp.port`, `587`, `default`, each with tabs between the three parts

### Requirement: One line for each printed setting
The command SHALL print a control character in a value, such as a line break, as a space, both in the list and when it reads a single setting. It SHALL leave out line breaks at the end of a value. So each setting takes at most one line.

#### Scenario: Value of several lines
- **WHEN** the environment sets `http.trusted-proxies` to two networks with a comma and a line break between them
- **THEN** the list holds both networks in the one line of `http.trusted-proxies`
- **AND** `adunata config http.trusted-proxies` prints both networks as one line

### Requirement: No secret from the command
The command SHALL never print a secret. For `database.password` and `smtp.password` it SHALL print `set` or `not set`, also when the password comes from a file, with the source that decides about the password. In `database.url` it SHALL replace a password with `***`. A refusal SHALL never repeat the value that the operator passed.

#### Scenario: Password from a file
- **WHEN** the environment names a file with the password of the mail server and an operator runs `adunata config smtp.password`
- **THEN** standard output holds `set` and the password appears nowhere

#### Scenario: Password in the URL of the database
- **WHEN** `ADNT_DATABASE_URL` is `postgres://adunata:s3cret@db.example.org/adunata`, and once more `postgres://adunata@db.example.org/adunata?password=s3cret`
- **THEN** `adunata config --list` and `adunata config database.url` hold `***` and not `s3cret`

#### Scenario: Password as an argument
- **WHEN** an operator runs `adunata config smtp.password s3cret`
- **THEN** the command refuses and neither its output nor the log holds `s3cret`

### Requirement: Refusal of the command
The command SHALL refuse to write or remove a locked setting or a setting of the start. It SHALL then change nothing, name the setting and the source that sets it in a message on standard error and exit with 1. For a setting of the start the message SHALL also say that only the environment or the configuration file can set it.

#### Scenario: Locked setting
- **WHEN** the configuration file sets `name` in the table `ensemble` and an operator runs `adunata config ensemble.name "Other"` or `adunata config --unset ensemble.name`
- **THEN** the command names `ensemble.name` and the configuration file, exits with 1 and the database is unchanged

#### Scenario: Setting of the start
- **WHEN** no source sets `smtp.port` and an operator runs `adunata config smtp.port 25`
- **THEN** the command names `smtp.port` and the default as its source and exits with 1

### Requirement: Wrong arguments of the command
The command SHALL exit with status 2 for an unknown key, for a value that a changeable setting refuses and for a combination of arguments that it does not offer. The message SHALL name the key and, for a refused value, the expected format.

#### Scenario: Unknown key
- **WHEN** an operator runs `adunata config ensemble.title`
- **THEN** the command exits with 2 and names `ensemble.title`

#### Scenario: Option the command does not offer
- **WHEN** an operator runs `adunata config ensemble.name --json`
- **THEN** the command exits with 2 and changes nothing

#### Scenario: Refused value
- **WHEN** an operator runs `adunata config retention.comment-days soon` while no source locks the setting
- **THEN** the command exits with 2, says that a whole number of days or `never` is expected and changes nothing

### Requirement: Configuration and database of the command
Every form of the command SHALL read the same environment and configuration file as `serve`. It SHALL exit with 78 when that configuration is invalid, with 65 when the schema does not match its release and with 75 when the connection to the database fails for a temporary reason, as `grant-organizer` does. It SHALL exit with 65 when it would print a value from the database that fails its check. It SHALL exit with 1 when it cannot write its output, unless the reader has closed it.

#### Scenario: Database behind or ahead of the release
- **WHEN** an operator runs any form of the command with valid arguments against a database that is behind or ahead of the release
- **THEN** it exits with status 65 and the message of `grant-organizer` and changes nothing

#### Scenario: Required setting missing
- **WHEN** an operator runs `adunata config --list` without `ADNT_SMTP_HOST` in any source
- **THEN** it exits with status 78 and names the setting
