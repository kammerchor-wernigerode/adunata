# Spec Delta

## ADDED Requirements

### Requirement: Alert in place of old settings
When the settings fail to load as the form of a table opens, the page SHALL show the alert with "Try again" in place of the form, also when older settings are known. The warning about the last state SHALL NOT stand for these data at the same time.

#### Scenario: Form of a table opens without an answer
- **WHEN** the page "Settings" shows an old name of the ensemble, an organizer presses "Edit" in the panel "Ensemble" and the server answers with status 500
- **THEN** the page shows its heading and the alert without a field, and after "Try again" the field holds the name that the server then sends

## MODIFIED Requirements

### Requirement: Widths inside a page
Running text and a message, such as an alert or a notice after an action, SHALL be no wider than the reading width of 34rem, also on a page of the whole frame. The same SHALL hold for a region with `role="alert"`. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

#### Scenario: Line below the heading of the choice of members
- **WHEN** an organizer opens the choice of members to invite for a gathering whose title has 100 characters without a space, on a screen 1280 px wide
- **THEN** the line below the main heading wraps and is no wider than the reading width

#### Scenario: Message on a page of the whole frame
- **WHEN** the list of members names a member just deleted in an alert, and once more when the list fails to load, on a screen 1280 px wide
- **THEN** each alert is at most 34rem wide and starts at the left edge of the frame

#### Scenario: Search field
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the search field is narrower than the list

