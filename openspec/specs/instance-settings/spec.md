# instance-settings Specification

## Purpose
Lets organizers and operators see the settings of an instance and change the optional ones while Adunata runs, without weakening what the operator fixed in the environment or the configuration file.

## Requirements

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
When a running server cannot read the settings from the database, it SHALL answer requests with the last values it read. When it finds an invalid value that applies, only that setting SHALL keep its last value. In both cases the deletion after a retention period SHALL skip that run and SHALL never fall back to a default period, while ended sessions and sign-in links SHALL still be deleted. The log SHALL name the failure and no value.

#### Scenario: Deletion while the settings are unreadable
- **WHEN** the database holds `never` for `retention.comment-days` and reading the settings fails at the start of an hourly run
- **THEN** the run deletes no comment and no response, and a later run that reads them keeps the comments

#### Scenario: Change next to an invalid value
- **WHEN** someone writes `soon` for `retention.comment-days` into the database of a running server by hand and an organizer then saves a new name
- **THEN** the next `GET /api/legal-links` holds the new name and the next hourly run deletes no comment

#### Scenario: Invalid value behind a lock
- **WHEN** the environment sets `retention.comment-days` to 30 and someone writes `soon` for it into the database of a running server by hand
- **THEN** the next hourly run deletes the comments whose 30 days have passed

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
The API SHALL return the changeable settings and `http.public-url`, `localization.time-zone`, `mail.sender`, `mail.retry-hours`, `smtp.host`, `smtp.port`, `smtp.encryption` and `smtp.username`. For the password of the mail server it SHALL return only whether one is set. It SHALL return nothing of the tables `database` and `bootstrap`, of `http.listen-address`, of `http.trusted-proxies` and of mail confinement.

#### Scenario: Password of the mail server
- **WHEN** the operator set `ADNT_SMTP_PASSWORD_FILE` to a file with a password and an organizer reads the settings
- **THEN** the answer says that a password is set and holds neither the password nor the path of the file

#### Scenario: Settings the page leaves out
- **WHEN** an organizer reads the settings of an instance with mail confinement
- **THEN** the answer names neither the database, the first organizer, the listen address, the trusted proxies nor the redirect address

#### Scenario: Hours a mail waits
- **WHEN** the operator set `ADNT_MAIL_RETRY_HOURS` to `48` and an organizer reads the settings
- **THEN** the answer holds `mail.retry-hours` with the value `48` and no `mail.max-attempts`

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
The page at `/settings` SHALL use the whole frame and have the main heading "Settings", in German "Einstellungen". It SHALL show every setting that the API returns with its value and SHALL hold no field. The entry "Settings" of the header SHALL open it.

#### Scenario: Open the settings
- **WHEN** an organizer chooses "Settings" in the header
- **THEN** the page at `/settings` opens with the name of the ensemble as text and without a field

### Requirement: Groups of the settings page
The page SHALL show three groups in this order, each with a heading of the second level: "Lists of the ensemble", in German "Listen des Ensembles", "Details and rules", in German "Angaben und Regeln", and "Server". The first SHALL hold one card with a row for each list. The other two SHALL hold the panels of the settings.

#### Scenario: Order of the groups
- **WHEN** an organizer opens the page
- **THEN** the headings of the second level read "Lists of the ensemble", "Details and rules" and "Server" in this order

### Requirement: One panel for each table
Each table of the configuration file SHALL have one panel with a heading of the third level. The panel SHALL stand under "Details and rules" when organizers can change one of its settings while nothing locks it, otherwise under "Server". A setting without a table SHALL stand in the panel "General", in German "Allgemein", the first one under "Details and rules", with its form at `/settings/general`. The panel SHALL be missing while no such setting exists.

#### Scenario: Table with a setting of the start
- **WHEN** an organizer opens the page
- **THEN** the time zone stands below the default language in the panel "Language and time", in German "Sprache und Zeit", and not under "Server"

