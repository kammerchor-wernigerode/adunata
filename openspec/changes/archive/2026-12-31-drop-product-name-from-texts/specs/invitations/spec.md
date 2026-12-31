# Spec Delta

## MODIFIED Requirements

### Requirement: Invite active members
An organizer SHALL invite members to an open gathering by choosing them on a page of the gathering with the steps "Choice" and "Check", and SHALL send only from the step "Check". Opening the page and ticking SHALL send no mail. The step "Choice" SHALL list every active member sorted by last name with name and section and SHALL start with no tick. Members who are not active SHALL not appear. The client SHALL send the chosen members as `memberIds`.

#### Scenario: Choice starts empty
- **WHEN** an organizer opens the choice of an open gathering with 3 active members, one inactive member and nobody invited
- **THEN** the page shows the heading "Invite members", in German "Mitglieder einladen", 3 rows without a tick, no row of the inactive member and the status "0 of 3 active members selected", in German "0 von 3 aktiven Mitgliedern ausgewählt", and no mail is queued

#### Scenario: Continue without a tick
- **WHEN** an organizer presses "Continue", in German "Weiter", without a tick
- **THEN** the page stays on the step "Choice" and shows the error alert "Choose at least one member.", in German "Wähle mindestens ein Mitglied."

#### Scenario: Invite everyone
- **WHEN** an organizer applies "All active members" on a gathering without invitations, presses "Continue" and then "Send {count} invitations"
- **THEN** Adunata creates one invitation per active member and queues one mail per invitation

#### Scenario: Invite a subset
- **WHEN** an organizer ticks two active members and presses "Send 2 invitations" in the step "Check"
- **THEN** the client sends `POST /api/gatherings/{id}/invitations` with exactly those two `memberIds`, Adunata creates invitations and queues mail for those two members only, and the overview opens with the success alert "2 members invited.", in German "2 Mitglieder eingeladen.", which has the focus

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 500
- **THEN** the step "Check" stays with every tick and shows the error alert "This did not work. If it happens again, tell the operator the error {id}.", in German "Das hat nicht geklappt. Passiert es wieder, nenne dem Betreiber den Fehler {id}."

#### Scenario: Gathering cancelled meanwhile
- **WHEN** another organizer cancelled the gathering after the step "Check" opened and an organizer presses "Send {count} invitations"
- **THEN** the step "Check" stays with every tick and shows the error alert "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt."

#### Scenario: Gathering joined a project meanwhile
- **WHEN** the server answers the invitation with status 422 and the code `inProject`
- **THEN** the step "Check" stays with every tick and shows "This gathering belongs to a project now. Invite members through the project.", in German "Dieses Treffen gehört jetzt zu einem Projekt. Lade Mitglieder über das Projekt ein."

### Requirement: Failed send of an invitation after a jump
When a send of invitations fails, the step "Check" of the invitation to that gathering or project SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert, or "The invitations were not sent. Try again." without a usable answer, and "Send {count} invitations" enabled while its ticks are those of the failed send or those that the organizer changed them to while it ran, also when another page was open at the moment the server answered.

#### Scenario: Failure after coming back
- **WHEN** an organizer jumps from the step "Check" to another invitation and back during a send and the server then answers with status 500
- **THEN** the step "Check" shows "This did not work. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Failure while another page is open
- **WHEN** an organizer jumps from the step "Check" to another invitation during a send, the server answers with status 500 and the organizer then jumps back
- **THEN** the other invitation shows no alert, and the step "Check" of the first one shows "This did not work. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Changed ticks during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, ticks one more member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "This did not work. If it happens again, tell the operator the error {id}." and the button to send enabled

#### Scenario: Selection begun anew during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, removes every tick, leaves the page, opens the invitation again, ticks another member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Send invitation" enabled and no error alert

### Requirement: Projects that fail to load for the preselection
When the list of projects fails to load, the choice of members to invite SHALL stay usable and SHALL show the name "Line-up of a project", in German "Mitwirkende eines Projekts", with "The server did not answer. Try again in a moment." and "Try again" above "Apply a preselection". "Try again" SHALL load only the list. Once it has loaded, the notice SHALL go and "Apply a preselection" SHALL have the focus.

#### Scenario: List of projects fails once
- **WHEN** an organizer opens the page to invite members to a gathering, the list of projects fails, the organizer presses "Try again" and the list loads
- **THEN** "Apply a preselection" has the focus and offers the group "Line-up of a project"

### Requirement: Reply lines of the reminder mail
When the operator set no contact mail address, the reminder mail SHALL say that a reply to the mail does not arrive. With a contact mail address, its reply lines SHALL follow the requirement on the reply lines with a contact mail address in the capability `mail-delivery`.

#### Scenario: Reply by mail
- **WHEN** Adunata reminds a member whose language is German and the operator set no contact mail address, once with and once without the name of the ensemble
- **THEN** in both mails the HTML part holds "Answer with the button. A reply to this mail does not arrive.", in German "Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an." and the plain text part holds "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an."

#### Scenario: Reply by mail with a contact mail address
- **WHEN** Adunata reminds a member and the operator set a contact mail address
- **THEN** the HTML part holds "Answer with the button.", in German "Antworte über den Button.", the plain text part holds "Answer through the link.", in German "Antworte über den Link.", and neither part holds "A reply to this mail", in German "Eine Antwort auf diese Mail"

## REMOVED Requirements

### Requirement: Reminder mail with the name of the ensemble
**Reason**: The reply lines read the same with and without the name of the ensemble.
**Migration**: "Reply lines of the reminder mail" covers both cases.
