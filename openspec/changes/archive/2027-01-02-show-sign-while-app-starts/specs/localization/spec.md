# Spec Delta

## MODIFIED Requirements

### Requirement: Text from catalogs
Adunata SHALL take every user-visible text in the browser client and in mail from a translation catalog. Texts that show before a catalog has loaded SHALL be the exception. These are the lines of "Words of the start" in the capability `user-interface` and the notice of "Texts that do not load at the start". The client SHALL hold them itself, in German and in English. The title of the entry page, which "Name of the product in texts" allows, SHALL be an exception too, in one form for both languages. Texts SHALL support placeholders and plural rules of each language.

#### Scenario: Plural form
- **WHEN** a text states a count, such as the number of attendees
- **THEN** Adunata uses the grammatically correct form for that count in the shown language

#### Scenario: Text before a catalog
- **WHEN** no catalog has loaded and the client shows a text in the window
- **THEN** the text stands there in German and in English, and each marks its language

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
