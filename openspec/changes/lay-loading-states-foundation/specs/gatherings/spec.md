# Spec Delta

## ADDED Requirements

### Requirement: Areas of the page of a gathering
The gathering SHALL be critical for its page. The responses and the invitations SHALL each be an area of their own. As soon as the gathering is there, its head SHALL stand complete, and so SHALL the heading of the section of the invitations, "Cancel gathering", in German "Treffen absagen", where the gathering offers it, and the heading and the button of "Delete gathering", in German "Treffen löschen". Every control of the page SHALL stay.

#### Scenario: Only the gathering is there
- **WHEN** an open gathering without a project has loaded and neither its responses nor its invitations have an answer after 1 second
- **THEN** the page shows the head with "Edit gathering", in German "Treffen bearbeiten", the skeleton of the responses, the heading "Invitations", in German "Einladungen", with a skeleton below it and an enabled "Cancel gathering", and the heading "Delete gathering" with its enabled button

#### Scenario: Gathering in a project
- **WHEN** an open gathering in a project has loaded and nothing else has an answer after 1 second
- **THEN** the section reads "At this gathering", in German "An diesem Treffen", and shows a skeleton and an enabled "Cancel gathering"

### Requirement: Skeleton of the responses
The skeleton of the responses SHALL show, in this order, the card of the summary, the staffing if the ensemble has sections, the search field in its real width, the filters, the sorting and rows at least down to the lower edge of the window.

#### Scenario: Order of the parts
- **WHEN** the device knows from the last load that the ensemble has sections and the responses are missing after 1 second at 1280 px and at 390 px
- **THEN** the parts stand in this order and the section of the invitations begins below the lower edge of the window

### Requirement: Skeleton of the page of a gathering
While the gathering itself is missing after 1 second, the page SHALL show a skeleton of the head and of the responses. The sections of the invitations and of the deletion SHALL not show yet, because their headings and buttons depend on the gathering. The browser tab SHALL show the name in the header alone.

#### Scenario: Head is missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the main area shows the skeleton of the head and of the responses, and neither "Invitations" nor "Delete gathering"

### Requirement: Failure of the responses of a gathering
When the responses fail, a card with the heading "Responses", in German "Rückmeldungen", SHALL hold the failure in their place. After a retry that works the focus SHALL go to the heading of the summary, or to the main heading of the page when an open gathering has no invitation.

#### Scenario: Overview answers with an error
- **WHEN** the server answers the request for the overview with status 500, and once more when the request gets no answer
- **THEN** the head, the invitations and "Delete gathering" stay usable and the card "Responses" shows the failure with "Try again"

#### Scenario: Responses load again
- **WHEN** the organizer presses "Try again" in that card and the overview loads
- **THEN** the responses show and the heading such as "18 of 24 have answered", in German "18 von 24 haben geantwortet", has the focus

### Requirement: Failure of the invitations of a gathering
The section of the invitations SHALL find out from its own data, not from the responses, whether anybody is invited. When its data fail, the failure SHALL stand below its heading. Neither area SHALL show a failure because the other one failed.

#### Scenario: Only the responses fail
- **WHEN** the responses of an open gathering without a project fail and its invitations load without an entry
- **THEN** the section reads "Nobody invited yet", in German "Noch niemand eingeladen", with "Invite members", in German "Mitglieder einladen"

#### Scenario: Only the invitations fail
- **WHEN** the request for the invitations fails and the responses load
- **THEN** the responses show, and the section "Invitations" shows the failure and "Cancel gathering"

#### Scenario: Both fail
- **WHEN** the responses and the invitations fail
- **THEN** each area shows its own failure, and "Try again" in one of them loads only its data

#### Scenario: Data that the gathering does not need
- **WHEN** the list of members fails on the page of a gathering in a project
- **THEN** the section "At this gathering" shows no failure

### Requirement: Deletion while the responses are missing
While the responses load, a bar SHALL stand for the sentence of consequence. The question, and after a failure of the responses also the section, SHALL say "Everyone who has a mail about it is informed by mail. All responses are lost.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert. Alle Rückmeldungen gehen verloren." For a cancelled or ended gathering they SHALL say only "All responses are lost.", in German "Alle Rückmeldungen gehen verloren."

#### Scenario: Delete while the responses load
- **WHEN** an organizer presses "Delete gathering" on an open gathering whose responses have no answer after 1 second
- **THEN** a bar stands above the button, the question opens with both sentences as its description, and its confirmation deletes the gathering

#### Scenario: Delete after the responses failed
- **WHEN** the responses of an open gathering failed
- **THEN** the section shows both sentences above the enabled button and no failure of its own

#### Scenario: Cancelled gathering
- **WHEN** the responses of a cancelled gathering, and once more of an ended one, failed
- **THEN** the section shows only "All responses are lost."

### Requirement: No failure after deleting a gathering
From the success of the deletion of a gathering until the gathering list opens, no area of the page SHALL newly show a failure.

#### Scenario: Responses answer after the deletion
- **WHEN** an organizer deletes a gathering whose responses still load, the deletion succeeds, the responses then answer with status 404 and the gathering list has no answer yet
- **THEN** the page shows no failure, and the gathering list opens once it has loaded

#### Scenario: Members or sections fail after the deletion
- **WHEN** an organizer deletes a gathering while the members, or in a project the sections, still load, the deletion succeeds and that request then fails before the gathering list has its answer
- **THEN** the section of the invitations keeps its skeleton and the page shows no failure

#### Scenario: Responses are gone while the deletion shows its sign
- **WHEN** the button of the deletion has just begun to show that it runs, the responses answer with status 404 and the deletion succeeds before that sign has stood for its shortest time
- **THEN** the page shows no failure until the gathering list opens

