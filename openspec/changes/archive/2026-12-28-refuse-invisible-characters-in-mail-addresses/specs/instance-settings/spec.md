# Spec Delta

## ADDED Requirements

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
