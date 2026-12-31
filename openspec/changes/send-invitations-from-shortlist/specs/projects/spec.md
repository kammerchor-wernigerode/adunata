# Spec Delta

## ADDED Requirements

### Requirement: Route that sends invitations from the shortlist
`POST /api/projects/{id}/shortlist/invitations` SHALL take `memberIds` and invite, in one transaction, those of them who are on the shortlist when the request takes effect. For them it SHALL do what `POST /api/projects/{id}/invitations` does, with the same mail. It SHALL leave every other member as it is.

#### Scenario: Send to the shortlist
- **WHEN** a project with an upcoming gathering that takes responses shortlists Mia and Ben and an organizer sends the request with both ids
- **THEN** the answer has status 201 and the count 2, the outbox holds one first mail of the project for each, both are asked and the shortlist is empty

#### Scenario: Member added meanwhile
- **WHEN** another organizer shortlists Pia after the dialog named Mia and Ben, and the request holds the ids of Mia and Ben
- **THEN** Mia and Ben are asked, and Pia gets no mail and stays on the shortlist

#### Scenario: Other route unchanged
- **WHEN** an organizer sends `POST /api/projects/{id}/invitations` for a member who is not on the shortlist
- **THEN** the member is asked and gets the mail as before

### Requirement: Members whom a send from the shortlist skips
A send from the shortlist SHALL skip without a refusal each named member who is no longer shortlisted, who is inactive or for whom the mail would name no gathering. A skipped member SHALL get no mail and SHALL keep the state and the link the member has. The count of the answer SHALL hold only the invited members.

#### Scenario: Taken out, asked or in the line-up meanwhile
- **WHEN** the dialog named Mia, Ben, Clara and Pia, other organizers then took Ben off the shortlist, invited Clara and put Pia into the line-up, and the request holds all four ids
- **THEN** the answer counts 1, only Mia gets a mail through this request, Ben is not asked, the link in the mail of Clara still works and Pia stays in the line-up

#### Scenario: Inactive or taken off every gathering
- **WHEN** the request names a shortlisted inactive member and a shortlisted member whom an organizer took off by hand at every gathering the mail would name
- **THEN** the answer counts 0, no mail is queued and both stay on the shortlist

#### Scenario: Two sends at the same moment
- **WHEN** two organizers send the invitations to the shortlisted Mia at the same moment
- **THEN** one answer counts 1 and the other 0, and the outbox holds one mail for Mia, whose link works

#### Scenario: Send and removal at the same moment
- **WHEN** one organizer sends the invitation to the shortlisted Mia while another takes her off the shortlist
- **THEN** either Mia is asked with one mail, or she is not asked and has no mail, and in both cases she is off the shortlist

### Requirement: Refusals of a send from the shortlist
`POST /api/projects/{id}/shortlist/invitations` SHALL answer 401 without an organizer session, 404 for an unknown project, 422 with the field `memberIds` and the code `required` without a member and 422 with the field `project` and the code `noOpenGathering` when no gathering of the project takes responses. It SHALL then change nothing.

#### Scenario: No organizer session
- **WHEN** a request without a valid organizer session names a shortlisted member, also one that carries the secret of a personal link
- **THEN** Adunata answers with status 401, the member stays on the shortlist and no mail is queued

#### Scenario: Unknown project
- **WHEN** an organizer sends the request for a project id that no project has
- **THEN** Adunata answers with status 404

#### Scenario: No member named
- **WHEN** an organizer sends the request with empty or missing `memberIds` for a project that shortlists Mia
- **THEN** Adunata answers with status 422 and the code `required`, and Mia stays on the shortlist

#### Scenario: No gathering takes responses
- **WHEN** the only gathering of the project was cancelled after the dialog opened and the request names the shortlisted Mia
- **THEN** Adunata answers with status 422 and the code `noOpenGathering`, Mia stays on the shortlist and no mail is queued

