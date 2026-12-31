# Spec Delta

## ADDED Requirements

### Requirement: Name of the product in texts
No text of an interface and no mail SHALL name the product "Adunata". Exceptions SHALL be the header and the browser tab where the capability `user-interface` shows the name, the title of the entry page until the client sets one, also when no catalog loads, and the `PRODID` of a calendar file, as the capability `responses` describes. A value that a person or the operator entered, such as the name of the ensemble or the sender of the mail, SHALL stay as entered.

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

## MODIFIED Requirements

### Requirement: Switch to a language whose texts do not load
When the texts of a chosen language fail to load, the page SHALL stay in the language it had with its state and every input, and the choice SHALL jump back to that language. "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", SHALL stand next to the choice in a region with `role="alert"`, in the organizer area above the button of the account menu. The next choice SHALL remove it and SHALL ask for the texts again.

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