### Requirement: Order of the panels
"Details and rules" SHALL hold the panels "Ensemble", "Contact", in German "Kontakt", "Legal", in German "Rechtliches", "Language and time", in German "Sprache und Zeit", and "Retention periods", in German "Löschfristen". "Server" SHALL hold "Web address", in German "Webadresse", "Mails" and "Mail server", in German "Mailserver".

#### Scenario: Panels of the page
- **WHEN** an organizer with an English interface opens the page
- **THEN** the headings of the third level read "Ensemble", "Contact", "Legal", "Language and time", "Retention periods", "Web address", "Mails" and "Mail server" in this order

### Requirement: Layout of a panel
A panel SHALL show label and value of its settings as a description list, the label in the soft text colour. While the page is wide enough for the columns of a list, title, label, value and button SHALL stand side by side, at the same place in every panel. Below that width title and button SHALL share the first line and each value SHALL stand below its label. A long value SHALL wrap and never be cut.

#### Scenario: Long address
- **WHEN** the privacy address has 200 characters without a space and an organizer opens the page at 320 px
- **THEN** the panel shows the whole address and the page scrolls only vertically

### Requirement: Value of a setting on the overview
The page SHALL show the value that applies. When it is the default, "Default", in German "Standard", SHALL follow in the soft text colour, separated by a comma that only a screen reader reads. A setting without value and default SHALL read "Not set", in German "Nicht gesetzt". The name of a language SHALL carry its language in `lang`. The encryption SHALL read "STARTTLS", "TLS" or "None", in German "Keine".

#### Scenario: Default applies
- **WHEN** no source sets `localization.default-language` and an organizer opens the page
- **THEN** the default language reads "English, Default" to a screen reader

#### Scenario: Name not set
- **WHEN** no source sets `ensemble.name` and an organizer opens the page
- **THEN** the name of the ensemble reads "Not set"

### Requirement: Retention period in words
The page SHALL label the periods "Delete comments", in German "Kommentare löschen", and "Delete responses", in German "Rückmeldungen löschen". It SHALL show a period as "after 30 days", "after 1 day" or "never", in German "nach 30 Tagen", "nach 1 Tag" or "nie".

#### Scenario: One day and never
- **WHEN** the database holds `1` for the comments and `never` for the responses and an organizer opens the page
- **THEN** the page shows "after 1 day" and "never"

### Requirement: Edit button of a panel
A panel under "Details and rules" SHALL have a button "Edit", in German "Bearbeiten", that opens the form of its table. Its accessible name SHALL name the panel, such as "Edit Contact", in German "Kontakt bearbeiten". In the document it SHALL follow the title directly. It SHALL be missing when every setting of the table is locked. A panel under "Server" SHALL have none.

#### Scenario: One of two settings locked
- **WHEN** the operator set the privacy address but not the imprint address and an organizer opens the page
- **THEN** the panel "Legal" has the button "Edit"

#### Scenario: Every setting locked
- **WHEN** the operator set `contact.mail` and an organizer opens the page
- **THEN** the panel "Contact" has no button

### Requirement: Failed load of the settings page
Sections and settings SHALL fail to load separately. When both fail, the alert for a failed load with "Try again", in German "Erneut versuchen", SHALL stand below the main heading without any group. When only the sections fail, it SHALL stand in place of the card of the lists. When only the settings fail, it SHALL stand below the heading "Details and rules", and the group "Server" SHALL be missing.

#### Scenario: Only the settings fail
- **WHEN** the request for the settings fails and the one for the sections succeeds
- **THEN** the page shows the row "Sections", the heading "Details and rules" with the alert and no heading "Server"

### Requirement: Focus after a repeated load of the settings
On the page "Settings" and on the form of a table, the focus after "Try again", in German "Erneut versuchen", SHALL follow the requirements on the focus after a retry of a part in the capability `user-interface`. After a retry that loads everything it asked for, the heading that takes the focus SHALL be "Lists of the ensemble" when only the sections had failed, "Details and rules" when only the settings of the page had failed and the main heading otherwise.

#### Scenario: Settings load on the second try
- **WHEN** only the settings failed to load and an organizer presses "Try again" and they load
- **THEN** the heading "Details and rules" has the focus