### Requirement: Projects that fail to load in the form of a gathering
When the list of projects fails to load and the form does not show it yet, the form of a gathering SHALL stay with its input and SHALL show the field "Projects", in German "Projekte", with "Adunata did not answer. Try again in a moment." and "Try again" in place of its checkboxes and its preview. "Try again" SHALL load only the list. Once it has loaded, the checkboxes SHALL show and the name of the field SHALL have the focus. While a save runs, "Try again" SHALL be disabled.

#### Scenario: List of projects fails once
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the list of projects fails, the organizer enters the title "Probe" and presses "Try again", and the list loads
- **THEN** the field "Projects" shows with Sommer ticked, its name has the focus and "Probe" is still the title

#### Scenario: Notice in two groups
- **WHEN** the list of projects fails on the form of a new gathering at 1280 px
- **THEN** the field "Projects" with the notice stands right of "Title" in the same card, and "Try again" comes before "Title" in the order of the focus

### Requirement: Older list without the project of origin
When the client holds an older list that lacks the project the form was opened from and that list fails to load again as the form opens, the form SHALL show the notice of "Projects that fail to load in the form of a gathering" in place of that list. Such a list SHALL count neither as the first list of projects nor as a usable one.

#### Scenario: Older list lacks the project of origin
- **WHEN** the client holds an older list of projects without Sommer, an organizer opens the form of a new gathering from the page of Sommer, the list fails to load again and the organizer presses "Save"
- **THEN** the field "Projects" shows "Try again", nothing is saved, and Sommer is ticked once the list has loaded

### Requirement: Projects that show and fail to load again
A list of projects that the form of a gathering already shows SHALL keep its checkboxes and ticks without a notice when it fails to load again, except as "Older list without the project of origin" and "Error at a field whose projects fail to load" say.

#### Scenario: List of projects that shows fails to load again
- **WHEN** the form shows the projects with Sommer ticked, the list loads again and gets no answer
- **THEN** the checkboxes stay with Sommer ticked and no "Try again" shows in the field

### Requirement: Error at a field whose projects fail to load
An error at the field "Projects", in German "Projekte", such as that of a deleted project, SHALL stay in the same field below the notice of a list that failed to load, and SHALL keep the focus. While the field holds such an error, the notice SHALL also replace a list that the form already showed, because that list may still offer the deleted project.

#### Scenario: List of projects fails after a refused save
- **WHEN** an organizer saves a gathering with the project Sommer, the server refuses it because Sommer was deleted meanwhile, and the list of projects then fails to load again
- **THEN** the form shows one field "Projects" that holds "Try again" and "The project Sommer no longer exists. Its tick is removed. Save again.", in German "Das Projekt Sommer gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", and this error keeps the focus

## MODIFIED Requirements

### Requirement: Sentence of consequence of a deletion
Once the responses have loaded, the section SHALL show the consequence of the deletion above the button. When the deletion sends mails, it SHALL name their number and say that all responses are lost. When it sends no mail and a response exists, it SHALL only say that all responses are lost. When it sends no mail and no response exists, there SHALL be no such sentence. The number SHALL be the field `cancellationMails` of `GET /api/gatherings/{id}/overview`.

#### Scenario: Open gathering with mails
- **WHEN** an organizer opens an open gathering with 12 notified invitations
- **THEN** the section reads "12 members get the cancellation mail. All responses are lost.", in German "12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Open gathering with one mail
- **WHEN** an organizer opens an open gathering with one notified invitation
- **THEN** the section reads "One member gets the cancellation mail. All responses are lost.", in German "Ein Mitglied bekommt die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Cancelled gathering with responses
- **WHEN** an organizer opens a cancelled or ended gathering where a member accepted, declined or answered maybe
- **THEN** the section reads "All responses are lost.", in German "Alle Rückmeldungen gehen verloren."

#### Scenario: Nothing follows
- **WHEN** an organizer opens a gathering whose overview carries `cancellationMails` 0 and that has no response
- **THEN** the section shows no sentence between heading and button

### Requirement: Section and question to delete a gathering
The overview of a gathering SHALL show a section "Delete gathering", in German "Treffen löschen", below the section of invitations, in every state of the gathering, as soon as the gathering itself has loaded. It SHALL not wait for the responses. Its button "Delete gathering" SHALL open the question "Delete {title}?", in German "{title} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence as its description. It SHALL sit outside the page header.

#### Scenario: Section in every state
- **WHEN** an organizer opens an open gathering, a cancelled one and an ended one
- **THEN** each overview shows the heading "Delete gathering" with the button "Delete gathering", in German "Treffen löschen", with the variant `outline`, and the header of a cancelled or ended gathering still shows no "Edit gathering"

#### Scenario: Question
- **WHEN** an organizer presses "Delete gathering" on the overview of an open gathering "Probenwochenende" with 12 notified invitations
- **THEN** no request to delete goes out and the question "Delete Probenwochenende?", in German "Probenwochenende löschen?", shows "12 members get the cancellation mail. All responses are lost." and the buttons "Back", in German "Zurück", and "Delete gathering"

#### Scenario: Delete
- **WHEN** the organizer presses "Delete gathering" in the question
- **THEN** the request `DELETE /api/gatherings/{id}` goes out once and the gathering list opens

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out, the gathering stays and the section shows no message about it

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the question stays open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}." inside the dialog, and the overview stays behind it

#### Scenario: Gathering deleted meanwhile
- **WHEN** the server answers the deletion with status 404
- **THEN** the gathering list opens as after a deletion
