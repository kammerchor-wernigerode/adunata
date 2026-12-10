## MODIFIED Requirements

### Requirement: Page actions of gatherings
The gathering list SHALL offer "Create project", in German "Projekt anlegen", with the variant `outline`, followed by "Create gathering", in German "Treffen anlegen", with the variant `primary`, as the page actions in the page header. Both SHALL stand also without any project. The page of a gathering SHALL offer "Edit gathering" as the page action in the page header. The page actions SHALL sit at the top right on the line of the main heading, outside the heading. When heading and actions do not fit on one line, the actions SHALL wrap below the heading. The page of a gathering that is cancelled or has ended SHALL offer no page action.

#### Scenario: Create gathering in the header
- **WHEN** an organizer opens the gathering list
- **THEN** the link "Create project" is the first control after the main heading outside the heading and the link "Create gathering" follows it. The heading still names the page and the browser tab

#### Scenario: Create project opens the form
- **WHEN** an organizer chooses "Create project" on the gathering list
- **THEN** the form of a new project opens at `/projects/new`

#### Scenario: Edit gathering in the header
- **WHEN** an organizer opens a gathering that is neither cancelled nor ended
- **THEN** the link "Edit gathering" is the first control after the main heading outside the heading. Span, location and description follow below the header

#### Scenario: No edit for an ended or cancelled gathering
- **WHEN** an organizer opens a gathering that has ended or is cancelled
- **THEN** the page shows no link "Edit gathering"

## ADDED Requirements

### Requirement: Alert after deleting a project
After a project was deleted, the gathering list SHALL show a success alert below its head that names the project, such as "Weihnachtsoratorium was deleted.", in German "Weihnachtsoratorium ist gelöscht.", and SHALL move the focus to it. Opening the gathering list any other way SHALL show no such alert.

#### Scenario: After a deletion
- **WHEN** the deletion of the project Weihnachtsoratorium has ended
- **THEN** the gathering list shows "Weihnachtsoratorium was deleted." with the focus on it

#### Scenario: Open from the header
- **WHEN** an organizer opens the gathering list through the entry "Gatherings"
- **THEN** the page shows no alert about a deleted project