#### Scenario: Widths of the line-up and the overview
- **WHEN** someone reads `client/src/routes/_organizer/projects/-components/ProjectLineUp.tsx` and `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** neither file states a width as a number in `rem`, and each width they use is a name defined in `client/src/index.css`

#### Scenario: Alert regions in the section "Line-up" of a member
- **WHEN** a request in the section "Line-up" on the page of an asked member fails, and once more on the page of a member in the line-up, on a screen 1280 px wide
- **THEN** in both sections the region with `role="alert"` is no wider than the reading width

### Requirement: Focus after a failed request
Once a request has failed unexpectedly, the pressed button SHALL be enabled again and have the focus. Neither the start nor the end of the request SHALL drop the focus to the body of the page.

In each scenario below the server answers the request with status 500.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and `POST` of the invitations fails
- **THEN** the step shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", in German "Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler {id}.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Take back {name}" in the list "Taken out" of the overview, and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

### Requirement: Focus after a successful retry of a part
When "Try again", in German "Erneut versuchen", in the alert of a part of a page loads everything it asked for, the focus SHALL move to the heading of that part. A part without a heading of its own SHALL use the main heading of the page. The heading SHALL take the focus without being a stop in the Tab order. The focus SHALL not stay on the body of the page.

#### Scenario: Lists with only the main heading
- **WHEN** the list of members, the list of gatherings or the list of sections fails to load and an organizer presses "Try again", which succeeds
- **THEN** the list shows and the main heading, "Members", "Gatherings" or "Sections", in German "Mitglieder", "Treffen" or "Register", has the focus

#### Scenario: Choice of members to invite
- **WHEN** a list of the invite page of a gathering fails to load and an organizer presses "Try again", which succeeds
- **THEN** the choice shows and the main heading "Invite members", in German "Mitglieder einladen", has the focus

#### Scenario: Form of a section
- **WHEN** the members fail to load on the page that adds a section, and once more on the page that edits Alto, and an organizer presses "Try again" in the alert of the form, which succeeds
- **THEN** the list "Members" shows and the main heading, "Add section" or "Edit Alto", in German "Register hinzufügen" or "Alto bearbeiten", has the focus

#### Scenario: Deletion of a section
- **WHEN** the members fail to load on the page that edits Alto and an organizer presses "Try again" in the section "Delete section", in German "Register löschen", which succeeds
- **THEN** the section says how many members Alto has and its heading "Delete section" has the focus

#### Scenario: Gatherings and line-up of a project
- **WHEN** the gatherings of a project, and once more its line-up, fail to load and an organizer presses "Try again" in that section, which succeeds
- **THEN** the section shows what loaded and its heading, "Gatherings" or "Line-up ({count})", in German "Treffen" or "Mitwirkende ({count})", has the focus

#### Scenario: Asked members of a project
- **WHEN** only the asked members of a project fail to load, an organizer presses "Try again" in the section "Asked", in German "Angefragt", and the retry returns one asked member
- **THEN** the heading "Asked (1)", in German "Angefragt (1)", stands on the page and has the focus

#### Scenario: Asked members after a lost connection
- **WHEN** the request for the asked members of a project gets no answer at all, an organizer presses "Try again" in the section "Asked" and the retry returns one asked member
- **THEN** the heading "Asked (1)" stands on the page and has the focus

#### Scenario: Heading leaves the Tab order alone
- **WHEN** one of these headings has the focus after a retry
- **THEN** its `tabIndex` is -1

### Requirement: Steps of each page
Each page below the first level SHALL show the steps that the scenarios of this requirement name, separated here by "›". Names in braces are titles and names from the data. No step SHALL lead to a page that does not exist, so there SHALL be no step for a list of projects. A gathering SHALL never show a project among its steps.

#### Scenario: Pages of gatherings
- **WHEN** an organizer opens the pages of gatherings below the first level at 1280 px
- **THEN** `/gatherings/new` shows "Gatherings › Create gathering"
- **AND** `/gatherings/<id>` shows "Gatherings › {gathering}"
- **AND** `/gatherings/<id>/edit` shows "Gatherings › {gathering} › Edit"
- **AND** `/gatherings/<id>/invite` shows "Gatherings › {gathering} › Invite members"
- **AND** `/gatherings/<id>/line-up` shows "Gatherings › {gathering} › Line-up", in German "Treffen › {gathering} › Mitwirkende"
- **AND** `/gatherings/<id>/invitations/<invitationId>` shows "Gatherings › {gathering} › Invitation of {first and last name}"

#### Scenario: Pages of projects
- **WHEN** an organizer opens the pages of projects at 1280 px
- **THEN** `/projects/new` shows "Gatherings › Create project"
- **AND** `/projects/<id>` shows "Gatherings › {project}"
- **AND** `/projects/<id>/edit` shows "Gatherings › {project} › Edit"
- **AND** `/projects/<id>/shortlist` shows "Gatherings › {project} › Shortlist members"
- **AND** `/projects/<id>/line-up` shows "Gatherings › {project} › Line-up"
- **AND** `/projects/<id>/members/<memberId>` shows "Gatherings › {project} › {first and last name}"

#### Scenario: Pages of members
- **WHEN** an organizer opens the pages of members below the first level at 1280 px
- **THEN** `/members/new` shows "Members › Add member"
- **AND** `/members/<memberId>` shows "Members › {first and last name}"

#### Scenario: Pages of settings
- **WHEN** an organizer opens the pages of settings below the first level at 1280 px
- **THEN** `/settings/ensemble` shows "Settings › Ensemble"
- **AND** `/settings/contact` shows "Settings › Contact"
- **AND** `/settings/legal` shows "Settings › Legal"
- **AND** `/settings/localization` shows "Settings › Language and time"
- **AND** `/settings/retention` shows "Settings › Retention periods"
- **AND** `/settings/sections` shows "Settings › Sections"
- **AND** `/settings/sections/new` shows "Settings › Sections › Add section"
- **AND** `/settings/sections/<sectionId>` shows "Settings › Sections › {section}"

#### Scenario: Gathering in a project
- **WHEN** an organizer opens a gathering of the project "Passion 2028" from the page of that project
- **THEN** the breadcrumbs show "Gatherings › {gathering}" and the line "Part of Passion 2028" stays below the day strip

### Requirement: Steps stay with the page
A step of a flow inside a page and the page a person came from SHALL not change the breadcrumbs. Links of a page, such as "Cancel", in German "Abbrechen", SHALL keep their targets.

#### Scenario: Check of an invitation
- **WHEN** an organizer continues from the choice of members to the step "Check" on `/gatherings/<id>/invite`
- **THEN** the breadcrumbs are the same as in the step before

#### Scenario: Check of a changed gathering
- **WHEN** an organizer saves a gathering and the page shows the step "Check the change"
- **THEN** the breadcrumbs still show "Gatherings › {gathering} › Edit"

#### Scenario: Page opened from elsewhere
- **WHEN** an organizer opens "Create gathering" from the page of a project, and the line-up of a project from the overview of a gathering
- **THEN** the breadcrumbs show "Gatherings › Create gathering" and "Gatherings › {project} › Line-up"
- **AND** "Cancel" still leads to the project and to the gathering

### Requirement: Content stays after a failed reload
When data that already show load again and that load ends without an answer or with a status other than 200, 401 and 404, a page or an area that uses them SHALL keep its content and show the warning of "Warning about the last state". An alert in place of a list SHALL show only while the list has never loaded or while "Alert in place of old settings" asks for it, and SHALL stay while "Try again" runs.

#### Scenario: Responses fail to load again
- **WHEN** the page of a gathering shows its responses, they load again and the server answers with status 500
- **THEN** the page still shows the responses, with the warning about the last state below their heading

#### Scenario: Address that shows is opened again
- **WHEN** the step "Check the invitation" shows, a navigation leads to the same address and the gathering fails to load again
- **THEN** the step stays with the warning about the last state above the page and no error page shows

#### Scenario: List with an alert
- **WHEN** an organizer opens the list of members for the first time and the server answers with status 500
- **THEN** the alert "Adunata did not answer. Try again in a moment." stands in place of the list

#### Scenario: Retry of a list
- **WHEN** the organizer presses "Try again" in that alert and the request has no answer yet
- **THEN** the alert stays and its button is locked

### Requirement: Page for a missing record
A page of the organizer area whose record does not exist SHALL look like the page for an unknown address and SHALL keep the address. Its main heading SHALL be "This page does not exist", in German "Diese Seite gibt es nicht". Its sentence and its link SHALL name the record as the scenarios say. Every page below a record SHALL show it too. When a record above the one of the page is missing, the page SHALL name the one above.

#### Scenario: Missing gathering
- **WHEN** an organizer opens `/gatherings/99`, `/gatherings/99/edit`, `/gatherings/99/invite`, `/gatherings/99/line-up` and `/gatherings/99/invitations/3`, and no gathering has the id 99
- **THEN** each page reads "Perhaps the gathering was deleted.", in German "Vielleicht wurde das Treffen gelöscht.", the link "To the gatherings", in German "Zu den Treffen", leads to `/gatherings` and the address stays

#### Scenario: Missing project
- **WHEN** an organizer opens `/projects/99`, `/projects/99/edit`, `/projects/99/shortlist`, `/projects/99/line-up` and `/projects/99/members/3`, and no project has the id 99
- **THEN** each page reads "Perhaps the project was deleted.", in German "Vielleicht wurde das Projekt gelöscht.", the link "To the gatherings", in German "Zu den Treffen", leads to `/gatherings` and the address stays

#### Scenario: Missing member
- **WHEN** an organizer opens `/members/99` and no member has the id 99
- **THEN** the page reads "Perhaps the member was deleted.", in German "Vielleicht wurde das Mitglied gelöscht.", and the link "To the members", in German "Zu den Mitgliedern", leads to the member list

#### Scenario: Missing section
- **WHEN** an organizer opens `/settings/sections/99` and no section has the id 99
- **THEN** the page reads "Perhaps the section was deleted.", in German "Vielleicht wurde das Register gelöscht.", and the link "To the sections", in German "Zu den Registern", leads to `/settings/sections`

#### Scenario: Missing invitation
- **WHEN** an organizer opens `/gatherings/5/invitations/99`, the gathering exists and the overview holds no invitation with the id 99
- **THEN** the page reads "Perhaps the member no longer stands at this gathering.", in German "Vielleicht steht das Mitglied nicht mehr an diesem Treffen.", and the link "To the gathering", in German "Zum Treffen", leads to `/gatherings/5`

#### Scenario: Missing member of a project
- **WHEN** an organizer opens `/projects/7/members/99`, the project exists and the member is neither in its line-up nor asked for it
- **THEN** the page reads "Perhaps the member no longer takes part.", in German "Vielleicht wirkt das Mitglied nicht mehr mit.", and the link "To the project", in German "Zum Projekt", leads to `/projects/7`

#### Scenario: Project deleted a moment after it loaded
- **WHEN** the page of a project shows, somebody else deletes the project and the organizer opens the page of one of its members within 10 seconds
- **THEN** the page reads "Perhaps the project was deleted." with the link "To the gatherings"

#### Scenario: Only a list knows that the record is gone
- **WHEN** an organizer opens the page "Shortlist members" of a project, the project loads and a list of it answers with status 404 before the members have shown
- **THEN** the page for a missing record shows and names the project

#### Scenario: Closed gathering exists
- **WHEN** an organizer opens the invite page, and once more the line-up page, of a gathering that is cancelled or has ended
- **THEN** the page of that gathering opens, as before

### Requirement: Content of a failed area that needs no data
A failed area SHALL keep its heading, its links and its buttons that do not need the missing data. Other areas SHALL keep what they show.

#### Scenario: Line-up of a project fails
- **WHEN** the line-up of a project fails to load and its asked members load
- **THEN** the section "Line-up" shows "Set line-up" and the failure with "Try again", and the section "Asked" shows the asked members

## REMOVED Requirements

### Requirement: Alert in place of old data
**Reason**: The page that invites members to a project is gone.
**Migration**: The requirement "Alert in place of old settings" replaces it.
