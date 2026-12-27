## MODIFIED Requirements

### Requirement: Page "Line-up at this gathering"
The page SHALL live at `/gatherings/<id>/line-up` in the whole frame. Its heading `h1` and its browser tab SHALL read "Line-up at {title}", in German "Mitwirkende an {title}", with the days of the gathering muted below. A gathering in no project, a cancelled one and an ended one SHALL redirect to its overview. A failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit the line-up at this gathering" on the overview of "Stimmprobe"
- **THEN** the page "Line-up at Stimmprobe" opens with the browser tab of the same name and the days of the gathering below the heading

#### Scenario: Gathering in no project
- **WHEN** an organizer opens `/gatherings/<id>/line-up` for a gathering in no project, a cancelled one or an ended one
- **THEN** the overview of that gathering opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route
