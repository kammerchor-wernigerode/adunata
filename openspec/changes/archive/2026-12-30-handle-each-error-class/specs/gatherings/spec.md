# Spec Delta

## ADDED Requirements

### Requirement: Data of the form of a gathering
The list of projects and, for a stored gathering, its counts SHALL be critical for the form of a gathering. When one of them fails as the form opens, also while the client holds older data of it, the page SHALL show the notice of "Page that does not load" of `user-interface` in place of the form. When the counts answer with status 404, the page for a missing record SHALL show.

#### Scenario: List of projects fails
- **WHEN** an organizer opens the form of a new gathering, and once more the form of a stored one, and `GET /api/projects` fails
- **THEN** the page shows "The page is not loading right now" with "Try again" and no form

#### Scenario: Counts fail
- **WHEN** an organizer opens the form of a stored gathering and its counts fail to load
- **THEN** the page shows "The page is not loading right now" with "Try again" and no form

#### Scenario: Retry from the page of a project
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the list of projects fails, the organizer presses "Try again" and the list loads
- **THEN** the form opens with Sommer ticked

#### Scenario: Older list without the project of origin
- **WHEN** the client holds an older list of projects without Sommer, an organizer opens the form of a new gathering from the page of Sommer and the list fails to load again
- **THEN** the page shows "The page is not loading right now", so no gathering is saved without Sommer

## MODIFIED Requirements

### Requirement: Form of a gathering reads the counts
The form of a stored gathering SHALL take whether members are invited and how many from the counts of that gathering. Save SHALL use the counts that the form holds and SHALL not wait for a reload of them.

#### Scenario: Join of a gathering with invited members
- **WHEN** an organizer ticks a project in the form of a gathering whose counts sum to 3 and presses Save
- **THEN** the step "Check the change" opens, as it does for a gathering with invited members

#### Scenario: Gathering without invitations
- **WHEN** an organizer ticks a project in the form of a gathering whose counts are all 0 and presses Save
- **THEN** the gathering is saved without the step

### Requirement: Counts of a gathering fail to load
When the counts of a stored gathering fail to load again while its form is open, the form SHALL keep the counts it has and show the warning about the last state of `user-interface`, and Save SHALL work. When the reload answers with status 404, the form SHALL show "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", as "Form whose record no longer exists" of `user-interface` describes.

#### Scenario: Counts fail to load
- **WHEN** the counts of the gathering fail to load again while the form is open and the organizer presses Save
- **THEN** the warning stands above the page, and the form saves the gathering

#### Scenario: Counts of a deleted gathering
- **WHEN** another organizer deleted the gathering and the counts load again and answer with status 404 while the form is open
- **THEN** the form keeps every value and shows "This gathering no longer exists." with the link "To the gatherings" above it

### Requirement: Preview below the field of projects while the counts load
While the counts of a stored gathering load again, and after that load failed, the preview below the field of projects SHALL keep its sentence. When new counts arrive without an action of the organizer, the preview SHALL show its sentence for them and its live region SHALL announce nothing.

#### Scenario: Counts still loading
- **WHEN** a project is ticked, the preview shows its sentence and the counts load again without an answer
- **THEN** the sentence stays and the live region announces nothing

#### Scenario: Counts fail to load again
- **WHEN** a project is ticked, the preview shows its sentence and the counts fail to load again
- **THEN** the sentence stays

#### Scenario: Counts arrive
- **WHEN** new counts arrive while a project is ticked
- **THEN** the preview shows the sentence for that tick and the live region stays silent until the organizer changes a tick

### Requirement: Gathering cancelled behind the question
When the server refuses the cancellation because the gathering was cancelled or has ended meanwhile, the question SHALL close without an error and the overview SHALL load again. When the gathering was deleted meanwhile, the question SHALL stay open and say so, as "Something that no longer exists" of `user-interface` describes.

#### Scenario: Back after a cancellation by someone else
- **WHEN** another organizer cancels the gathering while the question is open, the overview loads again and the organizer presses "Back"
- **THEN** the question stayed open with its text until then, no request goes out and the focus is on "Cancelled"

#### Scenario: Cancelled meanwhile
- **WHEN** another organizer cancels the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows and the focus is on "Cancelled"

#### Scenario: Ended meanwhile
- **WHEN** the gathering ends while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows, the overview shows the gathering as ended and the focus is on the main heading

#### Scenario: Deleted meanwhile
- **WHEN** another organizer deletes the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question stays open and shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", with the link "To the gatherings", in German "Zu den Treffen"

### Requirement: Projects that show and fail to load again
A list of projects that the form of a gathering already shows SHALL keep its checkboxes and ticks when it fails to load again, and the warning about the last state of `user-interface` SHALL stand above the page.

#### Scenario: List of projects that shows fails to load again
- **WHEN** the form shows the projects with Sommer ticked, the list loads again and gets no answer
- **THEN** the checkboxes stay with Sommer ticked, the field holds no "Try again" and the warning stands above the page

### Requirement: Error at a field whose projects fail to load
An error at the field "Projects", in German "Projekte", such as that of a deleted project, SHALL stay in the field with the checkboxes and SHALL keep the focus when the list of projects then fails to load again. The list may still offer the deleted project, and the server refuses it again.

#### Scenario: List of projects fails after a refused save
- **WHEN** an organizer saves a gathering with the project Sommer, the server refuses it because Sommer was deleted meanwhile, and the list of projects then fails to load again
- **THEN** the form shows one field "Projects" with its checkboxes and "The project Sommer no longer exists. Its tick is removed. Save again.", in German "Das Projekt Sommer gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", this error keeps the focus and the warning about the last state stands above the page

## REMOVED Requirements

### Requirement: Projects that fail to load in the form of a gathering
**Reason**: The list of projects is part of the form, so its failure is a failure of the page.
**Migration**: The added requirement "Data of the form of a gathering" replaces it.

### Requirement: Older list without the project of origin
**Reason**: The form no longer opens with an older list whose load failed.
**Migration**: The added requirement "Data of the form of a gathering" holds the case in its scenario "Older list without the project of origin".
