# Spec Delta

## MODIFIED Requirements

### Requirement: Shape of a skeleton
A skeleton SHALL have the shape of the content it stands for: the same cards, and each bar with the line height of the text it stands for. On a visit after the first on a device, its parts down to the start of the first list SHALL not move when the data arrive, except below a line that "Known and unknown lines of a skeleton" lets come later and below the actions of the summary where the estimate of "Place of the actions in the skeleton of the summary" is wrong.

#### Scenario: Cards stay in place
- **WHEN** an organizer has opened an open gathering without a project and with pending members who can be reminded before, opens it again in a new session of the browser at 1280 px and at 390 px and the responses arrive after their skeleton and after the gathering list
- **THEN** the card of the summary, the staffing block, the search field, the filters, the choices "Sort by" and "Group by", the line with the number of members, the heading of the first group and its card have the same top edge before and after, within 1 px

#### Scenario: Page opened from the gathering list stays in place
- **WHEN** an organizer has opened the responses of a gathering on the device before and opens an open gathering with a deadline, a title and a description that take several lines on a phone, no project and pending members who can be reminded from the gathering list at 1280 px and at 390 px, and the gathering arrives after the skeleton of the page
- **THEN** the links to the previous and the next gathering, the place, the title, the day strip, the deadline, the description and the parts of the responses have the same top edge before and after, within 1 px

## ADDED Requirements

### Requirement: Known and unknown lines of a skeleton
In the head of a page and in an area, a skeleton SHALL show each optional line that the data on the client already tell, and a known text SHALL take as many lines as on the loaded page. It SHALL leave out a line or a button whose presence only the missing answer tells, and an unknown text that always exists SHALL take one line. What stands below these MAY move when the answer arrives. The loaded page SHALL keep no room for a line that it does not show.

#### Scenario: Gathering without a deadline and a description from the list
- **WHEN** an organizer opens an open gathering without a deadline and a description and with pending members who can be reminded from the gathering list and the skeleton of the page shows
- **THEN** the skeleton of the responses stands directly below the day strip, and the parts of the head and of the responses have the same top edge after the gathering has arrived, within 1 px

#### Scenario: Cancelled gathering from the list
- **WHEN** an organizer opens a cancelled gathering from the gathering list and the skeleton of the page shows
- **THEN** the skeleton holds a line for the statement that the gathering is cancelled and no place for the button to edit

#### Scenario: Direct visit
- **WHEN** an organizer opens the address of an open gathering with a deadline, a description and a title and a place of one line directly, and neither the gathering nor the gathering list has arrived
- **THEN** the skeleton shows the links to the previous and the next gathering, the place, the title, the day strip and the responses, without a place for the button to edit, the deadline, the description or the actions of the summary
- **AND** once the gathering arrives, the links, the place and the title stand where they stood, and the day strip, the deadline and the description follow below them

#### Scenario: Gathering list arrives before the gathering
- **WHEN** the skeleton of a direct visit stands and the gathering list arrives before the gathering
- **THEN** the skeleton takes over the lines that the list tells

#### Scenario: Responses without groups
- **WHEN** an organizer has chosen "Nothing" under "Group by" for a gathering and the skeleton of its responses shows in the same session
- **THEN** it holds no heading of a group

### Requirement: Place of the actions in the skeleton of the summary
The skeleton of the responses SHALL show a place for the actions of the summary when the gathering still takes reminders and the gathering list counts pending members. The list does not tell who can be reminded or notified or whose mail failed, so this place is an estimate, and what stands below it MAY move where the estimate is wrong.

#### Scenario: Pending members
- **WHEN** the skeleton of the responses shows for an open gathering whose deadline has not passed and the gathering list counts 4 pending members
- **THEN** the skeleton holds a place for a button in the summary

#### Scenario: Everyone has answered
- **WHEN** the skeleton of the responses shows for an open gathering and the gathering list counts no pending member
- **THEN** the skeleton holds no place for a button in the summary

### Requirement: Place of the window while a page loads
When the skeleton of a page appears after a press, the window SHALL stand at the top of the page, also when the page before was scrolled or the focus goes to the main area. Once the title is there, the window SHALL stand at the top too, so it does not move for a person who has not scrolled.

#### Scenario: Press far down in the list
- **WHEN** an organizer scrolls down the gathering list, presses a gathering and the skeleton of its page appears
- **THEN** the window stands at the top of the page and the main area has the focus
- **AND** the window still stands at the top once the gathering has arrived and its title has the focus
