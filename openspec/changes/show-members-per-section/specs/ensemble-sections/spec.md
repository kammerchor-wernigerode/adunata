## MODIFIED Requirements

### Requirement: List of sections
The list SHALL have the listing width, the main heading "Sections", in German "Register", and the page action "Add section", in German "Register hinzufügen", placed like the page action of the member list. Below the heading a line in the soft text colour SHALL say "This order applies wherever Adunata shows sections.", in German "Die Reihenfolge gilt überall, wo Adunata Register zeigt." Each row SHALL show the name as a link to the form of the section and, after the name in the soft text colour, the number of members of the section as "23 members", "One member" or "No member", in German "23 Mitglieder", "Ein Mitglied" or "Kein Mitglied". The number SHALL count every member whose section it is, active or not. A row SHALL keep its number after a section is moved. When the members cannot be loaded while at least one section exists, the page SHALL show the alert of "Page that does not load" of the user interface in place of the list, and SHALL keep the page action "Add section". While no section exists, a failed member list SHALL show no alert.

#### Scenario: English list
- **WHEN** an organizer with English as the language of the interface opens the list of sections while at least one section exists
- **THEN** the header shows "Settings" and the page shows the heading "Sections" and the page action "Add section"

#### Scenario: Numbers per row
- **WHEN** an organizer opens the list while Soprano has 23 members, Alto has one member, Tenor has none and Bass has 2 members of which one is inactive
- **THEN** the rows show "23 members", "One member", "No member" and "2 members", in German "23 Mitglieder", "Ein Mitglied", "Kein Mitglied" and "2 Mitglieder"

#### Scenario: Numbers after a move
- **WHEN** an organizer presses "Move Alto up", in German "Alto nach oben", while Alto has one member and Soprano has 23
- **THEN** the row of Alto still shows "One member" and the row of Soprano still shows "23 members"

#### Scenario: Members do not load on the list
- **WHEN** an organizer opens the list of sections while at least one section exists and `GET /api/members` fails
- **THEN** the page shows the alert with "Try again", in German "Erneut versuchen", in place of the list and keeps the page action "Add section"

### Requirement: Narrow list of sections
The list of sections SHALL scroll only vertically at a width of 320 px and at a width of 390 px with text at 200 %. In a list too narrow to show name, number and move buttons on one line, as "Columns follow the width of the list" of the user interface describes, the number SHALL stand below the name and the move buttons SHALL keep their place at the end of the row. A long name SHALL wrap within the row.

#### Scenario: Narrow screen
- **WHEN** the list of four sections is shown at 390 px with text at 200 %
- **THEN** the page has no horizontal scrollbar

#### Scenario: Long names at 320 px
- **WHEN** the list of sections whose names have 100 characters each is shown at 320 px with text at 100 % and at 390 px with text at 200 %
- **THEN** `document.documentElement.scrollWidth` is not larger than its `clientWidth`, each name is whole inside the viewport and each number stands below its name

### Requirement: Alert after deleting a section
After the deletion of a section the list SHALL open with a success alert and the focus on it, with the name and the number of members of the section in the state of the navigation. The alert SHALL say "Alt was deleted. 22 members now have no section.", in German "Alt ist gelöscht. 22 Mitglieder haben jetzt kein Register.", or "Alt was deleted. One member now has no section.", in German "Alt ist gelöscht. Ein Mitglied hat jetzt kein Register." For a section without members it SHALL say "Alt was deleted.", in German "Alt ist gelöscht." The number SHALL be the one that the text below "Delete section" showed when the deletion was sent. After the deletion the list and its line about members without a section SHALL show the members of the deleted section as members without a section. The list SHALL open once, with the alert, also when the members answer late or fail to load after the deletion.

#### Scenario: Period ends
- **WHEN** ten seconds pass after "Delete section", in German "Register löschen", on the form of Alt without members, without a second press
- **THEN** the form sends the deletion, the list at `/settings/sections` opens with "Alt was deleted.", in German "Alt ist gelöscht.", and the focus on it, and Alt is no row of the list

#### Scenario: Delete a section with members
- **WHEN** an organizer deletes Alto while it has 22 members and every other member has a section
- **THEN** the list opens with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register.", with the focus on it, and below the list the line says "22 members have no section."

#### Scenario: Delete a section with one member
- **WHEN** an organizer deletes Alto while it has one member
- **THEN** the alert says "Alto was deleted. One member now has no section.", in German "Alto ist gelöscht. Ein Mitglied hat jetzt kein Register."

#### Scenario: Members answer late after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members and `GET /api/members` answers late after the deletion
- **THEN** the list opens once, with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register."

