## ADDED Requirements

### Requirement: One label per action
Every button and every link that starts an action or opens a page to do so SHALL have the same label for the same action on every page. A label SHALL stand for one action only, so two different actions never share a label. The label SHALL not depend on the data that the action finds, such as an empty line-up.

#### Scenario: Line-up of a project from two pages
- **WHEN** an organizer opens the page of a project and the overview of an open gathering that is only in this project
- **THEN** both offer a link with the label "Set line-up", in German "Mitwirkende festlegen", and both links open the page `/projects/<id>/line-up` of this project

#### Scenario: Empty line-up and line-up with members
- **WHEN** an organizer opens the page of a project without members in the line-up and the page of a project with 25 members in it
- **THEN** both pages offer "Set line-up" without an explaining text next to it

#### Scenario: "Add member" means a new person
- **WHEN** an organizer opens the member list, the page of a project and the overview of an open gathering in a project
- **THEN** only the member list offers "Add member", in German "Mitglied hinzufügen", and it opens the form for a new member at `/members/new`

### Requirement: Object in the label of an action
An action SHALL take the object of its page, so its label MAY leave that object out. Where the page does not make the object clear, the label SHALL name it.

#### Scenario: Page of a project
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium
- **THEN** the link to the page of its line-up reads "Set line-up", without the name of the project

#### Scenario: Gathering in two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion
- **THEN** the links read "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion", in German "Mitwirkende im Projekt Weihnachtsoratorium festlegen" and "Mitwirkende im Projekt Passion festlegen"

### Requirement: Same action on another object
The label of the same action on another object SHALL keep the verb, the word for the people and the place of a number. A question before the action SHALL name the object. A new label SHALL take the words that the texts of Adunata already use for the action.

#### Scenario: Line-up of a project and of one gathering
- **WHEN** an organizer opens the overview of an open gathering in one project
- **THEN** it offers "Set line-up" for the project and "Set the line-up at this gathering", in German "Mitwirkende an diesem Treffen festlegen", for this gathering only, with the same verb and the same word for the people

#### Scenario: Question names the object
- **WHEN** an organizer presses "Delete member" on the form of Anna Bergmann and "Delete project" on the form of the project Passion
- **THEN** both labels have the verb "Delete" and the questions read "Delete Anna Bergmann?" and "Delete Passion?"

## MODIFIED Requirements

### Requirement: List controls on the page colour
Controls that act on a list, such as search, filters and sorting, SHALL stand on the page colour and be filled with it, also while they are disabled. The same controls inside a form SHALL keep the surface colour, except that a disabled search field there has the look of a disabled field. The buttons "Previous" and "Next", in German "Zurück" and "Weiter", that turn the pages of a list are no such controls and SHALL keep the surface colour and an edge.

#### Scenario: Controls of the member list
- **WHEN** an organizer opens the member list in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the trigger "More filters" and each of the chips "All", "Active" and "Inactive" and the section chips that is not chosen have the computed background colour of the page, and a chosen chip shows the selected surface

#### Scenario: Controls of the overview of a gathering
- **WHEN** an organizer opens the overview of a gathering in light and in dark colours at 390 px with "More filters", in German "Weitere Filter", expanded
- **THEN** the search field, the status chips, the trigger "More filters", each chip of sections, beds and cars that is not chosen and the selects "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", have the computed background colour of the page

#### Scenario: Order of the list of gatherings
- **WHEN** an organizer opens the list of gatherings in light and in dark colours
- **THEN** the chip "By project" or "By date", in German "Nach Projekt" or "Nach Datum", that is not chosen has the computed background colour of the page and the chosen one shows the selected surface

#### Scenario: Same controls inside a form
- **WHEN** an organizer opens the page "Set line-up", in German "Mitwirkende festlegen", of a project at `/projects/:id/line-up`
- **THEN** its search field and its chips that are not chosen have the computed background colour of a card, not of the page

#### Scenario: Paging buttons on the surface colour
- **WHEN** an organizer opens the second page of a member list longer than one page in light and in dark colours
- **THEN** the buttons "Previous" and "Next", in German "Zurück" and "Weiter", have the computed background colour of a card and an edge of 1 px

#### Scenario: Edge and forced colours stay
- **WHEN** the operating system forces its own colours and an organizer opens the member list
- **THEN** the search field, the chips and the trigger "More filters" still show their edge of 1 px, and a chosen chip its edge of 3 px in the colour of the system for a selection
