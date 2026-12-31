# organizer-access Specification

## Purpose
Lets organizers sign in without a password and keeps every organizer function closed to anyone without the organizer role.

## Requirements

### Requirement: First organizer
The operator SHALL name the first organizer by mail address and name when setting up an instance. Adunata SHALL create that person as an active member with the organizer role if no organizer exists yet. In local mode a default member SHALL take the place of a first organizer that the operator did not name, as the capability local-mode describes.

#### Scenario: Set up a new instance
- **WHEN** an operator starts a new instance with the mail address and name of the first organizer
- **THEN** Adunata creates that member with the organizer role

#### Scenario: Instance without any organizer
- **WHEN** an instance without an organizer starts without a first organizer configured and without local mode
- **THEN** Adunata starts and logs a warning that nobody can sign in

#### Scenario: Instance already has an organizer
- **WHEN** an instance that already has an organizer starts with a first organizer configured
- **THEN** Adunata leaves members and roles unchanged

### Requirement: Recovery of organizer access
The binary SHALL offer the operator a subcommand that makes the member with a given mail address an active organizer and creates the member if needed. It SHALL use the configuration of the instance.

#### Scenario: Every organizer mailbox lost
- **WHEN** an operator runs the subcommand with a mail address, a first name and a last name
- **THEN** that member is an active organizer and can request a sign-in link

### Requirement: Sign-in by mail link
An organizer SHALL sign in by entering a mail address and opening the link that Adunata then sends to it. The link SHALL work once and expire one hour after the request. In local mode Adunata SHALL also create one link at start-up without mail, as the capability local-mode describes.

#### Scenario: Successful sign-in
- **WHEN** an active organizer requests a sign-in link, opens it within one hour of the request and confirms with the button
- **THEN** Adunata starts a session for that organizer and the link no longer works

#### Scenario: Link sent
- **WHEN** someone enters a mail address on the German sign-in page and presses "Send sign-in link", in German "Anmeldelink senden"
- **THEN** the form gives way to a section with the heading "Check your inbox", in German "Sieh in dein Postfach", the text "If this address belongs to an organizer, a sign-in link is on its way. It works once within one hour. Open it on the device you want to work on.", in German "Wenn diese Adresse einem Organisator gehört, ist ein Anmeldelink unterwegs. Er funktioniert einmal innerhalb einer Stunde. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.", and the button "Enter another address", in German "Andere Adresse eingeben", and the heading has keyboard focus

#### Scenario: Another address
- **WHEN** someone presses "Enter another address", in German "Andere Adresse eingeben", in the sent state
- **THEN** the request returns with the address entered before and the mail field has keyboard focus

#### Scenario: Sending fails
- **WHEN** the request for a link fails because Adunata does not answer
- **THEN** the form stays, an error alert below the button names the failure and a screen reader announces it

#### Scenario: Link opened by a mail scanner
- **WHEN** a program that checks mail for malicious content opens the sign-in link
- **THEN** Adunata shows a page with a button to sign in, starts no session and keeps the link usable

#### Scenario: Link used twice
- **WHEN** someone opens a sign-in link that was already used and presses the button to sign in
- **THEN** Adunata starts no session and shows, in place of the confirmation, the heading "This link no longer works", in German "Dieser Link gilt nicht mehr", with keyboard focus, the text "It was already used or has expired. A link works once within one hour.", in German "Er wurde schon benutzt oder ist abgelaufen. Ein Link funktioniert einmal innerhalb einer Stunde.", and the button "Request a new link", in German "Neuen Link anfordern"

#### Scenario: Expired link
- **WHEN** someone opens a sign-in link after it expired and presses the button to sign in
- **THEN** Adunata starts no session and offers "Request a new link", in German "Neuen Link anfordern", which shows the request with its heading "Sign in", in German "Anmelden", in keyboard focus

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

### Requirement: Plain text of the sign-in mail
The plain text part of the sign-in mail SHALL carry the same content with the full sign-in link in place of the button.

#### Scenario: Plain text of the sign-in mail
- **WHEN** Adunata queues a sign-in mail
- **THEN** the plain text part holds the same sentences and the full sign-in link on a line of its own

### Requirement: No disclosure of accounts
The response to a sign-in request SHALL be the same whether or not the mail address belongs to an active organizer. Adunata SHALL send a link only to active organizers.

#### Scenario: Unknown address
- **WHEN** someone requests a sign-in link for an address that belongs to no organizer
- **THEN** Adunata shows the same sent state as for an organizer, whose text says only that a link is on its way if the address belongs to an organizer, and sends no mail

