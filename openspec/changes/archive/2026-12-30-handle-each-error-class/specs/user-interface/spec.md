# Spec Delta

## ADDED Requirements

### Requirement: Page for a missing record
A page of the organizer area whose record does not exist SHALL look like the page for an unknown address and SHALL keep the address. Its main heading SHALL be "This page does not exist", in German "Diese Seite gibt es nicht". Its sentence and its link SHALL name the record as the scenarios say. Every page below a record SHALL show it too. When a record above the one of the page is missing, the page SHALL name the one above.

#### Scenario: Missing gathering
- **WHEN** an organizer opens `/gatherings/99`, `/gatherings/99/edit`, `/gatherings/99/invite`, `/gatherings/99/line-up` and `/gatherings/99/invitations/3`, and no gathering has the id 99
- **THEN** each page reads "Perhaps the gathering was deleted.", in German "Vielleicht wurde das Treffen gelöscht.", the link "To the gatherings", in German "Zu den Treffen", leads to `/gatherings` and the address stays

#### Scenario: Missing project
- **WHEN** an organizer opens `/projects/99`, `/projects/99/edit`, `/projects/99/invite`, `/projects/99/line-up` and `/projects/99/members/3`, and no project has the id 99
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
- **WHEN** an organizer opens the choice of members to invite to a project, the project loads and a list of it answers with status 404 before the choice has shown
- **THEN** the page for a missing record shows and names the project

#### Scenario: Closed gathering exists
- **WHEN** an organizer opens the invite page, and once more the line-up page, of a gathering that is cancelled or has ended
- **THEN** the page of that gathering opens, as before

### Requirement: Focus and breadcrumbs on the page for a missing record
Once the page for a missing record shows, the focus SHALL stand on its main heading, also when it is the first page that the browser loads. The breadcrumbs SHALL show only the pages above whose names are known, all as links, as on a page that does not load.

#### Scenario: First load
- **WHEN** an organizer opens `/settings/sections/99` in the address bar and no section has the id 99
- **THEN** the main heading has the focus and the breadcrumbs show the links "Settings" and "Sections" and nothing after them

#### Scenario: Automatic check
- **WHEN** axe checks the page for a missing record at 1280 px and at 390 px, in light and dark
- **THEN** it reports no violation, and the page scrolls only vertically

### Requirement: Record that disappears from a page without input
When a reload says that the record of an open page without input no longer exists, the page for a missing record SHALL show in its place. This SHALL hold for the page of a gathering, of a project and of one member in a project. After a deletion that the organizer confirmed on the page, the list SHALL open as before and neither that page nor a failure SHALL show in between.

#### Scenario: Gathering deleted by somebody else
- **WHEN** the page of a gathering shows, it loads again and the server answers the gathering with status 404
- **THEN** the page reads "Perhaps the gathering was deleted." with the link "To the gatherings" at the same address

### Requirement: Form whose record no longer exists
When a reload says that the record of an open page with input no longer exists, the page SHALL keep every input. Above its main heading it SHALL show the text and the link of "Something that no longer exists" as an `Alert` of the kind error in a region with `role="alert"`, and the focus SHALL not move. While the alert of a failed action on that page gives the same reason, the text SHALL not stand above as well.

#### Scenario: Member deleted by somebody else
- **WHEN** an organizer has changed the first name in the form of a member, the list of members loads again and no longer holds the member
- **THEN** the form keeps the changed name and above it stands "This member no longer exists." with the link "To the members"

#### Scenario: Other pages with input
- **WHEN** the record disappears during a reload while the form of a gathering, of a project or of a section, a line-up page, a choice of members to invite or the page of one invitation holds input
- **THEN** the page keeps the input and shows above its main heading the text and the link for its record

#### Scenario: Own deletion
- **WHEN** an organizer confirms the deletion of a member in the form of that member and the list of members loads again before it opens
- **THEN** the form never shows "This member no longer exists."

### Requirement: Cancel after the record no longer exists
Once a page with input knows that its record no longer exists, whether from a save, from a reload or from the check of a join, "Cancel" SHALL NOT show the record from data loaded before. Where "Cancel" leads to the page of the record, the page for a missing record SHALL show.

#### Scenario: Cancel after a refused save
- **WHEN** an organizer opens the form of a gathering, saves it within 10 seconds, the server answers with status 404 and the organizer presses "Cancel"
- **THEN** the page reads "Perhaps the gathering was deleted." and not the title of the gathering

#### Scenario: Cancel after the check of a join
- **WHEN** the check of a join answers with status 404 and the organizer presses "Cancel" in the form of the gathering
- **THEN** the page reads "Perhaps the gathering was deleted."

