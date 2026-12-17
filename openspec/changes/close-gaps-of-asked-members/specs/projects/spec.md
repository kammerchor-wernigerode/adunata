## ADDED Requirements

### Requirement: State of the link in the reads of the line-up
The member of `GET /api/projects/{id}/line-up/{memberId}` SHALL carry the state of the link to the project as `link.state` with the value `active`, `revoked` or `expired`, and `link` SHALL be null for a member who never had a link. A link without a secret SHALL be `revoked`. A link with a secret SHALL be `expired` when it fails by "Expiry of a link to a project" at the moment of the read, and `active` otherwise.

#### Scenario: Link of a past project
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up/{memberId}` for an asked member with a link that was never revoked, the day after the last day of the last gathering of the project
- **THEN** the member carries `"state": "expired"` in `link` and the link opens the page of an invalid link

#### Scenario: Last day today
- **WHEN** the last day of the last gathering of the project is today
- **THEN** the member carries `"state": "active"` and the link opens the page of the project

#### Scenario: Cancelled last gathering
- **WHEN** the last gathering of the project by last day is cancelled and ends tomorrow, while every other gathering ended last week
- **THEN** the member carries `"state": "active"`

#### Scenario: Project without a gathering
- **WHEN** the project has no gathering and the member has a link that was never revoked
- **THEN** the member carries `"state": "active"`

#### Scenario: Revoked link of a past project
- **WHEN** the link of the member was revoked and the last gathering of the project ended yesterday
- **THEN** the member carries `"state": "revoked"`

### Requirement: Working link in the read of the line-up
Each member of `GET /api/projects/{id}/line-up` SHALL carry `linkActive`, which SHALL be true exactly when the state of the member's link is `active`.

#### Scenario: Flag of the line-up
- **WHEN** an organizer reads `GET /api/projects/{id}/line-up` while Clara has a working link, Ben a revoked link, Dora no link, and the project has a gathering that ends next month
- **THEN** Clara carries `"linkActive": true` and Ben and Dora carry `"linkActive": false`

### Requirement: Ending links in the status line of the page "Edit line-up"
While members whose link to the project is `active` are ticked for removal, the status line SHALL end with "{count} links to the project stop working", in German "{count} Links zum Projekt gelten nicht mehr", or "one link to the project stops working", in German "ein Link zum Projekt gilt nicht mehr". Without such a member the part SHALL be left out.

#### Scenario: Removals with links and acceptances
- **WHEN** an organizer clears the ticks of three members of the line-up who hold 4 acceptances at gatherings of the project that are neither cancelled nor ended, and two of them have a working link to the project
- **THEN** the status line reads "25 of 58 in the line-up, 3 are removed, 4 acceptances lapse, 2 links to the project stop working"

#### Scenario: One link
- **WHEN** an organizer clears the tick of one member of the line-up without acceptances whose link to the project works
- **THEN** the status line reads "25 of 58 in the line-up, one is removed, one link to the project stops working"

#### Scenario: Revoked link does not count
- **WHEN** an organizer clears the tick of one member of the line-up without acceptances whose link to the project was revoked
- **THEN** the status line reads "25 of 58 in the line-up, one is removed"

#### Scenario: Announcement
- **WHEN** an organizer clears the tick of one member of the line-up whose link works and waits 500 ms
- **THEN** the region with `role="status"` speaks the line ending with "one link to the project stops working"

## MODIFIED Requirements

### Requirement: Section "Link to the project" on the page of one member
For every member who is asked or in the line-up the page of the member SHALL show the section "Link to the project", in German "Link zum Projekt", with a heading `h2`. While the state of the link is `active` the section SHALL offer `invitation-revoke`. A revoked or expired link SHALL offer no `invitation-revoke`. A failed action SHALL show `error-unexpected` as an `Alert` of the kind error in a region with `role="alert"`.

#### Scenario: Member of the line-up who joined through the link
- **WHEN** an organizer opens the page of Clara, who joined the line-up by answering Yes through her link, whose mail of the project was sent and who has answered every gathering that takes responses
- **THEN** the section reads "link works, mail sent" and offers "Revoke link" and neither "Invite again" nor "Resend"

#### Scenario: Asked member of a past project
- **WHEN** an organizer opens the page of the asked member Mia, whose link was never revoked and whose mail of the project was sent, the day after the last day of the last gathering of the project
- **THEN** the section reads "link expired, mail sent" and offers neither "Revoke link" nor "Invite again" nor "Resend"

### Requirement: State of the link and mail in the section "Link to the project"
The section "Link to the project" SHALL show the state of the link as `invitation-link-active`, `invitation-link-revoked` or `invitation-link-expired`, "link expired", in German "Link abgelaufen", followed by the state of the newest mail of the project to this member as `invitation-mail-sent`, `invitation-mail-waiting` or `invitation-mail-failed`, joined as the page of one invitation joins them, such as "link works, mail sent", in German "Link gültig, Mail verschickt". A member without a mail of the project SHALL show only the state of the link.

#### Scenario: Revoked link
- **WHEN** an organizer opens the page of an asked member whose link was revoked
- **THEN** the section reads "link revoked" followed by the state of the newest mail and offers "Invite again" and no "Revoke link"

#### Scenario: Expired link
- **WHEN** an organizer opens the page of a member of the line-up whose link was never revoked and whose newest mail of the project failed, the day after the last day of the last gathering of the project
- **THEN** the section reads "link expired, mail failed", in German "Link abgelaufen, Mail gescheitert"

#### Scenario: Revoked link of a past project
- **WHEN** an organizer opens the page of an asked member whose link was revoked, the day after the last day of the last gathering of the project
- **THEN** the section reads "link revoked" followed by the state of the newest mail

### Requirement: Sentence about the link on the page of one member
While the state of the member's link to the project is `active`, "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr.", SHALL follow the sentences about acceptances and come before the sentences of "Gathering in a second project on the page of one member". A revoked or expired link SHALL leave the sentence out.

#### Scenario: Member with an active link
- **WHEN** Clara joined the line-up through her link to the project, which still works, and one acceptance would lapse
- **THEN** the section reads "Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses. The link to the project stops working then."

#### Scenario: Member with an expired link
- **WHEN** Clara joined the line-up through her link to the project, which was never revoked, and the last gathering of the project ended yesterday
- **THEN** the section "Line-up" reads "Clara Grün then stands at no upcoming gathering of the project." without "The link to the project stops working then."

### Requirement: Sending the invitation to a project
After "Send {count} invitations" the page of the project SHALL open with the success alert `invitations-sent`, such as "12 members invited.", in German "12 Mitglieder eingeladen.", which takes the focus through `data-arrival-focus`. When sending fails, the step "Check" SHALL stay with every tick and show the error alert "The invitations were not sent. Try again." in the region of the step. After a send, going back in the history from the page of the project SHALL show the step "Choice" without the ticks of the members just invited, so "Continue" and "Send" cannot mail them again.

#### Scenario: Sent
- **WHEN** an organizer sends the invitation to 2 chosen members
- **THEN** the client sends `POST /api/projects/{id}/invitations` with exactly those two `memberIds` and the page of the project opens with "2 members invited." in a success alert that has the focus

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 422 or 500
- **THEN** the step "Check" stays with every tick and shows "The invitations were not sent. Try again."

#### Scenario: Back after a send
- **WHEN** an organizer ticks Mia and Ben, presses "Continue", sends the invitation and then goes back in the browser from the page of the project
- **THEN** the step "Choice" opens with neither Mia nor Ben ticked and the outbox holds one mail of the project to each of them, not two

#### Scenario: Back after "Invite again"
- **WHEN** an organizer presses "Invite again" in the section "Asked", sends the invitation to the two active asked members and then goes back in the browser from the page of the project
- **THEN** the step "Choice" opens with no member ticked

### Requirement: Preselection on the selection for a project
A preselection SHALL never tick a member who is asked or in the line-up. When it skipped asked members, the status line SHALL add after the sentence of the applied members "{skipped} asked members stay unticked.", in German "{skipped} angefragte Mitglieder bleiben ohne Häkchen.", and for one "One asked member stays unticked.", in German "Ein angefragtes Mitglied bleibt ohne Häkchen." The count SHALL use the same list of asked members as the ticks of the preselection, also when the asked members load again while the preselection reads its members.

#### Scenario: All active members with asked members
- **WHEN** an organizer applies "All active members (5)" while 1 of the 5 is in the line-up and 2 are asked
- **THEN** the 2 other members are ticked and the status line reads "2 applied. 2 asked members stay unticked." followed by the count of selected members

#### Scenario: One asked member
- **WHEN** an organizer applies the invitees of a gathering, one of whom is asked
- **THEN** the status line contains "One asked member stays unticked."

#### Scenario: Asked members load again during a preselection
- **WHEN** an organizer applies the invitees of a gathering, Ben and Mia, while Mia is asked, and before the invitees arrive the list of asked members loads again with Mia and Ben asked
- **THEN** neither Ben nor Mia is ticked and the status line contains "2 asked members stay unticked."

### Requirement: Open and folded section "Asked" on the page of a project
The section SHALL be open when the page opens while the line-up is empty and folded when the page opens while the line-up has a member. While the line-up fails to load the section SHALL stay folded. Once the line-up has loaded empty, also after a failed first load and "Try again", the section SHALL open, unless the organizer opened or folded it by hand before. Once open this way, it SHALL stay open when the line-up gains a member later. Open, it SHALL show the sentence "Asked members receive no reminder.", in German "Angefragte bekommen keine Erinnerung.", then the button "Invite again", in German "Erneut einladen", with the variant `outline`, then the list of asked members.

#### Scenario: Folded beside a line-up
- **WHEN** an organizer opens the page of a project whose line-up holds 5 members and which has 18 asked members
- **THEN** the section after "Line-up" shows the trigger "Asked (18)" with `aria-expanded="false"`, and pressing it shows "Asked members receive no reminder.", the button "Invite again" and 18 names

#### Scenario: Open with an empty line-up
- **WHEN** an organizer opens the page of a project with an empty line-up and one asked member
- **THEN** the trigger reads "Asked (1)" with `aria-expanded="true"` and the name of the asked member is visible

#### Scenario: Folded while the line-up fails to load
- **WHEN** the server answers the line-up with status 500 and the project has 18 active asked members and a gathering that takes responses
- **THEN** the trigger "Asked (18)" has `aria-expanded="false"`, and pressing it shows the 18 names and the button "Invite again"

#### Scenario: Opens after "Try again" brings an empty line-up
- **WHEN** the server first answers the line-up with status 500 and, after "Try again" in the section "Line-up", with an empty line-up, and the project has one asked member
- **THEN** the trigger "Asked (1)" first has `aria-expanded="false"` and then `aria-expanded="true"` with the name of the asked member visible

#### Scenario: Choice by hand stays
- **WHEN** the line-up fails to load, the organizer opens the section "Asked" by hand and folds it again, and "Try again" then brings an empty line-up
- **THEN** the trigger keeps `aria-expanded="false"`

#### Scenario: Stays open when the line-up gains a member
- **WHEN** the section "Asked" is open because the line-up loaded empty, and the line-up loads again with one member
- **THEN** the trigger keeps `aria-expanded="true"`

### Requirement: Error of the section "Asked" on the page of a project
When the asked members cannot load while the line-up and the sections load, the page SHALL show the section "Asked" with the heading `h2` "Asked", in German "Angefragt", without a count and without a trigger, and below it `error-unexpected` with a button "Try again" that loads them again, as the section "Line-up" shows its error. When the asked members cannot load while the section "Line-up" shows its error, because the line-up or the sections cannot load, the page SHALL show one alert with one "Try again" in the section "Line-up", SHALL leave the section "Asked" out, and "Try again" SHALL load the failed lists and the asked members again.

#### Scenario: Asked members fail to load
- **WHEN** the server answers the list of asked members with status 500 and then, after "Try again", with the asked member Mia Zander
- **THEN** the section "Asked" first shows the heading "Asked" and below it "Something went wrong. Try again." with the button "Try again", and then the trigger "Asked (1)" and the name "Mia Zander"

#### Scenario: Asked members and line-up fail to load
- **WHEN** the server answers the list of asked members and the line-up with status 500 and then, after "Try again", with one asked member and an empty line-up
- **THEN** the page first shows exactly one "Something went wrong. Try again." and one button "Try again", both in the section "Line-up", and no heading "Asked", and then the empty line-up and the open trigger "Asked (1)"

#### Scenario: Asked members and sections fail to load
- **WHEN** the line-up loads and the server answers the list of asked members and the sections with status 500
- **THEN** the page shows exactly one "Something went wrong. Try again." and one button "Try again", both in the section "Line-up", and no heading "Asked"

### Requirement: Missing or failed "Add to the line-up"
For an inactive asked member "Add to the line-up" and its sentence SHALL be missing. A failed action SHALL show `error-unexpected` in a region with `role="alert"`. When the member does not stand in the line-up afterwards, such as a member who became inactive meanwhile, the action counts as failed. After the action the page SHALL read the member again on every path, also when the check whether the member stands in the line-up fails or throws, so the page shows the view the member has then. Until that read ends, "Add to the line-up" and "Stop asking" SHALL stay disabled.

#### Scenario: Inactive asked member
- **WHEN** an organizer opens the page of an inactive asked member
- **THEN** the section "Line-up" offers "Stop asking" and no "Add to the line-up"

#### Scenario: Member turned inactive meanwhile
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, who turned inactive after the page opened
- **THEN** the page shows "Something went wrong. Try again." in its region with `role="alert"` and no notice "Mia Zander is in the line-up now."

#### Scenario: Check after the save fails
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, answers the first read of the member afterwards with status 500 and the next read with Mia in the line-up
- **THEN** the page shows "Something went wrong. Try again." in its region with `role="alert"` and then "in the line-up" below the heading and the section "Line-up" of a member of the line-up, without a reload

#### Scenario: Check after the save throws
- **WHEN** the first read of the member after the save fails with a network error and the next read returns Mia in the line-up
- **THEN** the page shows "Something went wrong. Try again." and then the view of a member of the line-up, without a reload

#### Scenario: Buttons disabled while the member is read again
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action has not ended yet
- **THEN** "Add to the line-up" and "Stop asking" are disabled

### Requirement: Size of the section "Asked"
A name of 100 characters in the section "Asked" SHALL break inside its row through `min-w-0` and `wrap-anywhere` and never be cut. At 320 px and at 390 px with text at 200 %, folded and open, with 0, 1, 18 and 60 asked members, the page of the project SHALL scroll only vertically. With 1, 18 and 60 asked members one row SHALL hold the longest content, an active asked member with a last name of 100 characters, stored declines and a failed newest mail of the project.

#### Scenario: Long name at enlarged text
- **WHEN** the section "Asked" is open with an asked member whose last name has 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Sixty asked members on a narrow screen
- **WHEN** an organizer opens the page of a project with 60 asked members at 320 px, first with the section "Asked" folded and then open
- **THEN** in both states the page has no horizontal scrollbar

#### Scenario: One and eighteen asked members with the longest row
- **WHEN** an organizer opens the page of a project with 1 and then with 18 asked members, one of them active with a last name of 100 characters, 2 stored declines and a failed newest mail of the project, at 320 px and at 390 px with text at 200 %, folded and open
- **THEN** the row shows the whole name, "declines 2 gatherings" and "mail failed", and the page has no horizontal scrollbar in any of these states

#### Scenario: No asked member
- **WHEN** an organizer opens the page of a project without an asked member at 320 px and at 390 px with text at 200 %
- **THEN** the page has no trigger "Asked" and no horizontal scrollbar