### Requirement: Session and sign-out
A session SHALL end when the organizer signs out, 14 days after sign-in or when the organizer loses the role or is deactivated. A session that ended SHALL stay ended when the organizer gets the role again.

#### Scenario: Sign out
- **WHEN** an organizer signs out
- **THEN** Adunata ends the session and further requests with it are rejected

#### Scenario: Session expires
- **WHEN** an organizer sends a request 14 days and one minute after signing in
- **THEN** Adunata rejects it and the client shows the sign-in page

#### Scenario: Role revoked
- **WHEN** an organizer revokes the role of another organizer who has an active session
- **THEN** the next request in that session is rejected

#### Scenario: Role returns after a revocation
- **WHEN** an organizer revokes the role of another organizer who has an active session and an unused sign-in link, and grants the role again one day later
- **THEN** a request in the old session is rejected, the old link starts no session and a new sign-in link works

### Requirement: Organizer role
Only organizers SHALL be able to use organizer functions. An organizer SHALL be able to grant the organizer role to an active member and to revoke it. Adunata SHALL keep at least one active organizer. Adunata SHALL refuse the role for an inactive member. A member who is deactivated SHALL lose the role.

#### Scenario: Request without a session
- **WHEN** a request for an organizer function arrives without a valid session
- **THEN** Adunata rejects it and the client shows the sign-in page

#### Scenario: Request from another origin
- **WHEN** a page on another origin makes the browser of a signed-in organizer send a request that changes data
- **THEN** Adunata rejects the request and changes nothing

#### Scenario: Deactivate or delete the last organizer
- **WHEN** an organizer tries to deactivate or delete the only active organizer
- **THEN** Adunata refuses and explains why

#### Scenario: Revoke the last organizer
- **WHEN** an organizer tries to revoke the role of the only active organizer
- **THEN** Adunata refuses and explains why

#### Scenario: Grant to an inactive member
- **WHEN** an organizer tries to grant the role to an inactive member
- **THEN** Adunata refuses, the member holds no role and the form shows "Only active members can be organizers.", in German "Nur aktive Mitglieder können Organisatoren sein.", at the checkbox of the role

#### Scenario: Deactivated organizer loses the role
- **WHEN** an organizer deactivates another organizer while a second active organizer remains
- **THEN** the member is inactive and no longer holds the role

#### Scenario: Role granted twice
- **WHEN** an organizer grants the role to a member who already holds it
- **THEN** Adunata answers as for a first grant and the member holds the role once

### Requirement: Account menu
In the organizer area the client SHALL show one account menu after the destinations, at the lower end of the sidebar or of the dialog "Menu", in German "Menü". A line of 1 px in the separator colour SHALL set it apart. The menu SHALL hold, in this order, a link to the organizer's own member entry, the language choice, a separator and sign-out. It SHALL work with the keyboard alone. A page in the narrow frame SHALL show no account menu, with or without a session.

#### Scenario: Open the menu
- **WHEN** a signed-in organizer named Ada Lovelace opens the account menu
- **THEN** the trigger reads "Ada Lovelace" and the menu shows, in this order, the own member entry, the languages Deutsch and English, a separator and sign-out

#### Scenario: Own member entry
- **WHEN** an organizer chooses the own member entry in the account menu
- **THEN** the client shows the page of that organizer's member entry

#### Scenario: Keyboard only
- **WHEN** an organizer focuses the trigger, opens the menu with Enter, moves to sign-out with the arrow keys and presses Enter
- **THEN** the client signs the organizer out

#### Scenario: No session
- **WHEN** a person without a session views the sign-in page
- **THEN** the page shows no account menu and no sign-out

#### Scenario: Personal link with a session
- **WHEN** a signed-in organizer opens a personal link
- **THEN** the page shows no account menu and no sign-out

### Requirement: Trigger of the account menu
The trigger of the account menu SHALL fill the width of the sidebar or of the dialog "Menu", in German "Menü", and show the organizer's first and last name. A long name SHALL wrap and SHALL never be cut.

#### Scenario: Long name
- **WHEN** an organizer named Anna-Katharina Schulze-Bergmann views the sidebar at 1280 px, and the dialog "Menu" at 390 px with the text at 200 %
- **THEN** the trigger shows the whole name on as many lines as it needs, and neither sidebar, dialog nor page scrolls sideways

### Requirement: Sign-out in the account menu
The client SHALL offer sign-out only as the last entry of the account menu, after a separator, and SHALL not ask for confirmation. A sign-out SHALL end the session, show the sign-in page and clear the data the client cached.

