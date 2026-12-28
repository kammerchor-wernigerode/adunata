## MODIFIED Requirements

### Requirement: Page "Edit line-up"
The page SHALL live at `/projects/<id>/line-up` in the whole frame. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende von {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page "Edit line-up" on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in the whole frame. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} in {project}". The sections "Gatherings", "Link to the project" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings", "Link to the project" and "Line-up" follow

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page of Clara Grün in Weihnachtsoratorium on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

### Requirement: Page behind a link to a project
The page SHALL live at `/project` in the narrow frame. Its header SHALL show the name of the ensemble and the choice of language and no navigation. With a session it SHALL also show the link of "Link to the gatherings outside the organizer area" of `user-interface`. The browser tab SHALL name the project. The page SHALL say "Maybe" and "take part" and never "tentative".

#### Scenario: Open the link
- **WHEN** an asked member opens the link to the project Weihnachtsoratorium
- **THEN** the page stands in the narrow frame, its header has no navigation and the browser tab starts with "Weihnachtsoratorium"

#### Scenario: Open the link with a session
- **WHEN** a signed-in organizer opens a link to the project Weihnachtsoratorium
- **THEN** the header shows the name of the ensemble, "To the gatherings", in German "Zu den Treffen", and the choice of language, and no navigation
