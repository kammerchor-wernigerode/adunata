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

### Requirement: Resend for a member who no longer stands at the gathering
When the server answers a resend from a row of the overview with status 404, the overview SHALL load again and "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen.", SHALL stand above its list without a link, as an `Alert` of the kind error in a region with `role="alert"`. When the row is gone, the focus SHALL lie on the line with the count and not on the body of the page.

#### Scenario: Member taken out meanwhile
- **WHEN** an organizer presses "Resend" in the row of Clara, whom another organizer took out meanwhile, the server answers with status 404 and the overview loads without Clara
- **THEN** the text stands above the list without a link, the row of Clara is gone and the line with the count has the focus

### Requirement: End of the text about a member who no longer stands at the gathering
The text SHALL leave once a later load shows the member in the list again.

#### Scenario: Member invited again
- **WHEN** the text about Clara stands above the list, another organizer invites Clara again and the overview loads
- **THEN** Clara stands in the list and the text is gone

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

### Requirement: Outcome of resending from the overview
After the server accepts a resend from a row of the overview, the notice "mail failed", in German "Mail gescheitert", and the button SHALL disappear until the overview has loaded again, also when the row leaves the list through a filter and returns. From then on the loaded row SHALL decide whether it shows the button. If the server refuses or fails, the button SHALL stay and an error alert SHALL name the failure, except after a status 404, which "Resend for a member who no longer stands at the gathering" describes. The alert SHALL disappear once the row no longer offers the button.

#### Scenario: Resend accepted
- **WHEN** an organizer resends an invitation or a cancellation and the server accepts
- **THEN** the button "Resend", in German "Neu senden", disappears from that row and the page loads the overview again

#### Scenario: Overview does not load after a resend
- **WHEN** the server accepts a resend and the overview then fails to load because of the network
- **THEN** the row shows no button "Resend", in German "Neu senden", until the overview has loaded again, also after a search that hid the row, and shows it then if the mail failed

#### Scenario: Action gone after a failure
- **WHEN** a resend of a cancellation to a member with a revoked link failed and the overview then loads with the mail waiting
- **THEN** the row shows "link revoked", in German "Link widerrufen", without the button and without an error alert

#### Scenario: Resend refused
- **WHEN** an organizer resends an invitation or a cancellation and the server refuses
- **THEN** the button stays and the row shows an error alert

#### Scenario: Closed gathering
- **WHEN** the gathering has ended and a member's mail failed
- **THEN** the row shows the sign of a warning with the notice and no button "Resend", in German "Neu senden"
