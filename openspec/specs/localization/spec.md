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
Adunata SHALL take every user-visible text in the browser client and in mail from a translation catalog, except for the texts of "Texts outside the catalogs". Texts SHALL support placeholders and plural rules of each language.

#### Scenario: Plural form
- **WHEN** a text states a count, such as the number of attendees
- **THEN** Adunata uses the grammatically correct form for that count in the shown language

### Requirement: Texts outside the catalogs
Texts that show before a catalog has loaded SHALL be an exception to "Text from catalogs". These are the lines of "Words of the start" in the capability `user-interface` and the notice of "Texts that do not load at the start". The client SHALL hold them itself, in German and in English. The title of the entry page, which "Name of the product in texts" allows, SHALL be an exception too, in one form for both languages.

#### Scenario: Text before a catalog
- **WHEN** no catalog has loaded and the client shows a text in the window
- **THEN** the text stands there in German and in English, and each marks its language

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

### Requirement: Names in German texts
A German text SHALL never put the name of a gathering, a project, a section or a place directly behind a preposition or an article, because the name decides the form of both and Adunata does not know its gender. The name SHALL stand alone, start a sentence, follow a colon or follow a fixed word as "Fixed word before a name" says. Names of people are exempt.

#### Scenario: Neuter name of a project
- **WHEN** Adunata asks a German-speaking member to take part in the project "Weihnachtsoratorium"
- **THEN** the request reads "we are asking whether you take part in Weihnachtsoratorium.", in German "wir fragen dich, ob du im Projekt Weihnachtsoratorium mitwirkst."

#### Scenario: Names in the German catalog
- **WHEN** someone reads each text of the German catalog that holds the name of a gathering, a project, a section or a place
- **THEN** in none of them the word directly before the name is a preposition or an article

#### Scenario: Name of a person
- **WHEN** an organizer with a German interface sends the reminder of a project to Clara Grün again
- **THEN** the notice reads "Reminder sent to Clara Grün.", in German "Erinnerung an Clara Grün gesendet."

### Requirement: Fixed word before a name
Where a German sentence needs a preposition or an article before the name of a gathering, a project or a section, a fixed word SHALL stand between them and carry the grammar: "gathering", in German "Treffen", "project", in German "Projekt", or "section", in German "Register". Before several names the fixed word SHALL stand in the plural.

#### Scenario: Name of a gathering
- **WHEN** a German-speaking member opens the card of the gathering "Generalprobe" on the page behind the link to a project
- **THEN** the question reads "Are you coming to Generalprobe?", in German "Kommst du zum Treffen Generalprobe?"

#### Scenario: Name of a section
- **WHEN** an organizer with a German interface opens the form of a section and Ben is in the section "Alt"
- **THEN** the row of Ben ends with "in Alt", in German "im Register Alt"

#### Scenario: One and several projects
- **WHEN** a gathering of one project also lies in "Passion", and another one also lies in "Johannes" and "Passion"
- **THEN** their rows read "also in Passion", in German "auch im Projekt Passion", and "also in Johannes and Passion", in German "auch in den Projekten Johannes und Passion"

### Requirement: Places in German texts
In a German text a place SHALL stand alone or behind a colon, because no fixed word fits every place. Only the word "Probably", in German "Voraussichtlich", MAY stand directly before it, because it fits every place.

#### Scenario: Place behind a colon
- **WHEN** a gathering moves to "Harz" and Adunata sends the mail about the change to a German-speaking member
- **THEN** its preheader names the place as "New place: Harz.", in German "Neuer Ort: Harz."

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Harz" from 12 to 14 March 2027 and a member's language is German
- **THEN** the head of the mail shows the place, and the sentence below the greeting, which names it only in English, reads "Probenwochenende in Harz, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

#### Scenario: Marked place behind a colon
- **WHEN** a gathering moves to "Harz" with marked places and Adunata sends the mail about the change
- **THEN** its preheader reads "New place: probably Harz.", in German "Neuer Ort: voraussichtlich Harz."

### Requirement: Names in German subjects
In the German subject of a mail the name of a gathering or a project SHALL stand alone or behind a colon without a fixed word, so that the subject stays short.

#### Scenario: Reminder of a project
- **WHEN** Adunata sends the reminder of the project "Weihnachtsoratorium" with two open gatherings to a German-speaking member
- **THEN** the subject reads "Your gatherings in Weihnachtsoratorium: 2 open", in German "Erinnerung: Weihnachtsoratorium, 2 Treffen offen"

### Requirement: Switch to a language whose texts do not load
When the texts of a chosen language fail to load, the page SHALL stay in the language it had with its state and every input, and the choice SHALL jump back to that language. "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", SHALL stand next to the choice in a region with `role="alert"`, in the organizer area above the button of the account menu. The next choice SHALL remove it and ask for the texts again.

#### Scenario: Texts fail on the sign-in page
- **WHEN** a person in the English client chooses Deutsch and every request for the German texts fails
- **THEN** the page stays in English with what was entered, the select shows English and the text stands next to it

#### Scenario: Texts fail in the organizer area
- **WHEN** an organizer with a changed form chooses the other language in the account menu and its texts fail to load
- **THEN** the form keeps its input, the menu marks the earlier language and the text stands above the button of the account menu

#### Scenario: Second choice
- **WHEN** the person then chooses Deutsch again and the texts load
- **THEN** the page is German and the text is gone

#### Scenario: Reload after the failure
- **WHEN** the texts of the chosen language failed and the person reloads the page
- **THEN** the client shows the earlier language

### Requirement: Texts that do not load at the start
When the texts fail to load as the client starts, it SHALL show its notice in German and in English with the button "Neu laden" and the button "Reload". Each button SHALL load the document again.

#### Scenario: Start without texts
- **WHEN** someone opens the client and every request for the texts fails
- **THEN** the page shows the notice in both languages, "Neu laden" with `lang="de"` and "Reload" with `lang="en"`

#### Scenario: Press on a button
- **WHEN** the person presses either button
- **THEN** the browser loads the document again

### Requirement: Name of the product in texts
No text of an interface and no mail SHALL name the product "Adunata". Exceptions SHALL be the header and the browser tab where the capability `user-interface` shows the name, its "Words of the start", the title of the entry page until the client sets one, also when no catalog loads, and the `PRODID` of a calendar file, as the capability `responses` describes. A value that a person or the operator entered, such as the name of the ensemble or the sender of the mail, SHALL stay as entered.

#### Scenario: Catalogs
- **WHEN** the catalogs of both languages are checked
- **THEN** only the text `product-name` holds "Adunata"

#### Scenario: Notice without a catalog
- **WHEN** someone opens the client and every request for the texts fails
- **THEN** the notice reads "The texts cannot be loaded right now. Please reload the page.", in German "Die Texte lassen sich gerade nicht laden. Bitte lade die Seite neu.", and does not name "Adunata"

#### Scenario: Mails without the name of the ensemble
- **WHEN** the operator set neither the name of the ensemble nor a contact mail address and Adunata sends a sign-in mail and a reminder in each language
- **THEN** neither the subject nor the HTML part nor the plain text part of any of them names "Adunata"

#### Scenario: Third-party notices and icon
- **WHEN** someone opens `/licenses.txt` or the file of the icon
- **THEN** its first line or its title still names "Adunata", because both belong to the product and are no texts of an interface
