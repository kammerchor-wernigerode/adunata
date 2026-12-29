# localization Specification

## Purpose

Shows every text in the browser client and in every mail in the language of the person who reads it, starting with German and English.

## Requirements

### Requirement: Supported languages
Adunata SHALL offer German and English. English SHALL be the fallback language for any text that a catalog lacks.

#### Scenario: Missing translation
- **WHEN** the German catalog lacks a text that the English catalog has
- **THEN** Adunata shows the English text instead of a key or an empty string

### Requirement: Text from catalogs
Adunata SHALL take every user-visible text in the browser client and in mail from a translation catalog. Texts SHALL support placeholders and plural rules of each language.

#### Scenario: Plural form
- **WHEN** a text states a count, such as the number of attendees
- **THEN** Adunata uses the grammatically correct form for that count in the shown language

### Requirement: Language of the browser client
Adunata SHALL show the browser client in the language that the browser prefers among the supported languages. A person SHALL be able to switch the language. The client SHALL remember that choice on the device. Switching SHALL not change the language stored for the member's mail.

#### Scenario: German browser
- **WHEN** a browser that prefers German opens the client for the first time
- **THEN** the client shows German text

#### Scenario: Unsupported browser language
- **WHEN** a browser that prefers only French opens the client
- **THEN** the client shows English text

#### Scenario: Switch language
- **WHEN** a person switches the client to English and reloads the page
- **THEN** the client still shows English text

### Requirement: Place of the language switch
In the organizer area the switch SHALL be in the account menu, as a radio group that the label "Language", in German "Sprache", names. On every page in the narrow frame it SHALL be a select in the header, with and without a session.

#### Scenario: Switch language without a session
- **WHEN** a person without a session views the sign-in page
- **THEN** the header shows a language select with Deutsch and English and choosing one switches the client at once

#### Scenario: Switch language on a personal link with a session
- **WHEN** a signed-in organizer opens a personal link
- **THEN** the header shows the language select, and choosing a language switches the client at once

#### Scenario: Switch language in the account menu
- **WHEN** a signed-in organizer chooses Deutsch in the account menu and reloads the page
- **THEN** the client shows German text, the menu marks Deutsch as chosen, the page shows no separate language select and the member's stored language of mail is unchanged

#### Scenario: Name of the language group
- **WHEN** a screen reader reads the language choice in the open account menu of a client in English
- **THEN** the radio group has the accessible name "Language"

### Requirement: Switch to a language whose texts still load
While the texts of the chosen language load, the page SHALL stay as it is in the language it had, except that the control for the language SHALL show the chosen one. Choosing the earlier language again SHALL take the choice back.

#### Scenario: Texts of the chosen language still load
- **WHEN** a person chooses a language and its texts have not loaded yet
- **THEN** the page keeps its texts, its state and its focus until they have loaded

#### Scenario: Choice taken back
- **WHEN** a person in the English client chooses Deutsch and chooses English again before the German texts have loaded
- **THEN** the client stays in English, also after a reload

### Requirement: Language of mail
Adunata SHALL write each mail in the language stored for its recipient. Without a stored language it SHALL use the default language of the instance.

#### Scenario: Recipient with a stored language
- **WHEN** Adunata sends a mail to a recipient whose stored language is English
- **THEN** the subject and the body are in English

#### Scenario: Recipient without a stored language
- **WHEN** Adunata sends a mail to a recipient without a stored language
- **THEN** the mail uses the configured default language of the instance

### Requirement: Localized dates
Adunata SHALL format dates and date ranges according to the shown language.

#### Scenario: Date range in German
- **WHEN** the client shows a gathering from 14 to 16 March 2027 in German
- **THEN** it formats the range the way German readers expect, with day before month

### Requirement: Tone of texts
A text that speaks to the reader SHALL do so directly and informally, in German with "du". A sentence SHALL state one thing. A statement about a count SHALL name what it counts, such as "needs a bed" instead of "needs one". A message SHALL say what happens or what the reader can do next. A label of a control or of a status is no message. No text SHALL use a term of the software where a word of the ensemble exists. A text SHALL use no exclamation mark and no emoji.

#### Scenario: Label and statement about a member
- **WHEN** the German interface shows the status "Tentative", in German "Vorläufig zugesagt", or states about a member "needs one bed", in German "braucht ein Bett"
- **THEN** neither text needs "du", because neither speaks to the reader

#### Scenario: Count with its thing
- **WHEN** the German interface states that a member needs 1 bed and offers none
- **THEN** the text reads "needs one bed", in German "braucht ein Bett"