### Requirement: Button "Send invitations" in the section "Shortlisted"
The box of the section "Shortlisted" SHALL offer "Send invitations ({count})", in German "Einladungen senden ({count})", with the variant `outline`. It SHALL stand to the right of "Not invited yet". On a page so narrow that its sections run edge to edge it SHALL always stand below that text. On a wider page it SHALL stand below it only when both do not fit side by side. `{count}` SHALL be part of the accessible name.

#### Scenario: Wide and narrow
- **WHEN** a project with an upcoming gathering that takes responses shortlists 21 active members and its page is shown at 1280 px and at 390 px
- **THEN** "Send invitations (21)" stands to the right of "Not invited yet" at 1280 px and below it at 390 px, above the names both times

#### Scenario: Primary button of the page
- **WHEN** an organizer opens that page
- **THEN** "Shortlist members" is still the only button of the page with the variant `primary`

### Requirement: Recipients of the send from the shortlist
The recipients SHALL be the shortlisted members who are active and not taken off every gathering. The number in the button SHALL count only them, also while the button is disabled. Without a recipient the button and its reason SHALL be missing.

#### Scenario: Members without a mail
- **WHEN** a project shortlists 5 members, one of them inactive and another one taken off every gathering
- **THEN** the heading reads "Shortlisted (5)" and the button "Send invitations (3)"

#### Scenario: No recipient
- **WHEN** a project shortlists only inactive members and members taken off every gathering
- **THEN** the box shows "Not invited yet" and the names without a button "Send invitations"

### Requirement: Button "Send invitations" without an open gathering
Without a gathering of the project that takes responses the button SHALL have `aria-disabled="true"`, SHALL stay focusable, SHALL open nothing when pressed and SHALL have the sentence "Create an upcoming gathering first.", in German "Lege zuerst ein kommendes Treffen an.", below it as its `aria-describedby`.

#### Scenario: Project without a gathering
- **WHEN** a project without a gathering shortlists 21 active members and an organizer presses "Send invitations (21)"
- **THEN** no dialog opens, and the button has `aria-disabled="true"` and "Create an upcoming gathering first." below it as its description

#### Scenario: Only a begun gathering
- **WHEN** the only gathering of the project has begun
- **THEN** the button is disabled with the same sentence

### Requirement: Button "Send invitations" without the gatherings
While the gatherings of the project have not loaded or cannot load, the button SHALL be missing, because the page then knows neither their number nor whether one takes responses.

#### Scenario: Gatherings fail
- **WHEN** the server answers the gatherings of a project that shortlists 3 active members with status 500 and then, after "Try again" in the section "Gatherings", with an upcoming gathering that takes responses
- **THEN** the box first shows the 3 names without the button and then "Send invitations (3)"

### Requirement: Dialog "Send invitations?"
The button SHALL open a `Dialog` titled "Send invitations?", in German "Einladungen senden?", with "{count} members receive an invitation to the project {name} with {gatherings} gatherings by mail.", in German "{count} Mitglieder bekommen per Mail eine Einladung zum Projekt {name} mit {gatherings} Treffen.". `{gatherings}` SHALL count the gatherings neither cancelled nor ended. It SHALL offer "Back", in German "Zurück", and "Send invitations", in German "Einladungen senden".

#### Scenario: Several members and gatherings
- **WHEN** an organizer presses "Send invitations (4)" on the page of Weihnachtsoratorium, which has 4 upcoming gatherings, a past and a cancelled one
- **THEN** the dialog reads "4 members receive an invitation to the project Weihnachtsoratorium with 4 gatherings by mail." and no request goes out

#### Scenario: One member and one gathering
- **WHEN** the dialog opens with one recipient for a project with one upcoming gathering
- **THEN** it reads "One member receives an invitation to the project Weihnachtsoratorium with one gathering by mail.", in German "Ein Mitglied bekommt per Mail eine Einladung zum Projekt Weihnachtsoratorium mit einem Treffen."

#### Scenario: One member and several gatherings
- **WHEN** the dialog opens with one recipient for a project with 4 upcoming gatherings
- **THEN** it reads "One member receives an invitation to the project Weihnachtsoratorium with 4 gatherings by mail.", in German "Ein Mitglied bekommt per Mail eine Einladung zum Projekt Weihnachtsoratorium mit 4 Treffen."