### Requirement: Focus after a repeated load of the settings that fails
After a "Try again", in German "Erneut versuchen", that fails on the page "Settings" or on the form of a table, the "Try again" of the alert that then stands for what the retry did not load SHALL take the focus. The requirements on the focus after a retry of a part in the capability `user-interface` SHALL hold here too, except where "Focus when the sections fail beside a retry of the settings" says otherwise.

#### Scenario: Only one of two loads on the second try
- **WHEN** sections and settings failed to load, an organizer presses "Try again" and only the sections load
- **THEN** the "Try again" below the heading "Details and rules" has the focus

#### Scenario: Sections fail during the retry of the settings
- **WHEN** only the settings failed to load, an organizer presses "Try again" below the heading "Details and rules", a repeated load of the sections in the background fails while the settings load and then the settings fail again
- **THEN** the alert stands below the main heading, the heading "Details and rules" is gone and the "Try again" of the alert has the focus

#### Scenario: Focus moved during the retry of the settings
- **WHEN** only the settings failed to load, an organizer presses "Try again" below the heading "Details and rules", moves the focus to a link of the navigation while the settings load, and settings and sections both fail
- **THEN** the alert stands below the main heading and the link still has the focus

### Requirement: Form of a table
Each table with a changeable setting SHALL have a form in the narrow column at `/settings/ensemble`, `/settings/contact`, `/settings/legal`, `/settings/localization` or `/settings/retention`. Its main heading SHALL name the panel, such as "Edit Contact", in German "Kontakt bearbeiten". It SHALL hold a field for each changeable setting of the table and the time zone as text. A press on "Save", in German "Speichern", SHALL save only this table.

#### Scenario: Form of the retention periods
- **WHEN** an organizer presses "Edit" in the panel "Retention periods"
- **THEN** the form at `/settings/retention` opens with the heading "Edit Retention periods", in German "Löschfristen bearbeiten", and the fields of both periods

#### Scenario: Form does not load
- **WHEN** the request for the settings of a form fails
- **THEN** the page shows its heading and the alert for a failed load with "Try again" and no field

### Requirement: Buttons of a form of a table
The form SHALL end with "Save" and "Cancel", in German "Speichern" and "Abbrechen". "Cancel" SHALL open the page "Settings" and discard the entered values without a question. While "Saved." stands, the same button SHALL read "All settings", in German "Alle Einstellungen". Both buttons SHALL be missing when every setting of the table is locked. When a save finds that the operator has locked every setting meanwhile, "Save" SHALL be missing, while "Saved." and "All settings" stand.

#### Scenario: Cancel
- **WHEN** an organizer enters another name, presses "Cancel" and opens the form again
- **THEN** the field holds the stored name

#### Scenario: Table that is locked as a whole
- **WHEN** the operator set `contact.mail` and an organizer opens `/settings/contact`
- **THEN** the form shows the locked address and neither "Save" nor "Cancel"

### Requirement: Fields and defaults
A field SHALL hold the value of its setting and SHALL be empty while the default applies. A setting with a default SHALL name that default at its field, also when a value is set, unless the setting is locked. The language SHALL be a select, whose first option "Default", in German "Standard", stands for the default.

#### Scenario: Default at the field
- **WHEN** no source sets `retention.comment-days` and an organizer opens the form of the retention periods
- **THEN** the field "Days until comments are deleted", in German "Tage bis zum Löschen der Kommentare", is empty and its description holds "Without a value: 30 days.", in German "Ohne Angabe: 30 Tage."

#### Scenario: Value from the database
- **WHEN** the database holds a name and an organizer opens the form of the ensemble
- **THEN** the field "Name of the ensemble", in German "Name des Ensembles", holds that name and can be changed

### Requirement: Locked field
A locked setting SHALL show its whole value in a disabled look in its form, also when the value is long. A field for text or a number SHALL be read-only and take the focus, a select and a checkbox SHALL be disabled. A field for days next to a ticked checkbox SHALL be disabled. The sentence "The operator set this value.", in German "Diesen Wert hat der Betreiber gesetzt.", SHALL be the accessible description of the field and SHALL not stand below it.