### Requirement: Link in the text about something that no longer exists
The text about something that no longer exists SHALL end with the link that "Page for a missing record" names for that record, in a page, a form and a dialog alike. It SHALL have no link while the page that the link opens is already open. An action on a list itself SHALL show the text without a link, because that list loads again. A page behind a personal link or a link to a project SHALL show no such link.

#### Scenario: Question about a gathering that no longer exists
- **WHEN** an organizer confirms the question "Cancel {title}?" and the server answers with status 404
- **THEN** the question stays open and its alert reads "This gathering no longer exists." followed by the link "To the gatherings", which leads to `/gatherings`

#### Scenario: Form of a member
- **WHEN** an organizer saves the form of a member, and once more decides in the dialog about new links, and the server answers with status 404
- **THEN** the alert reads "This member no longer exists." followed by the link "To the members"

#### Scenario: Moving a section
- **WHEN** an organizer moves a section and the server answers with status 404
- **THEN** the alert above the list reads "This section no longer exists." without a link, and the list loads again

### Requirement: Warning about the last state
When data that a page shows fail to load again, a warning SHALL say "Adunata did not answer. You see the last state.", in German "Adunata hat nicht geantwortet. Du siehst den letzten Stand." It SHALL hold "Try again", in German "Erneut versuchen". The content and every input SHALL stay and the focus SHALL not move. The warning SHALL go once the data have loaded, also when that load started on its own. While data load again on their own, nothing SHALL show it.

#### Scenario: Reload fails
- **WHEN** the list of members shows, it loads again and the server answers with status 500
- **THEN** the list stays, an `Alert` of the kind warning shows the text with "Try again" and the focus stays where it was

#### Scenario: Later load works on its own
- **WHEN** that warning stands and a load that nobody pressed for succeeds
- **THEN** the warning is gone and the focus stays where it was

#### Scenario: Load in the background
- **WHEN** data of an open page load again and have no answer after 1 second
- **THEN** the page shows no sign of it

#### Scenario: Form with input
- **WHEN** an organizer has changed a field in a form, the data of the form load again and the server does not answer
- **THEN** the changed field stays and the warning stands above the page

### Requirement: Place of the warning about the last state
When one area of a page is out of date, the warning SHALL stand below the heading of that area. When two or more are, or when data are out of date that belong to no area or to an area without a visible heading, one warning SHALL stand above the page and none in an area. Above the page means above the main heading in the frame of the organizer area and above the first section in the narrow frame.

#### Scenario: One area
- **WHEN** only the line-up fails to load again on the page of a project
- **THEN** the warning stands below the heading "Line-up ({count})" and nowhere else

#### Scenario: Two areas
- **WHEN** the responses and the invitations of a gathering fail to load again
- **THEN** one warning stands above the page and no area holds one

#### Scenario: Data of the whole page
- **WHEN** the gathering fails to load again on its page
- **THEN** one warning stands above the page

### Requirement: Retry from the warning about the last state
"Try again" in the warning SHALL load the data that are out of date and that the warning stands for. The warning SHALL stay at its place until every load of the retry has ended. When it succeeds, the focus SHALL go to the heading of the area, or to the main heading for a warning above the page. When it fails, the warning SHALL stay and "Try again" SHALL have the focus. The limits of the focus after a retry of a part SHALL hold here too.

#### Scenario: Retry works
- **WHEN** an organizer presses "Try again" in the warning above the page of a gathering and the data load
- **THEN** the warning is gone and the main heading has the focus

#### Scenario: Retry fails
- **WHEN** an organizer presses "Try again" in a warning, the load has no answer after 1 second and then fails
- **THEN** the warning stood all the time, its button was locked during the load, and "Try again" is enabled and has the focus

#### Scenario: One of two areas loads first
- **WHEN** the responses and the invitations of a gathering are out of date, an organizer presses "Try again" in the warning above the page, the invitations load and then the responses fail again
- **THEN** the warning stood above the page with the focus on its button until the responses failed, and then the warning stands below the heading of the responses and its "Try again" has the focus

### Requirement: Warning about the last state for a screen reader
The text of the warning SHALL appear in a region with `role="alert"` that stood on the page before it. For a warning in an area the name of the area SHALL precede the text for a screen reader only. The region SHALL hold neither the button nor the status of its load.

#### Scenario: Area out of date
- **WHEN** only the responses of a gathering fail to load again
- **THEN** the region with `role="alert"` reads "Responses: Adunata did not answer. You see the last state." and holds no button and no element with `role="status"`

### Requirement: Content of a failed area that needs no data
A failed area SHALL keep its heading, its links and its buttons that do not need the missing data. Other areas SHALL keep what they show.

#### Scenario: Line-up of a project fails
- **WHEN** the line-up of a project fails to load and its asked members load
- **THEN** the section "Line-up" shows "Invite members", "Set line-up" and the failure with "Try again", and the section "Asked" shows the asked members