#### Scenario: Members fail to load after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members and `GET /api/members` fails after the deletion
- **THEN** the list opens once, with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register."

### Requirement: Members of a deleted section
Deleting a section SHALL leave its members without a section. Their invitations, responses and every other field SHALL stay. Below the heading "Delete section", in German "Register löschen", of the form of a section, where "Delete member" has its consequence text, a text SHALL name the members of the section, counted like the number of its row in the list:

|Members|English|German|
|-|-|-|
|Several|Alt has 22 members. They have no section afterwards. Their invitations and responses stay.|Alt hat 22 Mitglieder. Sie stehen danach ohne Register da. Ihre Einladungen und Rückmeldungen bleiben.|
|One|Alt has one member. That member has no section afterwards. Its invitations and responses stay.|Alt hat ein Mitglied. Es steht danach ohne Register da. Seine Einladungen und Rückmeldungen bleiben.|
|None|Alt has no member.|Alt hat kein Mitglied.|

The warning during the withdraw period SHALL stay as "Notice while a section is deleted" describes. When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the text and the button "Delete section" SHALL be disabled until the text shows. During the withdraw period and the deletion the text SHALL keep the number it showed when the period started, even when the members fail to load meanwhile.

#### Scenario: Delete a section with members
- **WHEN** an organizer deletes the section Alto while Anna Bergmann belongs to it
- **THEN** Anna Bergmann is still a member, `GET /api/members` returns `"sectionId": null` for her and her invitations and responses are unchanged

#### Scenario: Text for several members
- **WHEN** an organizer opens the form of Alto while it has 22 members, one of them inactive
- **THEN** below the heading "Delete section" the page says "Alto has 22 members. They have no section afterwards. Their invitations and responses stay.", in German "Alto hat 22 Mitglieder. Sie stehen danach ohne Register da. Ihre Einladungen und Rückmeldungen bleiben."

#### Scenario: Text for one member
- **WHEN** an organizer opens the form of Alto while it has one member
- **THEN** the page says "Alto has one member. That member has no section afterwards. Its invitations and responses stay.", in German "Alto hat ein Mitglied. Es steht danach ohne Register da. Seine Einladungen und Rückmeldungen bleiben."

#### Scenario: Text without members
- **WHEN** an organizer opens the form of Alto while it has no member
- **THEN** the page says "Alto has no member.", in German "Alto hat kein Mitglied."

#### Scenario: Members do not load
- **WHEN** an organizer opens the form of Alto and `GET /api/members` fails
- **THEN** the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", and the button "Delete section" is disabled

#### Scenario: Members fail during the withdraw period
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members and `GET /api/members` fails during the withdraw period
- **THEN** the text keeps "Alto has 22 members.", the deletion goes through after ten seconds and the list opens with "Alto was deleted. 22 members now have no section."

## ADDED Requirements

### Requirement: Members without a section
Below the list of sections a line SHALL say how many members, active or not, have no section, followed by the link "Show these", in German "Diese anzeigen", to the member list at `/members?sections=none`. The line SHALL be missing while every member has a section and while no section exists.

#### Scenario: Members without a section
- **WHEN** an organizer opens the list of sections while 8 members, one of them inactive, have no section
- **THEN** below the list the page says "8 members have no section.", in German "8 Mitglieder haben kein Register.", and the link "Show these", in German "Diese anzeigen", points to `/members?sections=none`

#### Scenario: One member without a section
- **WHEN** an organizer opens the list of sections while one member has no section
- **THEN** below the list the page says "One member has no section.", in German "Ein Mitglied hat kein Register."

#### Scenario: Show these
- **WHEN** an organizer follows "Show these", in German "Diese anzeigen"
- **THEN** the member list opens with the chip "No section" chosen and shows only the members without a section

#### Scenario: Every member has a section
- **WHEN** an organizer opens the list of sections while every member has a section
- **THEN** the page shows no line about members without a section

#### Scenario: No section exists
- **WHEN** an organizer opens the list while no section exists and members exist
- **THEN** the page shows "No sections yet", in German "Noch keine Register", and no line about members without a section

### Requirement: Narrow form of a section
The form of a section, with its section "Delete section" and the text below its heading, SHALL scroll only vertically at a width of 320 px and at a width of 390 px with text at 200 %.

#### Scenario: Form at 320 px and at 200 %
- **WHEN** the form of a section whose name has 100 characters and that has 22 members is shown at 320 px with text at 100 % and at 390 px with text at 200 %
- **THEN** `document.documentElement.scrollWidth` is not larger than its `clientWidth`