#### Scenario: Locked name
- **WHEN** `ADNT_ENSEMBLE_NAME` is set and an organizer opens the form of the ensemble
- **THEN** the field for the name holds the value, is read-only and has the accessible description "The operator set this value."

#### Scenario: Never set by the operator
- **WHEN** the operator set `never` for the comments and an organizer opens the form of the retention periods
- **THEN** the field for the days is empty and disabled, and the checkbox "Never delete comments" is ticked and disabled

### Requirement: Lock and its explanation
A lock SHALL stand behind the label of each locked setting and of the time zone, on the page "Settings" and in a form. It SHALL be a button that explains itself as the capability user-interface describes. Its accessible name SHALL be the label and the sentence, such as "Time zone. The operator set this value.", in German "Zeitzone. Diesen Wert hat der Betreiber gesetzt."

#### Scenario: Locked setting on the overview
- **WHEN** the operator set the privacy address and an organizer moves the keyboard focus to the lock behind its label
- **THEN** the sentence "The operator set this value." appears and covers neither the address nor the button "Edit"

### Requirement: Lock of the group of the server
Under "Server" only the heading of the group SHALL have a lock, with the explanation "The operator sets these values.", in German "Diese Werte setzt der Betreiber."

#### Scenario: Locks under the server
- **WHEN** an organizer opens the page
- **THEN** the group "Server" holds one lock with the accessible name "Server. The operator sets these values."

### Requirement: Settings of the start on the page
The panel "Web address" SHALL show the public address. The panel "Mails" SHALL show the sender and, under "Hours until a mail fails", in German "Stunden, bis eine Mail scheitert", the hours a mail waits for the mail server. The panel "Mail server" SHALL show host, port, encryption, user name and password. Each SHALL be text and never a field.

#### Scenario: Mail server on the page
- **WHEN** the operator set the mail server `mail.example.org` with a user name and an organizer opens the page
- **THEN** the panel "Mail server" shows host, port, encryption and user name as text

#### Scenario: Hours on the page
- **WHEN** the operator set no `ADNT_MAIL_RETRY_HOURS` and an organizer opens the page
- **THEN** the panel "Mails" shows "Hours until a mail fails", in German "Stunden, bis eine Mail scheitert", with the value 24 as text

### Requirement: Password of the mail server on the page
A password that is set SHALL show as eight dots, whatever its length, and a screen reader SHALL read "A password is set.", in German "Ein Passwort ist gesetzt.", in their place. Without a password the row SHALL read "Not set", in German "Nicht gesetzt".

#### Scenario: Password set
- **WHEN** the operator set a password of the mail server and an organizer opens the page
- **THEN** a screen reader reads "A password is set." and the password is nowhere in the page

### Requirement: Retention periods in their form
Each retention period SHALL have a field for a whole number of days and a checkbox for `never`, labelled "Never delete comments", in German "Kommentare nie löschen", and "Never delete responses", in German "Rückmeldungen nie löschen". While the checkbox is ticked, the field for the days SHALL be disabled and the setting SHALL be `never`.

#### Scenario: Keep comments
- **WHEN** an organizer ticks "Never delete comments" and saves
- **THEN** the database holds `never` for `retention.comment-days`

#### Scenario: Tick next to an error
- **WHEN** the field for the days of the comments shows an error and an organizer ticks "Never delete comments"
- **THEN** the error disappears

### Requirement: Hint at the contact mail address
The field of the contact mail address SHALL have, also while the setting is locked, the accessible description "Answers to mails go to this address. Use a mailbox that only organizers read. The address itself is public.", in German "Antworten auf Mails gehen an diese Adresse. Nimm ein Postfach, das nur Organisatoren lesen. Die Adresse selbst ist öffentlich."

#### Scenario: Hint at a locked address
- **WHEN** the operator set `contact.mail` and an organizer opens its form
- **THEN** the description of the field holds the hint and the sentence "The operator set this value."

### Requirement: Hint at the default language
The select of the default language SHALL have the accessible description "It applies to organizers that the operator newly creates. All other members keep their language.", in German "Sie gilt für Organisatoren, die der Betreiber neu anlegt. Alle anderen Mitglieder behalten ihre Sprache."