#### Scenario: Sign out from the menu
- **WHEN** a signed-in organizer opens the account menu and chooses sign-out, once in the sidebar and once in the dialog "Menu"
- **THEN** Adunata ends the session, the client shows the sign-in page, and that page shows no navigation, no account menu, no dialog and no link to the gatherings

#### Scenario: Sign-out not in the navigation row
- **WHEN** a signed-in organizer views any page with the account menu closed
- **THEN** no sign-out control is visible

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

### Requirement: Roles in the member list
The member list SHALL read who holds the organizer role apart from the members and SHALL show the label of the role for each member who holds it. When the roles cannot be read, the member list and the form of a member SHALL show the error that they show when the members cannot be read.

#### Scenario: Label of an organizer
- **WHEN** an organizer opens the member list and Ada Lovelace holds the role
- **THEN** the row of Ada Lovelace shows the label "Organizer", in German "Organisator", and no other row does

#### Scenario: Roles cannot be read
- **WHEN** an organizer opens the member list and the server answers the request for the roles with status 500
- **THEN** the member list shows the error of a list that could not be loaded and no row

#### Scenario: Form without the roles
- **WHEN** an organizer opens the form of a member and the server answers the request for the roles with status 500
- **THEN** the page shows the error of a member that could not be loaded and no form, so no checkbox shows a role that was not read

### Requirement: Sign-in mail expires with its link
Adunata SHALL set the expiry of the sign-in mail to the moment in which its sign-in link expires, so that it starts no delivery of a link after that link expired.

#### Scenario: Outage longer than the life of the link
- **WHEN** an organizer requests a sign-in link three times while the mail server is unreachable and the mail server comes back more than one hour after the last request
- **THEN** the organizer receives none of the three sign-in mails, and the outbox holds all three as failed

#### Scenario: Outage shorter than the life of the link
- **WHEN** an organizer requests a sign-in link while the mail server is unreachable and a later attempt within one hour of the request reaches the mail server
- **THEN** the organizer receives the sign-in mail, and its link works until one hour after the request

#### Scenario: Higher number of hours
- **WHEN** the operator set `ADNT_MAIL_RETRY_HOURS` to `168` and an organizer requests a sign-in link
- **THEN** the sign-in mail still expires together with its link

#### Scenario: Other mails
- **WHEN** Adunata queues an invitation, a reminder or a cancellation
- **THEN** the mail has no expiry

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
The request for a sign-in link SHALL also count an address as incomplete when the conversion of international domains does not turn its domain into a host name of letters, digits, hyphens and dots without an empty part. It SHALL count an address as incomplete too when a part of its domain between dots, as typed, starts or ends with a hyphen.

#### Scenario: Full-width sign in the domain
- **WHEN** someone enters `ada@example，org`, `ada@example.org）` or `ada@example.org…` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

#### Scenario: Letters outside ASCII in the domain
- **WHEN** someone enters `ada@bücher.example` and presses "Send sign-in link"
- **THEN** the request goes out

#### Scenario: Hyphen at the edge of a part of the domain
- **WHEN** someone enters `ada@bücher-.example`, `ada@-bücher.example` or `ada@example.bücher-` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

#### Scenario: Hyphen inside a part of the domain
- **WHEN** someone enters `ada@bücher-laden.example` and presses "Send sign-in link"
- **THEN** the request goes out

### Requirement: Sign-in link after a change of the mail address
A change of the mail address of an organizer SHALL stop every unused sign-in link of the organizer, also one whose mail still waits. Adunata SHALL send no new sign-in link, because the organizer requests one on the sign-in page.

#### Scenario: Unused link
- **WHEN** an organizer requested a sign-in link, another organizer changes the address of the first and somebody opens the link and presses the button to sign in
- **THEN** Adunata starts no session and shows "This link no longer works", in German "Dieser Link gilt nicht mehr"

#### Scenario: New link requested
- **WHEN** the address of an organizer changed with the choice "Save and send new links"
- **THEN** the outbox holds no new sign-in mail, and a sign-in link that the organizer then requests for the new address works

### Requirement: Sessions after a change of the mail address
A change of the mail address of an organizer SHALL keep the sessions of the organizer, because a session belongs to the person and not to the address.

#### Scenario: Running session
- **WHEN** an organizer with a session gets a new mail address
- **THEN** the next request in that session is accepted

