# Spec Delta

## MODIFIED Requirements

### Requirement: Decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the personal link SHALL report the state `deadlinePassed`. The page SHALL show the heading "The deadline has passed", in German "Die Frist ist abgelaufen", the last day to answer, the stored response in a paragraph of its own, the attendees and a button "I decline", in German "Ich sage ab", with no choice made. The paragraph with the last day to answer SHALL hold no further sentence. The button SHALL reveal the optional comment and "Save decline", in German "Absage speichern".

#### Scenario: Open the link after the deadline
- **WHEN** today is 8 March 2027 and a member who accepted opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** the page shows the heading "The deadline has passed", in German "Die Frist ist abgelaufen", "Responses were possible until the end of Mar 7, 2027.", in German "Antworten waren bis einschließlich 07.03.2027 möglich.", as the whole paragraph, the acceptance in a paragraph of its own, the attendees and the button "I decline", in German "Ich sage ab", and no choice group

#### Scenario: Late decline
- **WHEN** the deadline has passed, the gathering has not begun and a member presses "I decline", in German "Ich sage ab", enters the comment "Krank" and presses "Save decline", in German "Absage speichern"
- **THEN** Adunata stores the status declined with the comment and the change by the member

#### Scenario: Confirmation of a late decline
- **WHEN** a member saves a decline after the deadline
- **THEN** the form gives way to a success alert with the heading "Response saved", in German "Antwort gespeichert", and a list of the saved values, without the sentence on how long the response can change and without the button "Change response", in German "Antwort ändern"

#### Scenario: Already declined
- **WHEN** the deadline has passed and a member who declined opens the link
- **THEN** the page shows the heading, the last day to answer and "Your response: No", in German "Deine Antwort: Nein", and offers no button

#### Scenario: Decline without an earlier answer
- **WHEN** the deadline has passed and a member who never answered declines
- **THEN** Adunata stores the status declined

#### Scenario: Accept after the deadline
- **WHEN** the deadline has passed and a request `PUT /api/invitation/response` through the personal link sends the status accepted or tentative
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"deadlinePassed"}]}` and the stored response stays as it was

#### Scenario: Begun wins over the deadline
- **WHEN** the deadline has passed and the first day has begun and a member opens the link
- **THEN** the link reports the state `begun` and a decline is refused with the error code `begun`

#### Scenario: Cancelled wins over the deadline
- **WHEN** the deadline of a cancelled gathering has passed and a member opens the link
- **THEN** the link reports the state `cancelled`

#### Scenario: Organizer after the deadline
- **WHEN** the deadline has passed and an organizer records an acceptance on a member's behalf
- **THEN** Adunata stores the acceptance

### Requirement: Whole gathering or a period
The form SHALL ask "When are you there?", in German "Wann bist du da?", with the options "The whole time", in German "Die ganze Zeit", and "Only part of the time", in German "Nur zeitweise". For a gathering with times the second line of "The whole time" SHALL read as "The whole time of a gathering with times" says. "Only part of the time" SHALL have no second line.

#### Scenario: Whole gathering
- **WHEN** a member of a gathering from Friday to Sunday keeps "The whole time", in German "Die ganze Zeit", and saves
- **THEN** the option reads "Friday to Sunday", in German "Freitag bis Sonntag", as its second line and Adunata stores no arrival and no departure

#### Scenario: Only the name of a period
- **WHEN** a member opens the form of a gathering of one day or of 3 days and accepts
- **THEN** the option for a period reads only "Only part of the time", in German "Nur zeitweise"

#### Scenario: Long gathering
- **WHEN** a gathering lasts from 5 to 18 July
- **THEN** the second line of "The whole time", in German "Die ganze Zeit", names "5 to July 18", in German "5. bis 18. Juli"

### Requirement: Closed link
A link that accepts no response SHALL show a heading for its state in the section below the gathering and, unless the gathering has ended, a sentence. Begun and ended SHALL each read their own heading and the member's own response, if one is stored.

#### Scenario: Ended
- **WHEN** a member who accepted without a car opens the link after the last day
- **THEN** the section reads "The gathering is over", in German "Das Treffen ist vorbei", and "Your response: Yes, without a car", in German "Deine Antwort: Ja, ohne Auto", and nothing else

#### Scenario: Ended without a response
- **WHEN** a member who never answered opens the link after the last day
- **THEN** the section reads only "The gathering is over", in German "Das Treffen ist vorbei"

#### Scenario: Begun
- **WHEN** a member opens the link on the first day
- **THEN** the section reads "The gathering has begun", in German "Das Treffen hat begonnen", and says to speak with the people who plan the gathering

### Requirement: Legend of the staffing block
Below its heading the staffing block SHALL show a legend of the four boxes with the words "Accepted", in German "Zugesagt", "Tentative", in German "Vorläufig", "Declined", in German "Abgesagt", and "Pending", in German "Offen". No line SHALL explain the boxes. Screen readers SHALL skip the legend.

#### Scenario: Open block
- **WHEN** an organizer opens the overview at 1280 px while the ensemble has sections
- **THEN** the legend follows directly below the heading "Staffing", in German "Besetzung", and the rows follow below the legend

#### Scenario: Legend
- **WHEN** a screen reader reads the block
- **THEN** it skips the legend, because the legend carries `aria-hidden="true"`
