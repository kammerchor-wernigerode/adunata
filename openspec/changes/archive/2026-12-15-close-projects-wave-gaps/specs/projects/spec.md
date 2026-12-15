## MODIFIED Requirements

### Requirement: Page of a project
The page SHALL live at `/projects/<id>` in listing width and SHALL have no tiles and no key figures. Its head SHALL show the name as `h1` and directly below it, muted, the span and the number of gatherings as one block with the name, such as "Fri, December 4 – Sun, December 20, 2026, 4 gatherings", in German "Fr., 4. – So., 20. Dezember 2026, 4 Treffen", with the span as `gathering-saved` writes it and the number as `gatherings-count` writes it. Without a gathering the head SHALL show no line below the name, because the section "Gatherings" says that the project has none. To the right SHALL stand "Edit project", in German "Projekt bearbeiten", with the variant `outline`, which opens the form of the project. In a narrow container the action SHALL break below the block and never between name and line. Below the head SHALL stand the notice after an action. Then SHALL follow the description in reading width with its line breaks. A description over 600 characters SHALL show eight lines and the button "Full description", in German "Ganze Beschreibung", which shows the rest. Without a description that part SHALL be left out. The browser tab SHALL show the name of the project. A deleted or unknown project SHALL redirect to the gathering list. A failed load of the page SHALL show the error of the route.

#### Scenario: Project without a description
- **WHEN** an organizer opens the page of a project without a description and without a gathering
- **THEN** the page shows the name as `h1`, "Edit project" and no part for a description, and the text "No gatherings yet" stands on the page exactly once, at the start of "No gatherings yet. Create one or tick this project in the form of an existing gathering." in the section "Gatherings"

#### Scenario: Span and number in the head
- **WHEN** an organizer opens the page of a project with 4 gatherings from 4 to 20 December 2026
- **THEN** the line below the name reads "Fri, December 4 – Sun, December 20, 2026, 4 gatherings"

#### Scenario: Long description
- **WHEN** an organizer opens the page of a project with a description of 2000 characters
- **THEN** the description shows eight lines and the button "Full description", and pressing it shows the whole description with its line breaks

#### Scenario: Description changed elsewhere
- **WHEN** the page of a project shows a short description and a refetch brings a description of 2000 characters
- **THEN** the description shows eight lines and the button "Full description"