#### Scenario: Hint at the select
- **WHEN** an organizer opens the form of the language and time
- **THEN** the description of the select holds the hint and "Without a value: English."

### Requirement: Start of a retention period
Above both periods the form SHALL say "The period starts after the last day of a gathering.", in German "Die Frist beginnt nach dem letzten Tag eines Treffens." The sentence SHALL be part of the accessible description of both fields for the days.

#### Scenario: Description of both fields
- **WHEN** an organizer opens the form of the retention periods
- **THEN** the descriptions of both fields for the days hold the sentence

### Requirement: Comments and their responses
The checkbox "Never delete comments" SHALL have the description "Deleting a response always deletes its comment too.", in German "Mit einer Rückmeldung wird immer auch ihr Kommentar gelöscht."

#### Scenario: Comments kept longer than responses
- **WHEN** an organizer opens the form of the retention periods while no operator locks the period of the comments
- **THEN** the checkbox "Never delete comments" has that description

### Requirement: Check in the client
The form SHALL check each changed value before it sends anything. It SHALL refuse a value with a control character, a name of more than 60 characters, an address of a page that is no absolute HTTP or HTTPS URL or has more than 2000 characters, an incomplete mail address or one with characters outside ASCII before the at sign, and a period that is no whole number from 0 to 4294967295. It SHALL show an error at each refused field and put the focus on the first one.

#### Scenario: Two invalid fields
- **WHEN** an organizer enters `example.org/privacy` as the privacy address and `example.org/imprint` as the imprint address and presses "Save", in German "Speichern"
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
After a save the form SHALL stay open, show the values that the server reports and say "Saved.", in German "Gespeichert.". "Saved." SHALL disappear with the next change of a field. A save without a change SHALL say it too. The header, the browser tab and the footer SHALL show the new values without a reload of the page.

#### Scenario: New name in the header
- **WHEN** an organizer saves the name `Vocal Ensemble Lindenhall`
- **THEN** the form says "Saved." and the header shows "Vocal Ensemble Lindenhall"

#### Scenario: Next change after a save
- **WHEN** "Saved." stands and an organizer changes a field
- **THEN** "Saved." disappears and the button "All settings" reads "Cancel" again

### Requirement: Focus after a save
After a save, also a failed one, the focus SHALL be on "Save". When an open field has an error, the first such field SHALL have the focus. When a save is refused because the operator locked a setting meanwhile and no open field has an error, the lock of the first such setting SHALL have the focus, with the error as its accessible description. When a save succeeds and finds that the operator locked every setting of the table meanwhile, "Save" is gone and the first lock SHALL have the focus.

#### Scenario: Setting locked in the meantime
- **WHEN** an organizer has the form of the contact open, the operator sets `contact.mail` and the organizer saves another address
- **THEN** the field is read-only with the value of the operator, "Save" is gone and the lock has the focus and the description "The operator has set this value. It cannot be changed here.", in German "Der Betreiber hat diesen Wert gesetzt. Er lässt sich hier nicht ändern."

#### Scenario: Save without a change finds the table locked
- **WHEN** an organizer has the form of the contact open, the operator sets `contact.mail` and the organizer presses "Save" without a change
- **THEN** the form says "Saved." and shows the value of the operator, "Save" is gone and the lock has the focus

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
A press on "Save" that shortens a retention period the form shows SHALL send nothing and SHALL open that question. Only its confirming button SHALL save. In everything else the question SHALL follow the requirements of the capability user-interface for a question before a destructive action.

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
- **WHEN** an organizer shortens the period of the comments, enters `1.5` as the days of the responses and presses "Save"
- **THEN** the form shows the error at the days of the responses and opens no question

#### Scenario: Refusal after the confirmation
- **WHEN** the organizer confirms the question and the server refuses a value with status 422
- **THEN** the question closes, the error stands at its field and that field has the focus

