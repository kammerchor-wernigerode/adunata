## MODIFIED Requirements

### Requirement: Withdraw instead of confirm
No dialog or second step SHALL ask "Are you sure?" before a deletion or a single removal, such as taking a member out of a line-up or off a gathering. The button of the action SHALL instead turn into a button that withdraws it for a period, and the action SHALL happen only when the period ends. The withdraw button SHALL name what it withdraws, such as "Withdraw deletion", in German "Löschen widerrufen", or "Withdraw removal", in German "Herausnehmen widerrufen". The button SHALL keep the neutral look of a button in both states.

During the period a second button SHALL stand next to the withdraw button and stop the time. It SHALL read "Pause the time", in German "Zeit anhalten", while the time runs and "Let the time run", in German "Zeit weiterlaufen lassen", while it stands, and SHALL carry no `aria-pressed`. It SHALL appear when the period starts and disappear when the period ends or is withdrawn. Only a press SHALL stop or run on the time, never pointer, hover or focus. Stopping SHALL hold the number of seconds and the bar together, and running on SHALL continue both from the rest. While the time stands, nothing SHALL be deleted or removed, however long it stands, and the form SHALL stay disabled. Leaving the page while the time stands SHALL send nothing. The withdraw button SHALL withdraw the action whether the time runs or stands. After a press the focus SHALL stay on the pressed button.

A visually hidden region with `role="status"` SHALL speak "The time stands still. Nothing happens until you let it run.", in German "Die Zeit steht. Nichts geschieht, bis du sie weiterlaufen lässt.", once on each stop and "The time runs again.", in German "Die Zeit läuft weiter.", once on each run on. No region SHALL speak on every second. Both buttons SHALL be at least 2.75rem high and wrap a long label. They SHALL stand side by side in a wide container and below each other in a narrow one.

#### Scenario: No question
- **WHEN** an organizer presses a button that deletes something or takes a member out
- **THEN** no dialog and no question appear, and the same place offers to withdraw the action

#### Scenario: Neutral button
- **WHEN** a button of a deletion or a removal shows either of its states
- **THEN** it has the look of a button with the variant `outline` and no warning colour

#### Scenario: Second button during the period
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen"
- **THEN** a button with the accessible name "Pause the time", in German "Zeit anhalten", the variant `outline` and no `aria-pressed` stands next to "Withdraw deletion", in German "Löschen widerrufen", and it is gone once the deletion is withdrawn or the period ends

#### Scenario: Removal names its withdraw button
- **WHEN** an organizer presses "Remove from the line-up" or "Take off this gathering"
- **THEN** the button reads "Withdraw removal" and "Pause the time" stands next to it

#### Scenario: Time stands
- **WHEN** an organizer presses "Delete member", waits three seconds, presses "Pause the time" and then waits 60 seconds
- **THEN** no request to delete goes out, the button reads "Let the time run", in German "Zeit weiterlaufen lassen", the withdraw button still shows 7 and the bar has `animation-play-state` paused

#### Scenario: Time runs on from the rest
- **WHEN** the organizer then presses "Let the time run"
- **THEN** no request to delete goes out within the next 6 seconds and the request to delete goes out 7 seconds after the press

#### Scenario: Withdraw while the time stands
- **WHEN** the time stands and the organizer presses "Withdraw deletion"
- **THEN** no request to delete goes out, the second button is gone and the status says "Anna Bergmann stays.", in German "Anna Bergmann bleibt."

#### Scenario: Leave the page while the time stands
- **WHEN** the time stands and the organizer leaves the form, then 60 seconds pass
- **THEN** no request to delete goes out and the member stays

#### Scenario: Focus after a press
- **WHEN** the organizer presses "Pause the time" and then "Let the time run" from the keyboard
- **THEN** after each press the focus is on that same button

#### Scenario: One announcement per press
- **WHEN** the organizer presses "Pause the time", then "Let the time run", and three seconds pass
- **THEN** the hidden status region held "The time stands still. Nothing happens until you let it run." after the first press, holds "The time runs again." after the second, and its text does not change while the seconds pass

#### Scenario: Narrow container
- **WHEN** the form is shown 320 px wide, or 390 px wide with text at 200 %, during the period
- **THEN** the two buttons stand below each other, no label is cut and the page scrolls only vertically