### Requirement: Names in the dialog "Send invitations?"
The dialog SHALL name the recipients as "Names in the dialog "Remind the line-up?"" describes. While it is open its text and its names SHALL stay those it opened with, and each send from it SHALL name exactly these members to the server.

#### Scenario: Twelve and thirteen recipients
- **WHEN** the dialog opens with 12 recipients, and another time with 13
- **THEN** with 12 the names stand as text joined by commas and "and", in German "und", and with 13 "Show names", in German "Namen zeigen", reveals them

#### Scenario: Shortlist changes behind the dialog
- **WHEN** the dialog names Mia and Ben, the page loads the shortlist again with Pia added and the organizer presses "Send invitations"
- **THEN** the dialog still names Mia and Ben, and the request holds exactly their ids

### Requirement: Focus and closing of the dialog "Send invitations?"
The dialog SHALL place the focus and close as the dialog "Remind the line-up?" does, before, during and after a failed send, with "Send invitations" in place of "Send reminders". When the page no longer offers the button, a dialog that closes without a send SHALL put the focus on the main heading of the page. The focus SHALL also move there when the button has the focus and the page stops offering it. A button that only becomes disabled SHALL keep the focus.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Send invitations ({count})" and no request goes out

#### Scenario: Close attempt during the send
- **WHEN** an organizer presses "Send invitations" in the dialog and then Escape before the server answers
- **THEN** the dialog stays open, and "Back" and "Send invitations" are disabled

#### Scenario: Button with the focus goes
- **WHEN** the focus is on "Send invitations (2)" and the page reads its data again after another organizer invited both members
- **THEN** the page offers no button "Send invitations" and the main heading has the focus

#### Scenario: Button with the focus becomes disabled
- **WHEN** the focus is on "Send invitations (2)" and the page reads its data again after the only gathering was cancelled
- **THEN** the button has `aria-disabled="true"` and still has the focus

### Requirement: Notice after a send from the shortlist
After a successful send the dialog SHALL close and the page SHALL show the alert `invitations-sent` with the count of the server, such as "4 members invited.", in German "4 Mitglieder eingeladen.", at the place and in the form of "Notice after reminding the line-up". It SHALL take the focus. The sections "Shortlisted" and "Asked" SHALL then show the state after the send.

#### Scenario: Sent
- **WHEN** a project shortlists 4 active members and an inactive one, and an organizer sends the 4 invitations
- **THEN** the dialog closes, "4 members invited." holds the focus, the section reads "Shortlisted (1)" without the button, and the trigger reads "Asked (4)"

#### Scenario: Nobody left
- **WHEN** another organizer sent the same invitations after the dialog opened and the organizer confirms
- **THEN** the dialog closes, no further mail is queued and "Nobody new to invite.", in German "Niemand Neues einzuladen.", holds the focus

### Requirement: Failed send from the shortlist
When a send fails, the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. An unknown project SHALL give "This project no longer exists.". A send that Adunata refuses or that fails before it is stored SHALL change nothing.

#### Scenario: Server fails
- **WHEN** the server answers the send with status 500 and an identifier
- **THEN** the dialog stays open with its names and "Adunata could not do this. If it happens again, tell the operator the error {id}."

#### Scenario: Database fails in the middle
- **WHEN** the database fails after the first of two mails is queued
- **THEN** both members stay on the shortlist, nobody is asked and the outbox holds no new mail

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open and shows "This project no longer exists."

### Requirement: Reading the page again after a failed send from the shortlist
After a failed send, unless the project is gone or the session ended, the page SHALL read its data again. The dialog SHALL stay open with its error, also when the page then no longer offers the button or shows no box.

#### Scenario: Lost answer of a send that took effect
- **WHEN** a project shortlists Mia and Ben, the server invites both, the answer is lost and the page has read its data again
- **THEN** the dialog still shows "Adunata did not answer. Try again in a moment.", and behind it the section reads "Shortlisted (0)" and the trigger "Asked (2)"

#### Scenario: Closing after the lost answer
- **WHEN** the organizer then presses "Back"
- **THEN** the dialog closes, the page offers no button "Send invitations" and the main heading has the focus

