# Spec Delta

## ADDED Requirements

### Requirement: Last state on the response page
When the data of the response page fail to load again, the warning about the last state of `user-interface` SHALL stand above the first section. The same text SHALL stand below "Save response", in German "Antwort speichern", and below "Save decline", in German "Absage speichern", as an `Alert` of the kind warning without a button and without a live role, because the upper one is out of sight while somebody fills in the form.

#### Scenario: Reload fails during an answer
- **WHEN** a member has chosen Yes and entered a comment, the page loads again and the server does not answer
- **THEN** the choice and the comment stay, "Adunata did not answer. You see the last state." stands above the first section with "Try again" and below "Save response" without a button, and the focus stays in the comment

#### Scenario: Later load works
- **WHEN** a later load of the page works
- **THEN** both texts are gone and the choice and the comment stay

#### Scenario: Reload fails after a save
- **WHEN** a member saves a response and the page then fails to load again
- **THEN** the page shows the saved response, and the warning stands above the first section

### Requirement: Link that stops while the response page shows
When a reload of the response page answers that the link is not valid, the page of an invalid link SHALL open, also while the form holds input, because the response could not be saved any more.

#### Scenario: Link replaced during an answer
- **WHEN** a member has entered a comment, the page loads again and the server knows the link neither for a gathering nor for a project
- **THEN** the page shows "This link is not valid", in German "Dieser Link ist nicht gültig"

### Requirement: Mail from a row to a member who no longer stands at the gathering
When the server answers "Send invitation" or "Send cancellation" from a row of the overview with status 404, the overview SHALL load again behind the open question. The question SHALL read "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen.", without a link. When the row is gone as the question closes, the focus SHALL go to the main heading. When the gathering is gone too, the page for a missing record SHALL open.

#### Scenario: Member taken out meanwhile
- **WHEN** an organizer confirms "Send invitation" for the row of Clara, whom another organizer took out meanwhile, and the server answers with status 404
- **THEN** the question stays open with the text and without a link, and the row of Clara is gone behind it

#### Scenario: Back after the row is gone
- **WHEN** the organizer then presses "Back"
- **THEN** the question closes, the page shows no text about Clara and the main heading has the focus

#### Scenario: Gathering deleted meanwhile
- **WHEN** an organizer confirms "Send invitation" in a row and the gathering was deleted meanwhile
- **THEN** the page for a missing record opens and reads "Perhaps the gathering was deleted."

## MODIFIED Requirements

### Requirement: Taken out invitation for organizers
For an invitation that is taken out, the routes that save a response on the member's behalf, resend and revoke SHALL answer with status 404 and change nothing. The page of one invitation for it SHALL be the page for a missing record, as `user-interface` describes it.

#### Scenario: Save a response on the member's behalf
- **WHEN** an organizer saves a response for an invitation that is taken out
- **THEN** Adunata answers with status 404 and stores nothing

#### Scenario: Resend
- **WHEN** an organizer resends an invitation that is taken out
- **THEN** Adunata answers with status 404, the old link stays as it was and the outbox of mails holds no new mail

#### Scenario: Revoke
- **WHEN** an organizer revokes an invitation that is taken out
- **THEN** Adunata answers with status 404 and the old link still opens the page of a taken out link

#### Scenario: Page of the invitation
- **WHEN** an organizer opens the page of an invitation that is taken out
- **THEN** the page reads "Perhaps the member no longer stands at this gathering.", in German "Vielleicht steht das Mitglied nicht mehr an diesem Treffen.", with the link "To the gathering", in German "Zum Treffen"