### Requirement: Account menu inside the window
The open account menu SHALL open upwards, SHALL lie inside the window and SHALL scroll in itself when it is higher than its room. The menu SHALL stay inside the window when the sidebar or the dialog scrolls under it. Opening and closing the menu SHALL not scroll the page behind the sidebar.

#### Scenario: Room above the trigger
- **WHEN** an organizer opens the account menu at 1280 by 800 px
- **THEN** the lower edge of the menu lies above the trigger and the whole menu lies inside the window

#### Scenario: Long page with a bar at its lower edge
- **WHEN** an organizer opens and closes the account menu at 1280 by 800 px on the line-up of a project that is higher than the window
- **THEN** the page keeps its scroll position

#### Scenario: Dialog scrolls under the open menu
- **WHEN** the account menu is open in the dialog with the text at 200 % at 320 by 256 px and the dialog scrolls
- **THEN** each edge of the menu lies inside the window

#### Scenario: Low window and enlarged text
- **WHEN** an organizer opens the account menu with the text at 200 % at 1280 by 500 px, at 844 by 390 px, at 320 by 568 px and at 320 by 256 px
- **THEN** each edge of the menu lies inside the window, the first entry is visible as a whole, and the arrow keys bring every entry into view

### Requirement: Account menu over its trigger
With less than 8rem of room above the trigger, the menu SHALL cover the trigger and use the height of the window except for 0.5rem at the top and at the bottom. The click or the tap that opens the menu SHALL choose no entry, also where the menu covers the trigger.

#### Scenario: Little room above the trigger
- **WHEN** an organizer opens the account menu at 320 by 256 px with the text at 200 %
- **THEN** the menu covers the trigger and stands 0.5rem from the top and from the bottom of the window

#### Scenario: Click on a trigger that the menu covers
- **WHEN** an organizer clicks the trigger at 320 by 256 px with the text at 200 % and the menu opens under the pointer before the button of the mouse is released
- **THEN** the menu stays open and no entry is chosen

#### Scenario: Tap on a trigger that the menu covers
- **WHEN** an organizer taps the trigger on a touch screen at 320 by 256 px with the text at 200 % and the menu opens under the finger before it is lifted
- **THEN** the menu stays open and no entry is chosen

### Requirement: Waiting sign-in mail goes with its link
When a member loses the organizer role or an organizer gets a new mail address, Adunata SHALL delete every sign-in mail to the member that still waits in the outbox, in the transaction that deletes the unused sign-in links of the member. A change that keeps the links SHALL keep the mail. A sign-in mail that an earlier release queued without the reference `sign-in/<id>` MAY stay.

#### Scenario: Role revoked during an outage
- **WHEN** an organizer requests a sign-in link while the mail server is unreachable, another organizer revokes the role of the first and the mail server comes back within one hour of the request
- **THEN** the outbox holds no sign-in mail to the first organizer after the revocation, and the mail server receives none

#### Scenario: Several waiting mails
- **WHEN** three sign-in mails to an organizer wait and another organizer revokes the role of the first
- **THEN** the outbox holds none of the three

#### Scenario: Organizer deactivated
- **WHEN** a sign-in mail to an organizer waits and another organizer deactivates the first
- **THEN** the outbox no longer holds the mail

#### Scenario: Address changed
- **WHEN** a sign-in mail to an organizer waits and another organizer saves a new mail address for the first
- **THEN** the outbox no longer holds the mail, and neither the old nor the new address receives it

#### Scenario: Deactivated with a new address in one save
- **WHEN** a sign-in mail and an invitation mail to an organizer wait and another organizer deactivates the first and changes the mail address in the same save
- **THEN** the outbox no longer holds the sign-in mail and still holds the invitation mail for the new address

#### Scenario: Only the name or the case of the address changes
- **WHEN** a sign-in mail to an organizer waits and an organizer changes the last name of the first or only the case of letters in the mail address
- **THEN** the mail still waits, and its link works

#### Scenario: Last organizer keeps the role
- **WHEN** a sign-in mail to the only active organizer waits and an organizer tries to revoke that role or to deactivate that member
- **THEN** Adunata refuses, the mail still waits and its link works

#### Scenario: Change that fails
- **WHEN** a revocation of the role, a deactivation or a change of the mail address fails and is rolled back while a sign-in mail to the member waits
- **THEN** the mail still waits, and its link works

#### Scenario: Role returns
- **WHEN** the role of an organizer with a waiting sign-in mail is revoked and granted again and the organizer requests a new sign-in link
- **THEN** the outbox holds exactly one waiting sign-in mail to the organizer, and its link works