### Requirement: Failures without a message
Only data without which a page is still complete SHALL fail without a message. These are the links of the footer, the name of the ensemble, the preview below the field "Projects" of the form of a gathering, the number of invitations in the notice after a save of a gathering and the time zone of the instance where a page only shows times. Without that time zone a page names the zone of a gathering with its times, and the page of one invitation leaves out the line of the last change.

#### Scenario: Preview fails
- **WHEN** an organizer ticks a project in the form of a gathering and the line-up of that project fails to load
- **THEN** the form shows no preview and no failure, and "Save" works

#### Scenario: Number in a notice fails
- **WHEN** a gathering saves and the number of its invitations for the notice fails to load
- **THEN** the notice says that the gathering is saved, without the number and without a failure

### Requirement: Fault in the client
When the client itself fails while it shows a page, the page SHALL show the main heading "This page cannot be shown", in German "Diese Seite lässt sich nicht anzeigen", and the text "Adunata ran into an error. If it happens again, tell the operator.", in German "In Adunata ist ein Fehler aufgetreten. Passiert es wieder, sag dem Betreiber Bescheid." A page whose request failed SHALL keep the texts of "Page that does not load".

#### Scenario: Exception while a page renders
- **WHEN** the code of a page throws an exception that no request caused
- **THEN** the page shows this heading and this text in the frame it had, a screen reader announces the text, and "Adunata did not answer" shows nowhere

#### Scenario: Request without an answer
- **WHEN** the request for the data of a page fails without an answer, and once more with an answer that the client cannot read
- **THEN** the page shows "The page is not loading right now" and "Try again"

### Requirement: Reload after a fault in the client
The page about a fault in the client SHALL offer the button "Reload page", in German "Seite neu laden", in place of "Try again". It SHALL load the document again at the same address.

#### Scenario: Press on the button
- **WHEN** someone presses "Reload page"
- **THEN** the browser loads the document again and the address stays

### Requirement: Alert in place of old data
When the settings fail to load as the form of a table opens, the page SHALL show the alert with "Try again" in place of the form, also when older settings are known. When the gatherings of a project fail to load as the page for its invitations opens and the older list has none that takes responses, the page SHALL show the alert in place of the choice and SHALL NOT lead to the page of the project. The warning about the last state SHALL NOT stand for these data at the same time.

#### Scenario: Form of a table opens without an answer
- **WHEN** the page "Settings" shows an old name of the ensemble, an organizer presses "Edit" in the panel "Ensemble" and the server answers with status 500
- **THEN** the page shows its heading and the alert without a field, and after "Try again" the field holds the name that the server then sends

#### Scenario: Old list of a project without an open gathering
- **WHEN** the known list of a project holds no gathering that takes responses, another organizer has added one, and the list fails to load as an organizer opens `/projects/<id>/invite`
- **THEN** the alert stands in place of the choice, and after "Try again" the choice shows

## MODIFIED Requirements

### Requirement: Something that no longer exists
When the server answers an action with status 404 because its subject no longer exists, the control SHALL say what no longer exists and SHALL NOT ask to try again. When the record above it is gone too, it SHALL name that one. The control SHALL stay where it is with its input and SHALL open no other page. Only a deletion SHALL count as done. The download of the calendar file SHALL ask to reload the page instead, because the page then says what became of the link.

#### Scenario: Save of a deleted gathering
- **WHEN** an organizer saves the form of a gathering that another organizer deleted meanwhile
- **THEN** the form keeps every value and its alert region shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr."

#### Scenario: Save of a deleted member and of a deleted section
- **WHEN** an organizer saves the form of a member, and once more the form of a section, and the server answers with status 404
- **THEN** the forms show "This member no longer exists.", in German "Dieses Mitglied gibt es nicht mehr.", and "This section no longer exists.", in German "Dieses Register gibt es nicht mehr."

#### Scenario: Actions of a deleted project
- **WHEN** an organizer sends the invitation to a project, and once more confirms "Send reminders" for its line-up, after another organizer deleted the project
- **THEN** each control shows "This project no longer exists.", in German "Dieses Projekt gibt es nicht mehr."

#### Scenario: Link of a member who left the project
- **WHEN** an organizer presses "Revoke link", in German "Link widerrufen", on the page of the asked member Mia Zander and the server answers with status 404
- **THEN** the section shows "Mia Zander no longer belongs to this project.", in German "Mia Zander gehört nicht mehr zu diesem Projekt."

#### Scenario: Resend to a member taken out
- **WHEN** an organizer confirms "Send invitation", in German "Einladung senden", on the page of an invitation whose member was taken out at the gathering meanwhile
- **THEN** the question stays open and shows "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen."

