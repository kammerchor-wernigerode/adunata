## MODIFIED Requirements

### Requirement: Bar of the form of a section
"Save" and "Cancel" SHALL stand in a bar at the lower edge of the form, set apart by an edge, which sticks to the bottom of the window while the list scrolls, as "Bar of the page "Edit line-up"" of the projects describes. The bar SHALL hold the region with `role="alert"` of the form above the buttons. The bar SHALL lie outside the group "Members", in German "Mitglieder", so that a screen reader does not announce "Save", "Cancel" or the error of the form as part of that group. When the list "Members" appears or disappears, the bar SHALL stay the same element, and a focus on "Save" or "Cancel" SHALL stay on that button.

#### Scenario: Bar sticks while the list scrolls
- **WHEN** an organizer opens the form of a section at 1280 by 720 px while 100 members exist and scrolls to the middle of the list
- **THEN** "Save" and "Cancel" stand fully visible at the bottom of the window, with an edge above them

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row of the list
- **THEN** the checkbox stands fully above the bar

#### Scenario: Bar outside the group "Members"
- **WHEN** an organizer opens the form of Alto while members exist
- **THEN** the group with the name "Members", in German "Mitglieder", holds no button "Save" or "Cancel" and no region with `role="alert"` of the form

#### Scenario: Focus stays while the list disappears
- **WHEN** the focus is on "Save" on the form of Alto and a new load of `GET /api/members` fails, so that the list "Members" disappears
- **THEN** the focus is still on the same button "Save"

#### Scenario: Focus stays while the list appears
- **WHEN** the focus is on "Save" on the form of Alto while the list "Members" does not show, and a new load of `GET /api/members` succeeds, so that the list appears
- **THEN** the focus is still on the same button "Save"

### Requirement: Cards of the form of a section
The field "Name" SHALL stand in a card of its own. The legend, the hint, the search, the choice "Show" and the status line of the list "Members" SHALL stand on the page colour below it, and the rows in a card below them that ends with the bar. While the form shows no list, the bar SHALL end the card of the field "Name". The bar SHALL end a card by its look while it lies outside the group "Members" as "Bar of the form of a section" asks. The card SHALL have no bottom edge of its own, the edge on top of the bar SHALL be the only line between them, no gap SHALL stand between them and the bar SHALL be as wide as the card.

#### Scenario: Cards of the form
- **WHEN** an organizer opens the form of a section while members exist
- **THEN** the field "Name" stands in a card of its own, the legend, the hint, the search, the choice "Show" and the status line of the list "Members" stand on the page colour below it and the rows stand in a card below them that ends with the bar

#### Scenario: Form without a list
- **WHEN** an organizer opens the form of a section while the form shows no list
- **THEN** the bar ends the card of the field "Name"

#### Scenario: Bar joins the card of the rows
- **WHEN** an organizer opens the form of Alto while members exist, at 1280 px and at 320 px wide, with the list scrolled to its end
- **THEN** the top of the bar equals the bottom of the card of the rows, the left and right of the bar equal those of the card, and the card has a bottom edge of 0 px

#### Scenario: Bar joins the card of the field "Name"
- **WHEN** an organizer opens the form of a section while no member exists, at 1280 px and at 320 px wide
- **THEN** the top of the bar equals the bottom of the card of the field "Name", the left and right of the bar equal those of the card, and the card has a bottom edge of 0 px

### Requirement: Single opening of the list after deleting a section
The list SHALL open once, with the alert, also when the members answer late or fail to load after the deletion. From the request to delete until the list opens, the text about the members of the section SHALL keep the number it showed when the request was sent, also when the members answer before the sections.

#### Scenario: Members answer late after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members and `GET /api/members` answers late after the deletion
- **THEN** the list opens once, with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register."

#### Scenario: Members answer before the sections after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members, and after the deletion `GET /api/members` answers while `GET /api/sections` has not answered yet
- **THEN** in that gap the form still says "Alto has 22 members." and does not say "Alto has no member.", in German "Alto hat kein Mitglied.", and the list opens once with "Alto was deleted. 22 members now have no section."

#### Scenario: Members fail to load after the deletion
- **WHEN** an organizer deletes Alto while it has 22 members and `GET /api/members` fails after the deletion
- **THEN** the list opens once, with "Alto was deleted. 22 members now have no section.", in German "Alto ist gelöscht. 22 Mitglieder haben jetzt kein Register."

### Requirement: Failed load of the members text
The warning during the withdraw period SHALL stay as "Notice while a section is deleted" describes. When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the text and the button "Delete section" SHALL be disabled until the text shows. During the withdraw period and the deletion the text SHALL keep the number it showed when the period started, even when the members fail to load meanwhile.

#### Scenario: Members do not load
- **WHEN** an organizer opens the form of Alto and `GET /api/members` fails
- **THEN** the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", and the button "Delete section" is disabled

#### Scenario: Members fail during the withdraw period
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members and `GET /api/members` fails during the withdraw period
- **THEN** the text keeps "Alto has 22 members.", the deletion goes through after ten seconds and the list opens with "Alto was deleted. 22 members now have no section."

#### Scenario: Deletion withdrawn while the members fail
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails during the withdraw period and the organizer presses "Withdraw deletion", in German "Löschen widerrufen"
- **THEN** no request to delete goes out, the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", in place of the text and the button "Delete section" is disabled