#### Scenario: Browser tab
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** the title of the document names Weihnachtsoratorium

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>` for an id that no project has
- **THEN** the gathering list opens

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in listing width. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} in {project}". Below the heading it SHALL show, muted, "in the line-up", in German "wirkt mit", or for an inactive member "in the line-up, inactive", in German "wirkt mit, inaktiv". The sections "Gatherings" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings" and "Line-up" follow

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up
- **THEN** the line below the heading reads "in the line-up, inactive"

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page of Clara Grün in Weihnachtsoratorium on a screen 1280 px wide
- **THEN** the content and the header share the listing width

### Requirement: Page "Edit line-up"
The page SHALL live at `/projects/<id>/line-up` in listing width. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende von {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page "Edit line-up" on a screen 1280 px wide
- **THEN** the content and the header share the listing width

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Rows of the page "Edit line-up"
The page SHALL list every active member and every inactive member of the line-up, alphabetical by last name. Every row SHALL have a checkbox whose `label` holds the name in the weight 500 and, muted, the section. A member of the line-up SHALL be ticked when the page opens, and every other member SHALL not. A member who is not in the line-up SHALL show, to the right and muted, "joins", in German "kommt dazu", once ticked.

#### Scenario: Rows of members in and outside the line-up
- **WHEN** an organizer opens the page of a project whose line-up holds Clara, while Ben is active and outside the line-up and Dora is inactive and outside the line-up
- **THEN** the row of Clara has a ticked checkbox and reads "in the line-up", the row of Ben has an unticked checkbox and Dora has no row

#### Scenario: Ticked row
- **WHEN** an organizer ticks Ben
- **THEN** his row shows "joins"

#### Scenario: Weight of the names
- **WHEN** an organizer opens the page "Edit line-up"
- **THEN** the name in each row has the weight 500

### Requirement: Withdraw period of removing from the line-up
"Remove from the line-up" SHALL never ask. It SHALL turn into "Withdraw removal", in German "Herausnehmen widerrufen", with the seconds left for ten seconds, as "Withdraw instead of confirm" of `user-interface` describes. While the period runs a region with `role="status"` SHALL say that the member is removed shortly, that the button withdraws it and that the page of the project opens afterwards. While the time stands, the first sentence SHALL instead say that the member is not removed while the time stands still, and the other sentences SHALL stay.

#### Scenario: Start the period
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün
- **THEN** the button reads "Withdraw removal" with the seconds left behind `aria-hidden`, keeps the variant `outline` and the focus, "Pause the time" stands next to it, the region reads "Clara Grün will be removed shortly. Press the button again to withdraw it. The page of the project opens afterwards.", in German "Clara Grün wird gleich herausgenommen. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.", and no request goes out

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time"
- **THEN** the region reads "Clara Grün is not removed while the time stands still. Press the button again to withdraw it. The page of the project opens afterwards.", in German "Clara Grün wird nicht herausgenommen, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.", and after "Let the time run" it reads "Clara Grün will be removed shortly. Press the button again to withdraw it. The page of the project opens afterwards." again

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw removal" within ten seconds
- **THEN** no request goes out, Clara stays in the line-up and the region reads "Clara Grün stays in the line-up.", in German "Clara Grün wirkt weiter mit."

#### Scenario: Bar in forced colours
- **WHEN** the period runs with forced colours
- **THEN** the draining bar of the button is hidden

### Requirement: Deleting a project
The section "Delete project", in German "Projekt löschen", SHALL show one sentence of consequence below its heading. It SHALL start with "This also removes the line-up, the asked members and the links to the project.", in German "Das entfernt auch Mitwirkende, Angefragte und die Links zum Projekt.". For a project with several gatherings it SHALL then read "The 4 gatherings stay with everyone who stands at them.", in German "Die 4 Treffen bleiben mit allen, die daran stehen.", with the number of gatherings. For a project with one gathering it SHALL then read "The gathering stays with everyone who stands at it.", in German "Das Treffen bleibt mit allen, die daran stehen.". Deleting a project SHALL delete its line-up, its asked members with their stored declines and every link to it, and keep every invitation. Its button "Delete project" SHALL never ask for a confirmation. It SHALL turn into "Withdraw deletion", in German "Löschen widerrufen", with the seconds left for ten seconds, keep the variant `outline` and keep the focus. The number of seconds SHALL carry `aria-hidden`. While the period runs a region with `role="status"` SHALL read "Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards.", in German "Weihnachtsoratorium wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Liste der Treffen.". While the time stands, its first sentence SHALL read "Weihnachtsoratorium is not deleted while the time stands still.", in German "Weihnachtsoratorium wird nicht gelöscht, solange die Zeit steht.", and the other sentences SHALL stay. Pressing the button again SHALL keep the project and read "Weihnachtsoratorium stays.", in German "Weihnachtsoratorium bleibt.". When the period ends Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in a region with `role="alert"` of its own, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and waits ten seconds
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Withdraw
- **WHEN** an organizer presses "Delete project" and then "Withdraw deletion" within ten seconds
- **THEN** the project stays and the status region reads "Weihnachtsoratorium stays."

#### Scenario: Time stands
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and then "Pause the time"
- **THEN** the status region reads "Weihnachtsoratorium is not deleted while the time stands still. Press the button again to withdraw it. The list of gatherings opens afterwards.", and after "Let the time run" it reads "Weihnachtsoratorium will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards." again

#### Scenario: Sentence of consequence
- **WHEN** an organizer opens the form of a project with 4 gatherings, then of a project with one gathering and then of a project without a gathering
- **THEN** the section "Delete project" reads "This also removes the line-up, the asked members and the links to the project. The 4 gatherings stay with everyone who stands at them.", then "This also removes the line-up, the asked members and the links to the project. The gathering stays with everyone who stands at it." and then "This also removes the line-up, the asked members and the links to the project."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deleting removes asked members and links
- **WHEN** an organizer deletes a project with an asked member who declined one of its gatherings
- **THEN** the asked member, the stored decline and the link to the project are gone and the outbox of mails holds no new mail

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` in its own alert region and the form stays open