#### Scenario: Second press after the lost answer
- **WHEN** the organizer presses "Send invitations" in that dialog once more instead
- **THEN** no further mail is queued, the links of the first mails still work and "Nobody new to invite." holds the focus

#### Scenario: Lost request
- **WHEN** the request never reached the server
- **THEN** the dialog shows the same error, both members are still under "Shortlisted (2)" and a second press invites them

### Requirement: Size of the send from the shortlist
At 320 px and at 390 px with text at 200 % the button, its reason, the mark of a member and the dialog SHALL be visible as a whole and the page SHALL scroll only vertically.

#### Scenario: Long name of the project
- **WHEN** the project has a name of 100 characters without spaces and the dialog opens at 320 px
- **THEN** the whole name is visible and the dialog scrolls only vertically

## MODIFIED Requirements

### Requirement: Routes of the shortlist
`GET /api/projects/{id}/shortlist` SHALL list the members on the shortlist by last name, then first name, each with `memberId`, `firstName`, `lastName`, `sectionId`, `active` and `takenOffEverywhere`. `POST /api/projects/{id}/shortlist` SHALL take the added members as `memberIds` and the removed ones as `removedMemberIds` and answer with status 204. Both SHALL need an organizer session. `takenOffEverywhere` SHALL be true when the project has a gathering that is neither cancelled nor ended and an organizer took the member off each of these by hand.

#### Scenario: Read the shortlist
- **WHEN** an organizer reads the shortlist of a project that holds the active Mia Zander and the inactive Ben Adler
- **THEN** the answer lists Ben with `"active": false` and then Mia with `"active": true`

#### Scenario: Member taken off every gathering
- **WHEN** a project has two upcoming gatherings and a past one, and an organizer took Mia off both upcoming ones and Ben off one of them by hand
- **THEN** the answer holds `"takenOffEverywhere": true` for Mia and `false` for Ben

#### Scenario: New gathering after the member was taken off
- **WHEN** an organizer then creates another upcoming gathering in the project
- **THEN** the answer holds `"takenOffEverywhere": false` for Mia

#### Scenario: No gathering that a mail would name
- **WHEN** an organizer reads the shortlist of a project without a gathering, and another time of a project whose only gathering, which Mia was taken off, is cancelled
- **THEN** the answer holds `"takenOffEverywhere": false` for every member

#### Scenario: No organizer session
- **WHEN** a request without a valid organizer session reads or changes the shortlist, also one that carries the secret of a personal link
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or changes the shortlist of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Members in the section "Shortlisted"
With shortlisted members the section SHALL show a box with the text "Not invited yet", in German "Noch nicht eingeladen", and below it the names in the groups, the headings and the order that "Members in the section "Line-up"" describes. A name SHALL be text and no link. An inactive member SHALL show "Inactive", in German "Inaktiv", after the name. A member with `takenOffEverywhere` SHALL show "taken off every gathering", in German "von allen Treffen genommen", muted after the name. A member with both SHALL show both, joined by a comma.

#### Scenario: Names by section
- **WHEN** the shortlist holds 2 members of "Soprano", 1 of "Alto" and 1 without a section
- **THEN** the box shows "Not invited yet", then "Soprano (2)", "Alto (1)" and "No section (1)" as `h3` in the order of the sections, each followed by its names sorted by last name, and no name is a link

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the shortlist holds 5 members
- **THEN** the box shows the 5 names as one list without `h3`

#### Scenario: Inactive member
- **WHEN** the shortlist holds the inactive Ben Adler
- **THEN** his entry reads "Ben Adler" followed by "Inactive"

#### Scenario: Member taken off every gathering
- **WHEN** the shortlist holds the active Mia Zander, whom an organizer took off every upcoming gathering of the project
- **THEN** her entry reads "Mia Zander" followed by "taken off every gathering"

#### Scenario: Inactive member taken off every gathering
- **WHEN** Mia Zander is also inactive
- **THEN** her entry reads "Mia Zander" followed by "Inactive, taken off every gathering"