#### Scenario: No exclamation mark
- **WHEN** the catalogs of both languages are checked
- **THEN** no text holds an exclamation mark

### Requirement: Names of actions
A button SHALL say what happens when someone uses it. An action SHALL keep its name through its flow, so the confirmation repeats the verb of the button. A message about a failure SHALL say what happened and what the reader can do, and SHALL not apologize.

#### Scenario: Revoking a link
- **WHEN** an organizer with a German interface presses "Revoke link", in German "Link widerrufen", and the action succeeds
- **THEN** the confirmation holds the German word "widerrufen"

#### Scenario: Saving a response
- **WHEN** a member with a German interface presses "Save response", in German "Antwort speichern", and the save succeeds
- **THEN** the confirmation starts with "Response saved", in German "Antwort gespeichert"

### Requirement: Words for a status
A label that names a status of an invitation SHALL come from one of three series. An answer that a member chooses and the counts in the list of gatherings SHALL read "Yes", "Maybe" and "No", in German "Ja", "Vielleicht" and "Nein". No further series SHALL exist. English keeps the places.

#### Scenario: Answer of a member
- **WHEN** a member with a German interface opens the response form
- **THEN** the three answers read "Yes", "Maybe" and "No", in German "Ja", "Vielleicht" and "Nein"

### Requirement: Words for the status of a member
The status of one member and the heading of a group of members SHALL read "Accepted", "Tentative", "Declined" and "Pending", in German "Zugesagt", "Vorläufig zugesagt", "Abgesagt" and "Offen".

#### Scenario: Status of a member
- **WHEN** the overview shows a member who accepted tentatively
- **THEN** the row reads "Tentative", in German "Vorläufig zugesagt"

### Requirement: Words for the tally and the filters
The tally and the filters of the overview SHALL read "Accepted", "Tentative", "Declined" and "Pending", in German "Zusagen", "Vorläufig", "Absagen" and "Offen".

#### Scenario: Tally of the overview
- **WHEN** an organizer with a German interface opens the overview of a gathering with 5 accepted invitations
- **THEN** the tally reads "5 Accepted", in German "5 Zusagen", and the filter for them reads "Accepted", in German "Zusagen"

### Requirement: Language select of the header at enlarged text
The language select in the header of a page without navigation SHALL show the full name of the chosen language when the text is enlarged. Where the row of the header lacks the space, label and select SHALL move to a line of their own.

#### Scenario: Sign-in in German at 390 px and 200 %
- **WHEN** a person without a session views the sign-in page in German at 390 px with the text enlarged to 200 %
- **THEN** the select shows "Deutsch" without clipping, its content is no wider than the select itself and the page scrolls only vertically

#### Scenario: Sign-in in English at 390 px and 200 %
- **WHEN** a person without a session views the sign-in page in English at 390 px with the text enlarged to 200 %
- **THEN** the select shows "English" without clipping and the page scrolls only vertically

### Requirement: Shown message after a switch of the language
A message, a notice or an error that is on the page SHALL change its language together with the page. It SHALL keep its place, its values and the focus.

#### Scenario: Errors of the response form
- **WHEN** a member with a German interface saves a response without the required answers and switches to English
- **THEN** every error at a field reads in English

#### Scenario: Moved departure
- **WHEN** the response form states in German that the departure moved to a later day and the member switches to English
- **THEN** the note and the day in it read in English

#### Scenario: Refusals of the forms of an organizer
- **WHEN** the form of a gathering, a member, a project, a section or a group of settings shows a refusal at a field or in its alert region and the organizer switches the language
- **THEN** the refusal reads in the chosen language and still names the same conflict, such as the name that is taken

#### Scenario: Deleted project
- **WHEN** the form of a gathering names a project that no longer exists and the organizer switches the language after the list of projects has loaded again
- **THEN** the message reads in the chosen language and still names the project

#### Scenario: Notices after an action
- **WHEN** the page states that a section moved, that a member was taken back, that mails went out or that a link was revoked and the organizer switches the language
- **THEN** the notice reads in the chosen language

### Requirement: Text for every reason of the server
The German and the English catalog SHALL each hold a text for every reason with which the server can refuse a request. No reason SHALL share the text of a failure without a reason.

#### Scenario: Every reason in both languages
- **WHEN** each code that the OpenAPI document lists for a refusal is turned into a text in German and in English
- **THEN** each text comes from the catalog of that language and is not a text for a failure without a reason
