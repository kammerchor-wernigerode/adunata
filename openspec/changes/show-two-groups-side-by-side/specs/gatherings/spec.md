# Spec Delta

## ADDED Requirements

### Requirement: Form of a gathering in two groups
From a window of 74rem the form of a gathering SHALL show its data at the left and the field "Projects", in German "Projekte", with its preview at the right, as "Pages with two groups" of `user-interface` describes. It SHALL do so only while it shows the field. The form SHALL stay one card with a line of 1 px in the separator colour in the middle between the groups. The fields at the left SHALL be as wide as in the form with one group.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the form of a new gathering in an instance with a current project at 1184 px and at 1183 px, in a browser whose scroll bar takes no room
- **THEN** at 1184 px "Projects" stands right of "Title" in the same card, both names start at the same height within 1 px, and one line of 1 px stands between the groups
- **AND** at 1183 px "Projects" stands above "Title" in a card 34rem wide without that line
- **AND** the field "Title" has the same left edge and the same width at both widths within 1 px

#### Scenario: Card on a wide screen
- **WHEN** an organizer opens the form of an existing gathering in an instance with a current project at 1920 px
- **THEN** its card is 62rem wide and starts at the left edge of the main heading

#### Scenario: No project
- **WHEN** an organizer opens the form of a new gathering at 1920 px, once in an instance without projects and once in an instance with only past projects
- **THEN** the form is a card 34rem wide that starts with "Title", with no line and nothing beside it

#### Scenario: Long list of projects
- **WHEN** an organizer opens "More projects (8)", in German "Weitere Projekte (8)", at 1280 px
- **THEN** no field at the left changes its place

#### Scenario: Window changes while the form is in use
- **WHEN** an organizer ticks a project and enters a title at 1280 px, and the window narrows to 1000 px and widens again
- **THEN** the tick, the title and the focus stay

### Requirement: Buttons and messages of the form in two groups
While the form of a gathering shows two groups, its buttons SHALL stand at the left below the data and the message of a refused save below the buttons. The notice after saving SHALL stand at the right above the field "Projects", in German "Projekte". With one group the notice SHALL stand above the first field.

#### Scenario: Save and add another in a wide window
- **WHEN** an organizer chooses "Save & add another", in German "Speichern & Weiter", at 1280 px in an instance with a current project
- **THEN** the notice stands at the right above "Projects", and "Title" keeps its place in the card

#### Scenario: Long word in the title
- **WHEN** an organizer chooses "Save & add another" for a gathering with the title "Jahreshauptversammlungsprobenwochenende" at 1184 px
- **THEN** the title breaks inside the notice, and the page does not scroll sideways

#### Scenario: Save and add another in a narrow window
- **WHEN** an organizer chooses "Save & add another" at 390 px in an instance with a current project
- **THEN** the notice stands above "Projects", and "Projects" stands above "Title"

#### Scenario: Unexpected failure
- **WHEN** saving fails with status 500 at 1280 px
- **THEN** the message stands at the left below the buttons

### Requirement: One group in the step "Check the change"
The step "Check the change", in German "Änderung prüfen", SHALL show one group in the narrow column at every width.

#### Scenario: Step on a wide screen
- **WHEN** saving a gathering opens the step "Check the change" at 1920 px
- **THEN** its card is 34rem wide and has nothing beside it

### Requirement: Order of the focus in the form of a gathering
In two groups too the focus SHALL run through the whole field "Projects", in German "Projekte", at the right first and then through the data at the left from "Title" on. This order SHALL hold only while the right group holds nothing to fill in but the whole field "Projects" and both groups can be filled in any order. A change that adds a field at the right or makes one group depend on the other SHALL decide the order anew.

#### Scenario: Tab through the form
- **WHEN** an organizer presses Tab repeatedly from the main heading of the form of a new gathering, in an instance with two current projects, at 1280 px and at 390 px
- **THEN** at both widths the focus goes to both checkboxes of "Projects" and then to "Title"

#### Scenario: Content of the right group
- **WHEN** someone looks for controls in the right group of the form of a gathering before anything is saved
- **THEN** all of them belong to the `fieldset` with the `legend` "Projects", and no element of the form has a `tabindex` above 0

#### Scenario: Data before projects
- **WHEN** an organizer fills in the data at 1280 px, then ticks a project and saves, and does so once more with the tick first
- **THEN** both times the gathering is stored with the same data and the ticked project
