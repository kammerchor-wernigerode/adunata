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
- **THEN** the step "Check" stays with every tick and shows the error alert "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}."

#### Scenario: Gathering cancelled meanwhile
- **WHEN** another organizer cancelled the gathering after the step "Check" opened and an organizer presses "Send {count} invitations"
- **THEN** the step "Check" stays with every tick and shows the error alert "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt."

#### Scenario: Gathering joined a project meanwhile
- **WHEN** the server answers the invitation with status 422 and the code `inProject`
- **THEN** the step "Check" stays with every tick and shows "This gathering belongs to a project now. Invite members through the project.", in German "Dieses Treffen gehört jetzt zu einem Projekt. Lade Mitglieder über das Projekt ein."

### Requirement: Failed send of an invitation after a jump
When a send of invitations fails, the step "Check" of the invitation to that gathering or project SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert, or "The invitations were not sent. Try again." without an answer of the server, and "Send {count} invitations" enabled while its ticks are those of the failed send or those that the organizer changed them to while it ran, also when another page was open at the moment the server answered.

#### Scenario: Failure after coming back
- **WHEN** an organizer jumps from the step "Check" to another invitation and back during a send and the server then answers with status 500
- **THEN** the step "Check" shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Failure while another page is open
- **WHEN** an organizer jumps from the step "Check" to another invitation during a send, the server answers with status 500 and the organizer then jumps back
- **THEN** the other invitation shows no alert, and the step "Check" of the first one shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Send invitation" enabled

#### Scenario: Changed ticks during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, ticks one more member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the button to send enabled

#### Scenario: Selection begun anew during a send that fails
- **WHEN** an organizer goes back with the browser during a send to a gathering or a project, removes every tick, leaves the page, opens the invitation again, ticks another member and presses "Continue", and the server then answers with status 500
- **THEN** the step "Check" shows "Send invitation" enabled and no error alert