### Requirement: Question after a change in the meantime
When the server answers that a period is not confirmed, the form SHALL read the periods again and, unless the operator has locked one that the organizer changed, SHALL ask with the sentence "The period has changed in the meantime.", in German "Die Frist hat sich inzwischen geändert.", also when the question is already open. A period that the organizer did not change SHALL then show the value just read.

#### Scenario: Longer than the page shows
- **WHEN** the form shows 30 days for the comments, another organizer has saved 365 since and the organizer enters 90 and presses "Save"
- **THEN** nothing is stored and the question opens with "The period has changed in the meantime."

#### Scenario: Other period changed as well
- **WHEN** the organizer changed only the period of the comments, another organizer has changed both periods since and the organizer confirms that question
- **THEN** the form sends only the period of the comments, and the period of the responses keeps the value of the other organizer

### Requirement: Period locked before its confirmation
When the server answers that a period is not confirmed and the operator has locked a period that the organizer changed, the form SHALL NOT ask. It SHALL show the value of the operator with the error at its lock, close an open question and keep the entered value of a period that is still open.

#### Scenario: Period locked in the meantime
- **WHEN** the form shows 30 days for the comments, the operator has locked both periods at 365 since, the organizer enters 90 and presses "Save" and the server answers that the period is not confirmed
- **THEN** no question opens, both fields are read-only with 365, "Save" is gone and the lock of the comments has the focus and the description "The operator has set this value. It cannot be changed here."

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
The command SHALL exit with status 2 for an unknown key, for a value that a changeable setting refuses and for a combination of arguments that it does not offer. It SHALL take an argument that starts with a dash and is no number as a value only after `--`. The message SHALL name the key and, for a refused value, the expected format.

#### Scenario: Unknown key
- **WHEN** an operator runs `adunata config ensemble.title`
- **THEN** the command exits with 2 and names `ensemble.title`

#### Scenario: Option the command does not offer
- **WHEN** an operator runs `adunata config ensemble.name --json`
- **THEN** the command exits with 2 and changes nothing

#### Scenario: Name that starts with a dash
- **WHEN** an operator runs `adunata config ensemble.name -- "-Choir"` while no source locks the setting
- **THEN** the command exits with 0 and the database holds `-Choir`

#### Scenario: Refused value
- **WHEN** an operator runs `adunata config retention.comment-days soon` while no source locks the setting
- **THEN** the command exits with 2, says that a whole number of days or `never` is expected and changes nothing

### Requirement: Configuration and database of the command
Every form of the command SHALL read the same environment and configuration file as `serve`. It SHALL exit with 78 when that configuration is invalid, with 65 when the schema check of other commands in the capability `service-operation` fails and with 75 when the connection to the database fails for a temporary reason, as `grant-organizer` does.

#### Scenario: Database behind the release or without support for it
- **WHEN** an operator runs any form of the command with valid arguments against a database that lacks migrations of the release or whose oldest schema version is above the newest migration of the release
- **THEN** it exits with status 65 and the message of `grant-organizer` and changes nothing

#### Scenario: Newer schema that supports the release
- **WHEN** an operator runs any form of the command with valid arguments against a database that a newer release migrated and that still supports this release
- **THEN** it works as on the schema of its own release

#### Scenario: Required setting missing
- **WHEN** an operator runs `adunata config --list` without `ADNT_SMTP_HOST` in any source
- **THEN** it exits with status 78 and names the setting

### Requirement: Output that the command cannot print
The command SHALL exit with 65 when it would print a value from the database that fails its check. It SHALL exit with 1 when it cannot write its output, unless the reader has closed it.

#### Scenario: Stored value fails its check
- **WHEN** the database holds a value for a setting that fails its check, no source locks the setting and an operator runs the command to print it
- **THEN** it exits with status 65

#### Scenario: Output cannot be written
- **WHEN** an operator runs `adunata config --list` and writing to standard output fails while the reader still has it open
- **THEN** it exits with status 1

#### Scenario: Reader has closed the output
- **WHEN** an operator pipes `adunata config --list` into a program that stops reading early
- **THEN** the command does not fail because of that

