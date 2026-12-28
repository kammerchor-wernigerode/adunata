# Spec Delta

## ADDED Requirements

### Requirement: Invisible characters in a mail address
A character of a mail address SHALL count as invisible when Unicode classes it as a control character, a format character, white space or a default ignorable code point, or when it is one of the blank symbols U+2800 and U+1D159. No other character SHALL count as invisible. The answer SHALL not depend on the version of a library.

#### Scenario: Characters of every class
- **WHEN** the rule reads U+0007, U+00A0, U+00AD, U+200B, U+202A, U+202C, U+2800, U+3164, U+FE0F, U+FEFF, U+1D159 or U+E0041
- **THEN** it counts the character as invisible

#### Scenario: Visible characters outside ASCII
- **WHEN** the rule reads `ä`, `é`, `ß`, `я` or `漢`
- **THEN** it does not count the character as invisible

### Requirement: Refused invisible character in the address of a member
Adunata SHALL refuse a mail address of a member that holds an invisible character with status 422 and the code `invalid` at the field `mail`, wherever the character stands. White space at both ends SHALL not count, because Adunata drops it before the check. Letters outside ASCII SHALL stay allowed.

#### Scenario: Every position
- **WHEN** an organizer adds a member with the address `ada@example.org` that holds U+200B, U+00AD, U+3164, U+202A, U+202C or U+FEFF before the address, before the at sign, inside the domain or at the end
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and stores no member

#### Scenario: Changed member
- **WHEN** an organizer changes the address of a member to `ada@exam`, U+200B and `ple.org`
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and keeps the old address

#### Scenario: Letters outside ASCII
- **WHEN** an organizer adds a member with the address `ädä@exämple.org`
- **THEN** Adunata stores the member with this address

#### Scenario: Spaces at both ends
- **WHEN** an organizer adds a member with a space before and a non-breaking space after `ada@example.org`
- **THEN** Adunata stores the address `ada@example.org`

#### Scenario: Space in a quoted part
- **WHEN** an organizer adds a member with the address `"ada lovelace"@example.org`
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail`

### Requirement: Signs outside ASCII before the at sign
Adunata SHALL refuse a mail address of a member with status 422 and the code `invalid` at the field `mail` when it holds a character outside ASCII before the at sign that is neither a letter nor a digit.

#### Scenario: Typographic sign from a copied text
- **WHEN** an organizer adds a member with the address `„ada@example.org` or `…ada@example.org`
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `mail` and stores no member

#### Scenario: Letters in a quoted part
- **WHEN** an organizer adds a member with the address `"ädä"@example.org`
- **THEN** Adunata stores the member with this address

### Requirement: Check of the mail address in the form of a member
The form of a member SHALL refuse a mail address with an invisible character before it sends anything. The field SHALL then show the message for an incomplete mail address, have `aria-invalid="true"` and have the focus. White space at both ends SHALL not count. A browser may drop an invisible character from the domain before the page reads the field. The form then SHALL check and send the address without it.

#### Scenario: Pasted zero width space
- **WHEN** an organizer enters `ada`, U+200B and `@example.org` in the form of a new or an existing member and presses "Save", in German "Speichern"
- **THEN** no request to save goes out, the field "Mail address" has the focus and `aria-invalid="true"` and shows "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."

#### Scenario: Corrected address
- **WHEN** the organizer then replaces the address with `ada@example.org` and presses "Save"
- **THEN** the form sends the member with the address `ada@example.org`

### Requirement: Signs outside ASCII in the form of a member
The form of a member SHALL refuse a mail address in the same way when it holds a character outside ASCII before the at sign that is neither a letter nor a digit.

#### Scenario: Pasted typographic quote
- **WHEN** an organizer enters `„ada@example.org` in the form of a member and presses "Save"
- **THEN** no request to save goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."