#### Scenario: Action below a deleted record
- **WHEN** an organizer confirms "Send invitation" or presses "Revoke link" or "Save response" on the page of an invitation whose gathering was deleted, and once more "Revoke link" on the page of a member in a deleted project
- **THEN** the control shows "This gathering no longer exists.", and for the member "This project no longer exists.", each with the link "To the gatherings"

#### Scenario: Deletion of something deleted
- **WHEN** an organizer confirms "Delete gathering", in German "Treffen löschen", and the server answers with status 404
- **THEN** the gathering list opens as after a deletion

#### Scenario: Save of the line-up of a deleted project
- **WHEN** an organizer changes ticks on the line-up page of a project, and once more of a gathering, presses "Save" and the server answers with status 404
- **THEN** every tick stays and the bar shows "This project no longer exists.", and for the gathering "This gathering no longer exists.", each with the link "To the gatherings"

#### Scenario: Save of a deleted project
- **WHEN** an organizer saves the form of a project that another organizer deleted meanwhile
- **THEN** the form keeps every value and its alert region shows "This project no longer exists." with the link "To the gatherings"

#### Scenario: Removal from the line-up of a deleted project
- **WHEN** an organizer confirms "Remove from the line-up" and the server answers with status 404
- **THEN** the question stays open with "This project no longer exists." and the link "To the gatherings"

### Requirement: Text of a failed load
A list or a page that fails to load SHALL show the text of "Request without a usable answer" for every status. A record that does not exist is no failed load. "Page for a missing record" describes it.

#### Scenario: List that fails to load
- **WHEN** an organizer opens the member list and the server answers `GET /api/members` with status 500
- **THEN** the page shows "Adunata did not answer. Try again in a moment."

### Requirement: Content stays after a failed reload
When data that already show load again and that load ends without an answer or with a status other than 200, 401 and 404, a page or an area that uses them SHALL keep its content and show the warning of "Warning about the last state". An alert in place of a list SHALL show only while the list has never loaded or while "Alert in place of old data" asks for it, and SHALL stay while "Try again" runs.

#### Scenario: Responses fail to load again
- **WHEN** the page of a gathering shows its responses, they load again and the server answers with status 500
- **THEN** the page still shows the responses, with the warning about the last state below their heading

#### Scenario: Address that shows is opened again
- **WHEN** the step "Check the invitation" shows, a navigation leads to the same address and the gathering or the project fails to load again
- **THEN** the step stays with the warning about the last state above the page and no error page shows

#### Scenario: List with an alert
- **WHEN** an organizer opens the list of members for the first time and the server answers with status 500
- **THEN** the alert "Adunata did not answer. Try again in a moment." stands in place of the list

#### Scenario: Retry of a list
- **WHEN** the organizer presses "Try again" in that alert and the request has no answer yet
- **THEN** the alert stays and its button is locked

### Requirement: Focus after a retry that fails again
When the retry fails again, "Try again", in German "Erneut versuchen", SHALL have the focus, as "Focus after a failed request" describes. When that "Try again" has left the page, the one of the first alert that this retry made appear SHALL have it, and never the one of a part that had failed before or that this retry did not load. When no such alert appeared and the warning about the last state stands above the page, its "Try again" SHALL have the focus.

#### Scenario: Only the last state fails again
- **WHEN** the list of members failed to load, the sections are out of date, an organizer presses "Try again" in place of the list, the members load and the sections fail again
- **THEN** "Try again" in the warning above the page has the focus

#### Scenario: Retry fails again
- **WHEN** the list of members fails to load, an organizer presses "Try again" and the load fails again
- **THEN** the alert stands, "Try again" is enabled and has the focus, and the main heading does not have it

#### Scenario: Only the asked members fail again
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up" and only the asked members fail again
- **THEN** "Try again" in the section "Asked", in German "Angefragt", has the focus

#### Scenario: Gatherings fail again beside the asked members
- **WHEN** the gatherings, the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Gatherings", in German "Treffen", and then in the section "Line-up", in German "Mitwirkende", the line-up loads, the gatherings fail again and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

#### Scenario: Gatherings fail for the first time during the retry
- **WHEN** the line-up and the asked members of a project fail to load while its gatherings still load, an organizer presses "Try again" in the section "Line-up", the gatherings fail, the line-up loads and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

### Requirement: Alert after the end of a retry
An alert that first appears after a retry is over SHALL not take the focus because of that retry.

#### Scenario: Another part fails long after the retry
- **WHEN** an organizer presses "Try again" in the section "Line-up", moves the focus to the main heading, only the asked members fail again and load later, the focus returns to the body of the page and then the gatherings fail to load
- **THEN** the focus stays on the body of the page and "Try again" in the section "Gatherings" does not have it