### Requirement: Focus when the sections fail beside a retry of the settings
When a retry below the heading "Details and rules" fails, the sections fail to load during it or after it and the alert for the whole page replaces the one below that heading, its "Try again", in German "Erneut versuchen", SHALL take the focus. This SHALL hold only while the person has stayed on the page since the retry and the focus is on the replaced "Try again" or on the body of the page.

#### Scenario: Sections fail after the retry
- **WHEN** only the settings failed to load, an organizer presses "Try again", the settings fail again, that "Try again" has the focus and then a repeated load of the sections in the background fails
- **THEN** the alert stands below the main heading, the heading "Details and rules" is gone and the "Try again" of the alert has the focus

#### Scenario: Focus moved after the retry
- **WHEN** only the settings failed to load, an organizer presses "Try again", the settings fail again, the organizer moves the focus to a link of the navigation and then a repeated load of the sections in the background fails
- **THEN** the alert stands below the main heading and the link still has the focus

### Requirement: Invisible characters in the contact mail address
Adunata SHALL refuse a contact mail address for the database that holds an invisible character, as the capability member-roster defines it, from the page's route and from the command.

#### Scenario: Route
- **WHEN** a client of the API sends `orga@exam`, U+200B and `ple.org` for `contact.mail`
- **THEN** the server answers with status 422 and the code `invalid` for `contact.mail` and stores nothing

#### Scenario: Command
- **WHEN** an operator runs `adunata config contact.mail` with `orga@example.org` followed by U+FEFF as the value
- **THEN** the command exits with 2 and the database is unchanged

### Requirement: Contact mail address checked for invisible characters in the client
The form of the contact mail address SHALL refuse an address with an invisible character before it sends anything, once it has dropped white space and U+FEFF at both ends. It SHALL show the message for an invalid contact mail address at the field and put the focus there. A browser may drop an invisible character from the domain before the page reads the field. The form then SHALL check and send the address without it.

#### Scenario: Invisible character in the domain
- **WHEN** an organizer enters `orga@exam`, U+202E and `ple.org` and presses "Save", in German "Speichern"
- **THEN** no request to save goes out, and the field has the focus and shows "Enter an address such as orga@example.org, without umlauts or accents before the at sign."

#### Scenario: Invisible character before the at sign
- **WHEN** an organizer enters `orga`, U+200B and `@example.org` and presses "Save"
- **THEN** no request to save goes out and the field shows the same message

### Requirement: Stored contact mail address with an invisible character
An update SHALL remove invisible characters from a contact mail address that an earlier release stored in the database. An address with white space or a control character before the at sign or with one of the joiners U+200C and U+200D or the blank symbols U+2800 and U+1D159 SHALL instead be removed as a whole, because the character is part of the name of the mailbox or of its domain. The update SHALL need no right in the database beyond those that the installation guide names.

#### Scenario: Zero width space in the domain
- **WHEN** the database holds `orga@exam`, U+200B and `ple.org` for `contact.mail` and Adunata starts after the update
- **THEN** Adunata starts and the contact mail address is `orga@example.org`

#### Scenario: Space in a quoted part
- **WHEN** the database holds `"orga team"@example.org` for `contact.mail` and Adunata starts after the update
- **THEN** Adunata starts and the database holds no contact mail address

#### Scenario: Blank symbol in the domain
- **WHEN** the database holds `orga@`, U+2800 and `.org` for `contact.mail` and Adunata starts after the update
- **THEN** Adunata starts and the database holds no contact mail address

#### Scenario: Joiner in the domain
- **WHEN** the database holds `orga@نامه`, U+200C and `ای.example` for `contact.mail` and Adunata starts after the update
- **THEN** Adunata starts and the database holds no contact mail address

#### Scenario: Address without an invisible character
- **WHEN** the database holds `orga@bücher.example` for `contact.mail` and Adunata starts after the update
- **THEN** the contact mail address is unchanged

### Requirement: No older release after the repair of the contact mail address
After the update a release that accepts a contact mail address with an invisible character SHALL not start on the database, so that it cannot store such an address again.

#### Scenario: Return to an older release
- **WHEN** an operator starts the release before the update on the updated database
- **THEN** it refuses to start with status 65 and changes nothing
