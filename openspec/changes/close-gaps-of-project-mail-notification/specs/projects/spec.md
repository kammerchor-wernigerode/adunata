## MODIFIED Requirements

### Requirement: Alert after saving the line-up
The alert SHALL read "Line-up saved. 2 joined and are not notified yet.", in German "Mitwirkende gespeichert. 2 kommen dazu und sind noch nicht benachrichtigt.", where the count is the added members who gained an invitation that is not notified, at one gathering or more, or "Line-up saved.", in German "Mitwirkende gespeichert.", without such a member. A member whose new invitations a mail of a project all notified SHALL not count. With removals it SHALL go on with "3 were removed.", in German "3 sind herausgenommen.", or "One was removed.", in German "Einer ist herausgenommen.".

#### Scenario: Save from the page of the project
- **WHEN** an organizer opened the page from the page of a project with an upcoming gathering, ticks two members and chooses "Save"
- **THEN** both members are in the line-up and at the gathering, not notified yet, and the page of the project opens with the focus on "Line-up saved. 2 joined and are not notified yet."

#### Scenario: Save without a gathering that gains a member
- **WHEN** an organizer adds a member to the line-up of a project without gatherings
- **THEN** the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save of members whom a mail notified everywhere
- **WHEN** a mail of Weihnachtsoratorium named its gatherings "Probe" and "Konzert" to Mia and Ben, who are not in the line-up, and an organizer ticks both on the page "Edit line-up" opened from the page of the project and chooses "Save"
- **THEN** both are notified at "Probe" and "Konzert", the answer of `POST /api/projects/{id}/line-up` holds the count 0 and the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save of a member whom a mail notified at only some gatherings
- **WHEN** a mail of Weihnachtsoratorium named "Probe" to Mia, "Generalprobe" then joined the project, and an organizer adds Mia and Ben to the line-up
- **THEN** Mia is notified at "Probe" and not notified at "Generalprobe", and the page opens with the focus on "Line-up saved. 2 joined and are not notified yet."

#### Scenario: Save with removals
- **WHEN** an organizer ticks two members, clears the ticks of three members of the line-up and chooses "Save"
- **THEN** the three members are out of the line-up and taken out at every gathering of the project that has not ended, and the page it was opened from opens with the focus on "Line-up saved. 2 joined and are not notified yet. 3 were removed."

#### Scenario: Save with only a removal
- **WHEN** an organizer clears the tick of one member of the line-up and chooses "Save"
- **THEN** the page it was opened from opens with the focus on "Line-up saved. One was removed."

### Requirement: Sending the invitation to a project
After "Send {count} invitations" the page of the project SHALL open with the success alert `invitations-sent`, such as "12 members invited.", in German "12 Mitglieder eingeladen.", which takes the focus through `data-arrival-focus`. When sending fails, the step "Check" SHALL stay with every tick and show the error alert "The invitations were not sent. Try again." in the region of the step. After a send every page of a project and of a gathering SHALL show the state after the send, also for a project that shares a gathering with this one.

#### Scenario: Sent
- **WHEN** an organizer sends the invitation to 2 chosen members
- **THEN** the client sends `POST /api/projects/{id}/invitations` with exactly those two `memberIds` and the page of the project opens with "2 members invited." in a success alert that has the focus

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 422 or 500
- **THEN** the step "Check" stays with every tick and shows "The invitations were not sent. Try again."

#### Scenario: Line-up of another project after a send
- **WHEN** Mia stands at "Konzert" through the line-up of Passion, not notified yet, an organizer opened the page of Mia in Passion, which shows "not notified yet" at "Konzert", then invites Mia to Weihnachtsoratorium, in which "Konzert" lies too, and opens the page of Mia in Passion again within the same session
- **THEN** the page shows "Konzert" without "not notified yet", and the client marked every cached query under `/api/projects` and `/api/gatherings` stale after the send

### Requirement: Outcome of removing from the line-up
When the period ends, Adunata SHALL take the member out of the line-up and open the page of the project with "{name} was removed from the line-up.", in German "{name} ist aus den Mitwirkenden genommen.", as an `Alert` of the kind success with `data-arrival-focus`. A failed removal SHALL show the text of `error-unexpected` as an `Alert` of the kind error in a region of its own with `role="alert"` that keeps to the reading width, like the region with `role="status"` above it, and the member SHALL stay in the line-up.

#### Scenario: Period ends
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün and waits ten seconds
- **THEN** Clara is out of the line-up and the page of the project opens with the focus on "Clara Grün was removed from the line-up."

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the page stays, shows the text of `error-unexpected` in its region with `role="alert"` and Clara stays in the line-up

#### Scenario: Width of the error of a removal
- **WHEN** the removal fails on a screen 1280 px wide
- **THEN** the region with `role="alert"` has the class `max-w-reading` and is no wider than the region with `role="status"`
