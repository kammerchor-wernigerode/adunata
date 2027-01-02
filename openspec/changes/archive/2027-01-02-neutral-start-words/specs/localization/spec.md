# Spec Delta

## MODIFIED Requirements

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
