## MODIFIED Requirements

### Requirement: Page "Edit line-up"
The page SHALL live at `/projects/<id>/line-up` in the whole frame. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende von {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page "Edit line-up" on a screen 1280 px wide
- **THEN** the content and the header share the wide frame

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Bar of the page "Edit line-up"
A bar at the bottom edge SHALL hold "Save", in German "Speichern", as `primary` and "Cancel", in German "Abbrechen", with a region with `role="alert"` above the buttons. The bar SHALL stick to the bottom of the window and SHALL not stick below a card width of 14 rem or in a window lower than 30rem. It SHALL never cover the focused checkbox, also with an error in it, because the bottom scroll padding of the page follows its height.

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row while the region of the bar shows an error
- **THEN** the checkbox stands fully above the bar

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in the whole frame. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} in {project}". The sections "Gatherings", "Link to the project" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings", "Link to the project" and "Line-up" follow

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page of Clara Grün in Weihnachtsoratorium on a screen 1280 px wide
- **THEN** the content and the header share the wide frame

### Requirement: Address of the form of a project
The form SHALL live at `/projects/new` for a new project and at `/projects/<id>/edit` for an existing one, in the narrow column. The form of a deleted or unknown project SHALL redirect to the gathering list, also when the project is deleted while its form is open and the organizer saves it.

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/edit` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Saved after a deletion elsewhere
- **WHEN** another organizer deletes the project Weihnachtsoratorium while its form is open and the organizer presses "Save"
- **THEN** the gathering list opens

### Requirement: Page of a project
The page SHALL live at `/projects/<id>` in the whole frame and SHALL have no tiles and no key figures. Its head SHALL show the name as `h1` and directly below it, muted, the span and the number of gatherings as one block with the name, such as "Fri, December 4 – Sun, December 20, 2026, 4 gatherings", in German "Fr., 4. – So., 20. Dezember 2026, 4 Treffen", with the span as `gathering-saved` writes it and the number as `gatherings-count` writes it.

#### Scenario: Span and number in the head
- **WHEN** an organizer opens the page of a project with 4 gatherings from 4 to 20 December 2026
- **THEN** the line below the name reads "Fri, December 4 – Sun, December 20, 2026, 4 gatherings"

### Requirement: Page behind a link to a project
The page SHALL live at `/project` in the narrow frame. Its header SHALL show the name of the ensemble and the choice of language and no navigation. The browser tab SHALL name the project. The page SHALL say "Maybe" and "take part" and never "tentative".

#### Scenario: Open the link
- **WHEN** an asked member opens the link to the project Weihnachtsoratorium
- **THEN** the page stands in the narrow frame, its header has no navigation and the browser tab starts with "Weihnachtsoratorium"