### Requirement: Limit of sign-in links per address
Adunata SHALL limit how many sign-in links it sends to one address within a period. It SHALL NOT limit requests by the network address they come from. In local mode the limit per address SHALL not apply, as the capability local-mode describes.

#### Scenario: Repeated requests
- **WHEN** someone requests sign-in links for the same address more often than the limit allows while local mode is off
- **THEN** Adunata sends no further link until the period ends and shows the same confirmation

#### Scenario: Requests at the same time
- **WHEN** four requests for a sign-in link for the same organizer arrive at the same moment while local mode is off
- **THEN** Adunata sends three links

#### Scenario: Requests for many addresses
- **WHEN** 21 requests for a sign-in link within one hour name addresses that belong to no organizer and a further one names an active organizer
- **THEN** Adunata sends the link to the organizer

### Requirement: Session over HTTP and HTTPS
The session cookie SHALL follow the scheme of the public base URL. With HTTPS the browser SHALL send it only over HTTPS and only to the host of the instance. With HTTP the cookie SHALL work without HTTPS on every host, and its name SHALL hold the port of the public base URL, because browsers share cookies across the ports of a host. In both cases no script SHALL be able to read the cookie, and the browser SHALL not send it with a request from another site.

#### Scenario: Sign in over HTTP
- **WHEN** the public base URL is `http://adunata.example.org:8080` and an organizer opens the instance there and signs in with a valid link
- **THEN** the browser keeps the session, and the next request for an organizer function succeeds

#### Scenario: Sign in over HTTPS
- **WHEN** the public base URL is `https://adunata.example.org` and an organizer signs in with a valid link
- **THEN** the cookie is named `__Host-adunata_session` and carries `Secure`, `HttpOnly`, `SameSite=Strict` and `Path=/`

#### Scenario: Two instances on one host
- **WHEN** two instances have the public base URLs `http://choir.example.org:8080` and `http://choir.example.org:8081` and an organizer signs in to both in one browser
- **THEN** both sessions last

#### Scenario: Sign out over HTTP
- **WHEN** an organizer who signed in over HTTP signs out
- **THEN** the browser drops the cookie, and a further request with the old session is rejected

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

### Requirement: Grant only by a current organizer
A grant of the organizer role SHALL take effect only if the acting organizer still holds the role when the grant takes effect. A grant that arrives while the acting organizer is losing the role SHALL wait for the outcome. If the acting organizer lost the role, Adunata SHALL store no role and SHALL answer with status 401, whatever the state of the member who was to get the role.

#### Scenario: Own role during a revocation
- **WHEN** the revocation of an organizer's role waits for a sign-in mail of that organizer in delivery, the organizer sends a grant of the role to themselves and the delivery then ends
- **THEN** the revocation succeeds, the grant is answered with status 401 and the member does not hold the role

#### Scenario: Role for another member during a revocation
- **WHEN** an organizer sends a grant of the role to another active member while a revocation of the organizer's own role has not finished, and the revocation then succeeds
- **THEN** the grant is answered with status 401 and neither of the two holds the role

#### Scenario: Acting organizer deactivated
- **WHEN** an organizer sends a grant of the role, once to themselves and once to another active member, while a deactivation of the organizer has not finished, and the deactivation then succeeds
- **THEN** each grant is answered with status 401 and stores no role

#### Scenario: Acting organizer deleted
- **WHEN** an organizer sends a grant of the role, once to themselves and once to another active member, while the deletion of the organizer has not finished, and the deletion then succeeds
- **THEN** each grant is answered with status 401 and stores no role

#### Scenario: Revocation that fails
- **WHEN** an organizer sends a grant of the role to an active member while a revocation of the organizer's own role has not finished, and the revocation fails and is rolled back
- **THEN** the grant succeeds and both hold the role

#### Scenario: Grant by an organizer who keeps the role
- **WHEN** an organizer sends a grant of the role to an active member while the revocation of another organizer's role has not finished, and the revocation then succeeds
- **THEN** the grant succeeds, the member holds the role and the other organizer does not

### Requirement: Confirmation of a sign-in link
A sign-in link SHALL open a section with the heading "Confirm sign-in", in German "Anmeldung bestätigen", and the button "Sign in", in German "Anmelden", without a sentence between them. The button SHALL have the focus and the heading as its accessible description.

#### Scenario: Open a sign-in link
- **WHEN** someone opens a sign-in link
- **THEN** the section holds only the heading "Confirm sign-in" and the button "Sign in", the button has the focus, and a screen reader reads "Confirm sign-in" as its description
