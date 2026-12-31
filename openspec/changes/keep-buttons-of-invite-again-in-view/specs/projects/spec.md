# Spec Delta

## MODIFIED Requirements

### Requirement: Size of the dialog "Invite asked members again?"
A list that does not fit SHALL scroll inside the dialog for any number of members, so that text and buttons stay in view. A list that fits SHALL take no more height than its rows need. Only where text and buttons leave no room for the list, such as with enlarged text, MAY the whole dialog scroll. One or two members SHALL then show as whole rows. When their room changes, a focused checkbox and a button with keyboard focus SHALL stay in view. The dialog SHALL never scroll sideways or cut a name.

#### Scenario: Sixty members
- **WHEN** the dialog opens with 60 members at 1280 × 800 px and at 390 × 844 px
- **THEN** "Back" and "Invite again" are visible without scrolling, before and after the list is scrolled to its last member

#### Scenario: Keyboard
- **WHEN** an organizer moves the focus with Tab to the last of 60 checkboxes
- **THEN** the list has scrolled, and the checkbox and its focus mark are visible as a whole

#### Scenario: Long names
- **WHEN** a member has a last name of 100 characters without spaces and the project a name of the same length, at 320 px and at 390 px with text at 200 %
- **THEN** both names are visible as a whole, every control can be reached and nothing scrolls sideways

#### Scenario: Two members with long names
- **WHEN** the dialog opens at 320 × 568 px with two members whose last names have 100 characters without spaces and the name of the project fits on one line
- **THEN** the title, "Back" and "Invite again" are visible as a whole at the same time, the list scrolls to the end of the second name and the dialog itself does not scroll

#### Scenario: Short list
- **WHEN** the dialog opens at 390 × 844 px with one member, and once more with two, whose names each fit on one line
- **THEN** the list ends right below its last row and does not scroll

#### Scenario: Few members with enlarged text
- **WHEN** the dialog shows one or two members, with short names or with last names of 100 characters, at 390 × 844 px with text at 200 %
- **THEN** the whole dialog scrolls, the list shows every row at its full height and does not scroll itself, and each checkbox can be reached with its focus mark visible as a whole

#### Scenario: Low window
- **WHEN** the dialog shows two members with last names of 100 characters at 320 px in a window that leaves 100 px for the list, which is less than one of its rows needs
- **THEN** the list scrolls and the dialog does not

#### Scenario: Window without room for the list
- **WHEN** the focus is on the second of two checkboxes in that window, the window becomes so low that text and buttons leave no room for the list, and then grows again
- **THEN** the list first shows both rows at their full height while the whole dialog scrolls, after that the list scrolls and the dialog does not, and the checkbox and its focus mark are visible as a whole each time

#### Scenario: Lost room without a failure
- **WHEN** the dialog shows its title, no sending has failed, the keyboard has not moved the focus and the window becomes so low that text and buttons leave no room for the list
- **THEN** the title stays visible as a whole

#### Scenario: Lost room with a focused button
- **WHEN** an organizer has moved the focus to "Back" with the keyboard and the window becomes so low that text and buttons leave no room for the list
- **THEN** "Back" and "Invite again" are visible as a whole

#### Scenario: Failed sending
- **WHEN** the dialog shows two members with last names of 100 characters at 320 px, sending fails and the message takes the last room of the list or the list had no room before
- **THEN** the message, "Back" and "Invite again" are visible as a whole without the organizer scrolling, because the dialog scrolls to its end

#### Scenario: Three members with enlarged text
- **WHEN** the dialog shows three members, two of them with last names of 100 characters, at 390 × 844 px with text at 200 %
- **THEN** the list is 8 rem high and scrolls, and each checkbox can be reached with its focus mark visible as a whole
