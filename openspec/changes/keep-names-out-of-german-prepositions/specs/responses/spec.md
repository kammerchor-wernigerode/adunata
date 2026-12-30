# Spec Delta

## MODIFIED Requirements

### Requirement: Dialog of "Notify line-up" on the overview
The button SHALL open a shadcn `Dialog` with the title "Notify the line-up?", in German "Mitwirkende benachrichtigen?", the text "4 members of the line-up receive the invitation to {title}.", in German "4 Mitwirkende bekommen die Einladung zum Treffen {title}.", and below it the names as text, joined as places are joined. With more than twelve names they SHALL stand behind "Show names", in German "Namen zeigen". It SHALL offer "Notify", in German "Benachrichtigen", and "Back", in German "Zurück".

#### Scenario: Dialog with four names
- **WHEN** an organizer chooses "Notify line-up (4)" on the overview of "Probe"
- **THEN** a dialog opens with "Notify the line-up?", "4 members of the line-up receive the invitation to Probe.", the four names joined with "and", "Notify" and "Back", and no mail is queued

#### Scenario: Many names
- **WHEN** an organizer opens the dialog for 13 members
- **THEN** the names stand behind "Show names", and choosing it shows all 13

### Requirement: Gathering in a project without members
An open gathering in a project without invitations SHALL show, in place of the summary and the list, the section "Nobody at this gathering yet", in German "Noch niemand an diesem Treffen", with "Whoever is in the line-up of {name} stands here.", in German "Wer im Projekt {name} mitwirkt, steht hier.", the link "To the project", in German "Zum Projekt", in the look of a `primary` button, and "Set line-up" with the variant `outline`, side by side in a wide container and below each other in a narrow one.

#### Scenario: One project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium without invitations
- **THEN** the page shows "Nobody at this gathering yet", "Whoever is in the line-up of Weihnachtsoratorium stands here.", "To the project", which opens the page of the project, and "Set line-up", and no summary

### Requirement: Gathering in two projects without members
For an open gathering in two projects without any invitation `{name}` in the sentence of "Nobody at this gathering yet" SHALL join both names as places are joined, in German after "in den Projekten", each project SHALL get a link of its own in place of "To the project" that reads its name, and "Set line-up" SHALL split into one link per project, as in "Set line-up in two projects".

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion without invitations
- **THEN** the page reads "Whoever is in the line-up of Weihnachtsoratorium and Passion stands here.", in German "Wer in den Projekten Weihnachtsoratorium und Passion mitwirkt, steht hier.", and shows the links "Weihnachtsoratorium", "Passion", "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion"

### Requirement: Page "Line-up at this gathering"
The page SHALL live at `/gatherings/<id>/line-up` in the whole frame. Its heading `h1` and its browser tab SHALL read "Line-up at {title}", in German "Mitwirkende am Treffen {title}", with the days of the gathering muted below. A gathering in no project, a cancelled one and an ended one SHALL redirect to its overview. A failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Set the line-up at this gathering" on the overview of "Stimmprobe"
- **THEN** the page "Line-up at Stimmprobe" opens with the browser tab of the same name and the days of the gathering below the heading

#### Scenario: Gathering in no project
- **WHEN** an organizer opens `/gatherings/<id>/line-up` for a gathering in no project, a cancelled one or an ended one
- **THEN** the overview of that gathering opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route
