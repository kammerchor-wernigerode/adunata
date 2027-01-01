# Spec Delta

## ADDED Requirements

### Requirement: Scroll position after a failed send of the dialog "Invite asked members again?"
With one or two members, the dialog SHALL scroll to the message of a failed send only when the message appears or the list changes between scrolling and full height. Message and buttons SHALL then be visible as a whole, or the message SHALL start at the top of the dialog where both do not fit. Other changes of size SHALL leave the scroll position alone. A focused checkbox SHALL stay in view instead, and so SHALL a button with keyboard focus, except when the message appears.

#### Scenario: Member unticked after a failed send
- **WHEN** the whole dialog scrolls with two members, a send has failed, the organizer scrolls up and clears a tick in a browser that does not focus a pressed checkbox, and the question then wraps onto another number of lines while the list keeps its full height
- **THEN** the dialog does not scroll to its end, and the pressed checkbox is visible as a whole

#### Scenario: Window changes after the organizer scrolled up
- **WHEN** the whole dialog scrolls, a send started with the pointer has failed, the organizer scrolls to the title and the height of the window changes while the list keeps its full height
- **THEN** the title stays visible as a whole

#### Scenario: Message and buttons higher than the dialog
- **WHEN** a send fails, started once with the pointer and once with Enter, in a window so low that message and buttons together are higher than the dialog
- **THEN** the upper edge of the message is visible at the top of the dialog without the organizer scrolling, and the dialog scrolls on to "Back" and "Invite again"

#### Scenario: Second failed send
- **WHEN** message and buttons together are higher than the dialog, a send has failed, the organizer scrolls on to the buttons and sends again with Enter, and the second send fails at once with the same message
- **THEN** the upper edge of the message is visible at the top of the dialog, and a later change of the height of the window that leaves the list at its full height does not move a dialog that the organizer has scrolled to its title and in which no control has the focus

### Requirement: Room for the list of the dialog "Invite asked members again?" beside a scroll bar
With one or two members, whether the list or the whole dialog scrolls SHALL NOT depend on whether the dialog showed a scroll bar before. This SHALL hold also where scroll bars take up width. Only where the room for the list is within 2 px of the height at which the part that scrolls changes MAY the dialog keep the part that scrolled before.

#### Scenario: Window grows again
- **WHEN** scroll bars take up width, the dialog opens with two members whose last names have 100 characters in a window where the list scrolls and the dialog does not, the window becomes so low that the whole dialog scrolls and then grows back to its first size
- **THEN** the list scrolls, the dialog does not, and the title, "Back" and "Invite again" are visible as a whole at the same time

#### Scenario: Question that wraps beside a scroll bar
- **WHEN** scroll bars take up width, the question needs one more line in a dialog narrowed by a scroll bar, and the dialog opens in a window and once more reaches the same size of the window from a lower one
- **THEN** the same part scrolls both times, either the list or the whole dialog

## MODIFIED Requirements

### Requirement: Size of the dialog "Invite asked members again?"
A list that does not fit SHALL scroll inside the dialog for any number of members, so that text and buttons stay in view. A list that fits SHALL take no more height than its rows need. Only where text and buttons leave no room for the list, such as with enlarged text, MAY the whole dialog scroll. One or two members SHALL then show as whole rows. When their room changes, a focused checkbox SHALL stay in view, and so SHALL a button with keyboard focus, except when the message of a failed send appears. The dialog SHALL never scroll sideways or cut a name.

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
- **WHEN** the dialog shows two members with last names of 100 characters at 320 px, sending fails, the message takes the last room of the list or the list had no room before, and message and buttons fit into the dialog together
- **THEN** the message, "Back" and "Invite again" are visible as a whole without the organizer scrolling

#### Scenario: Three members with enlarged text
- **WHEN** the dialog shows three members, two of them with last names of 100 characters, at 390 × 844 px with text at 200 %
- **THEN** the list is 8 rem high and scrolls, and each checkbox can be reached with its focus mark visible as a whole
