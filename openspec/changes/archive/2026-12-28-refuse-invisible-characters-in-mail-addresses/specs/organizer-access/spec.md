# Spec Delta

## ADDED Requirements

### Requirement: Invisible character in the address for the recovery
The subcommand that makes a member an organizer SHALL refuse a mail address that holds an invisible character, as the capability member-roster defines it, the way it refuses an invalid address.

#### Scenario: Zero width space in the argument
- **WHEN** an operator runs `adunata grant-organizer` with `ada@example.org` that holds U+200B before the address, before the at sign, inside the domain or at the end, and with both names
- **THEN** the command exits with status 2, says that it expected a mail address such as `organizer@example.org` and does not connect to the database

### Requirement: Check of the address in the request for a sign-in link
The request for a sign-in link SHALL check the address before it sends anything. It SHALL refuse an empty field, an incomplete address and an address with an invisible character, as the capability member-roster defines it. White space at both ends SHALL not count. The error SHALL stand at the field, which SHALL have `aria-invalid="true"` and the focus. The next change of the field SHALL remove the error.

#### Scenario: Invisible character
- **WHEN** someone enters `ada`, U+200B and `@example.org` on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden"
- **THEN** no request goes out and the field has the focus and shows "This mail address is incomplete. Enter an address such as name@example.org.", in German "Diese Mailadresse ist unvollständig. Gib eine Adresse wie name@example.org ein."

#### Scenario: Browser drops the character
- **WHEN** someone enters `ada@example.org` followed by U+200B and the browser drops U+200B from the domain before the page reads the field
- **THEN** the request goes out with `ada@example.org`

#### Scenario: Incomplete address
- **WHEN** someone enters `ada` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows the same message

#### Scenario: Empty field
- **WHEN** someone presses "Send sign-in link" with an empty field
- **THEN** no request goes out and the field shows "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Error goes away
- **WHEN** the field shows an error and someone changes the address
- **THEN** the field shows no error and has no `aria-invalid`

#### Scenario: Letters outside ASCII
- **WHEN** someone enters `ädä@example.org` and presses "Send sign-in link"
- **THEN** the request goes out

### Requirement: Incomplete address in the request for a sign-in link
The request for a sign-in link SHALL count an address as incomplete when it does not have text on both sides of exactly one at sign, when a part of its domain between dots is empty or when it holds a sign such as `,`, `;`, `<`, `>`, `(` or `)`. Before the at sign, a character outside ASCII that is neither a letter nor a digit SHALL count as such a sign too.

#### Scenario: Mistyped address
- **WHEN** someone enters `ada@example,org`, `ada@@example.org`, `ada@example..org`, `ada@example.org.` or `„ada@example.org` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

### Requirement: Domain outside ASCII in the request for a sign-in link
The request for a sign-in link SHALL also count an address as incomplete when the conversion of international domains does not turn its domain into a host name of letters, digits, hyphens and dots without an empty part.

#### Scenario: Full-width sign in the domain
- **WHEN** someone enters `ada@example，org`, `ada@example.org）` or `ada@example.org…` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

#### Scenario: Letters outside ASCII in the domain
- **WHEN** someone enters `ada@bücher.example` and presses "Send sign-in link"
- **THEN** the request goes out
