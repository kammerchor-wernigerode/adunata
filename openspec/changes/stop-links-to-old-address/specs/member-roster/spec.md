# member-roster Delta

## ADDED Requirements

### Requirement: Links after a change of the mail address
When an organizer changes the mail address of a member, Adunata SHALL stop the links that went to the old address in the transaction that stores the new one. "Personal link after a change of the mail address" of `invitations`, "Link to a project after a change of the mail address" of `projects` and "Sign-in link after a change of the mail address" of `organizer-access` say which links these are. Adunata SHALL decide this when it saves.

#### Scenario: Links of every kind
- **WHEN** an organizer with a mailed link to a gathering, a mailed link to a project and an unused sign-in link gets a new mail address
- **THEN** none of the three links works any longer

#### Scenario: Link created while the dialog is open
- **WHEN** the dialog names 1 link, a reminder with a new link to another gathering reaches the old address and the organizer then presses "Save without sending"
- **THEN** both links stop working

#### Scenario: Save that fails
- **WHEN** a change of the mail address is refused or fails
- **THEN** every link of the member still works and the outbox holds no new mail

### Requirement: Changes that stop no link
A change of a member that leaves the mail address as it is, or that changes only upper and lower case in it, SHALL stop no link and SHALL ask nothing.

#### Scenario: New name
- **WHEN** an organizer changes only the last name of a member with a working link to a gathering
- **THEN** Adunata saves without a dialog and the link still works

#### Scenario: Upper and lower case
- **WHEN** an organizer changes `Ada@example.org` to `ada@example.org` for a member with a working link to a gathering
- **THEN** Adunata saves without a dialog, stores `ada@example.org` and the link still works

### Requirement: Number of links that stop
The number of links that stop SHALL count each link that went to the old address and works before the change. That is each such link to a gathering, also to one that has ended or is cancelled, each such link to a project that has not ended, each old link to a gathering that opens a project and each sign-in link that is neither used nor expired. A revoked link SHALL not count. A sign-in link that the same save already ends, because it deactivates the organizer, SHALL not count either.

#### Scenario: Mixed links
- **WHEN** a member has a mailed link to an upcoming gathering, one to a gathering that ended last week, a revoked link to a third gathering and a mailed link to a project that has not ended
- **THEN** the number is 3

#### Scenario: Expired sign-in link
- **WHEN** the only link of an organizer is a sign-in link that expired and an organizer changes the mail address
- **THEN** Adunata saves without a dialog

### Requirement: Decision about new links in the route of a member
`PUT /api/members/{id}` SHALL accept the optional boolean `newLinks`. When the change would stop at least one counted link and `newLinks` is missing, Adunata SHALL store nothing and answer 409 with `{"count": n}`. With `true` it SHALL save and send new links, with `false` it SHALL save without sending. A change that stops no counted link SHALL ignore the field. Every other refusal SHALL come before the 409.

#### Scenario: Missing decision
- **WHEN** a request changes the address of a member with 2 working mailed links and holds no `newLinks`
- **THEN** Adunata answers with status 409 and `{"count":2}`, the member keeps the old address and both links work

#### Scenario: Decision given
- **WHEN** the same request holds `"newLinks": false`
- **THEN** Adunata answers with status 200, both links stop working and the outbox holds no new mail

#### Scenario: Address taken
- **WHEN** a request without `newLinks` changes the address of a member with a working mailed link to the address of another member
- **THEN** Adunata answers with status 422 and the code `taken` at the field `mail`

### Requirement: Dialog before links stop
When the answer to "Save" is the number of links, the form SHALL open a modal dialog and nothing SHALL be saved yet. Its title SHALL read "Send new links to {mail}?", in German "Neue Links an {mail} senden?", with the new address. Its description SHALL name the number of links that stop working and say that new links go out only where Adunata can still send a mail and that a sign-in link is not replaced.

#### Scenario: Several links
- **WHEN** an organizer changes the address of Anna Bergmann, who has 3 working mailed links, to `anna@example.net` and presses "Save"
- **THEN** a dialog with the title "Send new links to anna@example.net?" opens and its description reads "3 links that went to the old address stop working. New links go out for gatherings and projects that Adunata can still send mail about. A sign-in link is not replaced.", in German "3 Links, die an die alte Adresse gingen, funktionieren dann nicht mehr. Neue Links gibt es für Treffen und Projekte, zu denen Adunata noch Mails senden kann. Ein Anmeldelink wird nicht ersetzt."

#### Scenario: One link
- **WHEN** the member has one such link
- **THEN** the description begins with "One link that went to the old address stops working.", in German "Ein Link, der an die alte Adresse ging, funktioniert dann nicht mehr."

#### Scenario: No such link
- **WHEN** an organizer changes the address of a member without a link that stops working and presses "Save"
- **THEN** no dialog opens and the list of members opens as after every save

### Requirement: Choices of the dialog before links stop
The dialog SHALL offer "Save and send new links", in German "Speichern und neue Links senden", as the primary button with the focus when the dialog opens, "Save without sending", in German "Speichern ohne zu senden", and "Cancel", in German "Abbrechen", both with the variant `outline`. At 320 px and at 390 px with text at 200 % every label SHALL be whole and the dialog SHALL scroll only vertically.

#### Scenario: Preselected choice
- **WHEN** the dialog opens and the organizer presses Enter
- **THEN** Adunata saves the member and sends new links

#### Scenario: Save without sending
- **WHEN** the organizer presses "Save without sending"
- **THEN** Adunata saves the member, the outbox holds no new mail and the list of members opens

#### Scenario: Narrow screen
- **WHEN** the dialog is open in German at 390 px with text at 200 %
- **THEN** all three labels wrap without a cut and the page does not scroll sideways

### Requirement: Cancelling the dialog before links stop
"Cancel" and Escape SHALL close the dialog, save nothing, keep every value of the form and put the focus on "Save". While a request of the dialog runs, its buttons SHALL be disabled and nothing SHALL close it.

#### Scenario: Cancel
- **WHEN** an organizer changes the last name and the address, presses "Save" and then "Cancel" in the dialog
- **THEN** the dialog closes, the form still holds the new last name and the new address, the server holds the old ones and "Save" has the focus

#### Scenario: Escape during the request
- **WHEN** the request of "Save and send new links" runs and the organizer presses Escape
- **THEN** the dialog stays open and exactly one request goes out

### Requirement: Failure after the dialog before links stop
When the save fails unexpectedly, the dialog SHALL stay open, show "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in a region with `role="alert"` and put the focus on the pressed button. When the server refuses a field, the dialog SHALL close and the form SHALL show the refusal as after every save.

#### Scenario: Server fails
- **WHEN** the organizer presses "Save without sending" and the server answers with status 500
- **THEN** the dialog shows the error and "Save without sending" is enabled and has the focus

#### Scenario: Address taken meanwhile
- **WHEN** another member got the new address while the dialog was open and the organizer presses "Save and send new links"
- **THEN** the dialog closes, the field "Mail address" names the conflict and has the focus
