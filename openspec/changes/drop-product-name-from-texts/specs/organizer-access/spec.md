# Spec Delta

## MODIFIED Requirements

### Requirement: Failed sign-out
When sign-out fails, the client SHALL name the failure directly above the trigger of the account menu, so the message stays visible after the menu closes. A dialog "Menu", in German "Menü", that holds the account menu SHALL stay open then. While that dialog is closed, the header of the narrow form SHALL show the message. The message SHALL stay when the window crosses the width at which the organizer area changes its form.

#### Scenario: Sign-out fails
- **WHEN** an organizer chooses sign-out and the server answers with status 500
- **THEN** the menu closes, the organizer stays on the page, "This did not work. If it happens again, tell the operator the error {id}." stands directly above the trigger and the trigger has the focus

#### Scenario: Sign-out fails in the dialog
- **WHEN** an organizer chooses sign-out in the dialog "Menu", the server answers with an error and the window then widens from 390 px to 1280 px
- **THEN** the dialog stays open with the message until the window widens, and the sidebar then shows the message above its trigger

#### Scenario: Sign-out fails after the dialog was closed
- **WHEN** an organizer chooses sign-out in the dialog "Menu" at 390 px, closes the dialog and the server then answers with status 500
- **THEN** the header shows "This did not work. If it happens again, tell the operator the error {id}." and the button "Menu" keeps the focus

### Requirement: Role saved after the member
The form of a member SHALL save the fields of the member first and the organizer role after them, and the role only when its checkbox changed. When Adunata refuses the role, the saved fields SHALL stay and the form SHALL stay open, SHALL show the reason at the checkbox of the role as its description and SHALL move the keyboard focus to it. The form SHALL send nothing when the checkbox of the role is on while the checkbox "Active", in German "Aktiv", is off.

#### Scenario: Name and role in one save
- **WHEN** an organizer changes the last name of an active member, turns the checkbox of the role on and saves
- **THEN** the member has the new last name and holds the role, and the member list opens as after every save

#### Scenario: Only the name changes
- **WHEN** an organizer changes the last name of a member, leaves the checkbox of the role as it is and saves
- **THEN** the client sends no request for the role

#### Scenario: Last organizer gives up the role
- **WHEN** the only active organizer changes the own first name, turns the checkbox of the role off and saves
- **THEN** the first name is saved, the organizer keeps the role, the form stays open, the checkbox of the role has keyboard focus and a screen reader reads "The instance needs at least one active organizer.", in German "Die Instanz braucht mindestens einen aktiven Organisator.", as its description

#### Scenario: Role for an inactive member in the form
- **WHEN** an organizer turns the checkbox "Active", in German "Aktiv", off, leaves the checkbox of the role on and saves
- **THEN** the client sends no request, the checkbox of the role has keyboard focus and the form shows "Only active members can be organizers.", in German "Nur aktive Mitglieder können Organisatoren sein.", at it

#### Scenario: Request for the role fails
- **WHEN** an organizer saves a member with a changed role and the server answers the request for the role with status 500
- **THEN** the fields of the member are saved, the form stays open and shows "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", where it shows that text for a save that failed

### Requirement: Sign-in mail
The sign-in mail SHALL be written in the language of the organizer. Its HTML part SHALL show the heading "Your sign-in link", in German "Dein Anmeldelink", the greeting, the sentence that the link works once within one hour followed by the sentence of the sent state to open it on the device the organizer wants to work on, the button "Sign in now", in German "Jetzt anmelden", with the sign-in link and the sentence to ignore the mail when no sign-in was requested. It SHALL show no place and no day strip.

#### Scenario: Content of the sign-in mail
- **WHEN** an organizer whose language is German requests a sign-in link and the operator set no name of the ensemble
- **THEN** the HTML part shows the heading "Your sign-in link", in German "Dein Anmeldelink", reads "open this link within one hour to sign in. It works once. Open it on the device you want to work on.", in German "öffne diesen Link innerhalb einer Stunde, um dich anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.", and "If you did not ask to sign in, ignore this mail.", in German "Wenn du keine Anmeldung angefordert hast, ignoriere diese Mail.", holds a link with the label "Sign in now", in German "Jetzt anmelden", whose target is the sign-in link and holds no day strip

#### Scenario: Sign-in mail with the name of the ensemble
- **WHEN** the operator set the name of the ensemble and an organizer requests a sign-in link
- **THEN** the subject, heading, sentence and button of the mail follow the requirements on the subject, heading, sentence and button of the sign-in mail in the capability `mail-delivery`

#### Scenario: Legal links in the sign-in mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer whose language is English requests a sign-in link
- **THEN** both parts of the sign-in mail end with links labelled "Privacy notice" and "Imprint" to the two addresses, after the sentence to ignore the mail
