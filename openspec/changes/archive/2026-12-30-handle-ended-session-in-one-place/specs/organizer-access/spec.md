# Spec Delta

## ADDED Requirements

### Requirement: Warning after the session ended
When the session ended while the client was open, the sign-in page SHALL show "You are signed out. Sign in again.", in German "Du bist abgemeldet. Melde dich neu an.", as a warning `Alert` between its sentence and the field of the mail address. The field SHALL have the focus, as without the warning, and the warning SHALL belong to its accessible description.

#### Scenario: Load shows the end of the session
- **WHEN** an organizer opens the list of members from the menu and the server answers its request with status 401
- **THEN** the sign-in page shows the warning "You are signed out. Sign in again.", in German "Du bist abgemeldet. Melde dich neu an.", and no second sentence, the field "Mail address", in German "Mailadresse", has the focus and its description holds the warning

#### Scenario: Another address after the warning
- **WHEN** a person on the sign-in page with the warning sends a mail address and presses "Enter another address", in German "Andere Adresse eingeben"
- **THEN** the request returns with the warning

#### Scenario: Warning after a new sign-in
- **WHEN** the session ended, the person signs in again in the same tab without a reload and then signs out
- **THEN** the sign-in page shows no warning

### Requirement: Unsaved change on the sign-in page
When the session ended while the client was open and the server answered a write with status 401, "Your last change is not saved.", in German "Deine letzte Änderung ist nicht gespeichert.", SHALL follow as a second sentence in the warning on the sign-in page. Every request that is no read SHALL count as a write.

#### Scenario: Refused save
- **WHEN** an organizer saves a changed member and the server answers with status 401
- **THEN** the warning on the sign-in page reads "You are signed out. Sign in again.", in German "Du bist abgemeldet. Melde dich neu an.", and after it "Your last change is not saved.", in German "Deine letzte Änderung ist nicht gespeichert."

#### Scenario: Write that answers after a load
- **WHEN** a load is answered with status 401 while a save still runs, and the server then answers the save with status 401
- **THEN** the warning on the sign-in page holds both sentences

#### Scenario: Refused download
- **WHEN** an organizer presses "Download CSV" and the server answers with status 401
- **THEN** the warning on the sign-in page holds only its first sentence

### Requirement: Sign-in page without a warning
The sign-in page SHALL show no warning when somebody opens an address without a session, because Adunata does not know whether there was one, and none after a sign-out.

#### Scenario: Address without a session
- **WHEN** somebody without a session opens `/members` in the address bar
- **THEN** the sign-in page opens without a warning

#### Scenario: Request that answers after the sign-out
- **WHEN** an organizer signs out while a load and a save still run, and the server answers both with status 401 after the sign-out
- **THEN** the sign-in page shows no warning, and the list of gatherings opens after the next sign-in

### Requirement: Page that opens after signing in
When the session ends while the client is open or somebody opens an address of the organizer area without a session, Adunata SHALL remember the address of the page that shows or loads. After a sign-in in the same browser, also in another tab, that page SHALL open. Without a remembered address the list of gatherings SHALL open.

#### Scenario: Session ended on a page
- **WHEN** the session ends while an organizer is on `/members/12`, and the organizer opens the sign-in link in a new tab of the same browser and confirms it
- **THEN** the new tab opens `/members/12`

#### Scenario: Address with a search
- **WHEN** somebody without a session opens `/members?sections=3` and signs in
- **THEN** the list of members opens with the section with the id 3 chosen

#### Scenario: Link before the press
- **WHEN** the session has ended and an organizer on `/gatherings` rests the pointer on the link to the settings without a press, and a save on the page is then answered with status 401
- **THEN** `/gatherings` opens after the next sign-in

#### Scenario: Other device
- **WHEN** the session ended on one device and the person opens the sign-in link on another device
- **THEN** the list of gatherings opens there

#### Scenario: Browser refuses to store
- **WHEN** the browser refuses to write to its storage, the session ends on `/members/12` and the organizer signs in in the same tab without a reload
- **THEN** `/members/12` opens

### Requirement: Limits of the remembered address
Adunata SHALL remember and open only an address of its own organizer area, as path and search without the fragment. It SHALL ignore any other stored value and then open the list of gatherings. The remembered address SHALL hold no name and no search term. It SHALL keep only the parameters that the page knows, and Adunata SHALL not remember a path with anything but a number in the place of an identifier.

#### Scenario: Stored address of another site
- **WHEN** the storage of the browser holds `https://evil.example/members`, `//evil.example/members`, `/\evil.example/members`, `javascript:alert(1)`, `/sign-in` or `/no/such/page` as the remembered address and an organizer signs in
- **THEN** the list of gatherings opens each time

#### Scenario: Session ended on a personal link
- **WHEN** a signed-in organizer has a personal link open and the client notices the end of the session there
- **THEN** the storage of the browser holds neither the address nor the secret of the personal link

#### Scenario: Search for a member
- **WHEN** an organizer searches the member list for "lovelace" and the session ends
- **THEN** the remembered address is `/members` and the storage of the browser does not contain "lovelace"

#### Scenario: Name in an address
- **WHEN** somebody without a session opens `/members?q=lovelace` or `/members/lovelace`
- **THEN** the remembered address is `/members` for the first, the second is not remembered, and the storage of the browser does not contain "lovelace"

### Requirement: End of the remembered address
The remembered address SHALL go once a sign-in has used it and when the organizer signs out, also for the other open tabs. After a sign-out, another open tab that learns of the end of the session and a step back to a page that needs a sign-in MAY store an address again.

#### Scenario: Next sign-in
- **WHEN** a sign-in has opened the remembered `/members/12`, the organizer signs out and somebody signs in again
- **THEN** the list of gatherings opens

#### Scenario: Sign-out on a page
- **WHEN** an organizer on `/members/12` signs out and somebody signs in
- **THEN** the list of gatherings opens

#### Scenario: Failed confirmation
- **WHEN** a person confirms an expired sign-in link, requests a new one and signs in with it in the same browser
- **THEN** the remembered page opens
