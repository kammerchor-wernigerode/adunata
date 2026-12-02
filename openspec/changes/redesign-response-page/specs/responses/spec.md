## ADDED Requirements

### Requirement: Order of the questions
A response form without a stored status SHALL open with no status chosen and SHALL show only the question for the status. Once a status is chosen, the form SHALL show the further questions. For declined it SHALL show only the comment. A form with a stored status SHALL open with every stored value chosen.

#### Scenario: First visit
- **WHEN** a member opens the personal link of a pending invitation
- **THEN** none of Ja, Vielleicht and Nein is chosen and the form shows neither the period, the beds, the car, the comment nor "Antwort speichern"

#### Scenario: Accept
- **WHEN** the member then chooses Ja
- **THEN** the form shows the period, the beds, the car, the comment and "Antwort speichern"

#### Scenario: Decline
- **WHEN** the member chooses Nein
- **THEN** the form shows only the comment and "Antwort speichern"

### Requirement: Whole gathering or a period
The form SHALL ask "Wann bist du da?" with the options "Die ganze Zeit" and "Nur zeitweise". "Nur zeitweise" SHALL show the labelled pairs "Anreise" and "Abreise", each a date picker for the day and a field for the time, and a presence bar as preview. The date picker SHALL offer only the days of the gathering. A gathering of one day SHALL show only the two time fields, labelled "Ankunft" and "Abfahrt".

#### Scenario: Whole gathering
- **WHEN** a member of a gathering from Friday to Sunday keeps "Die ganze Zeit" and saves
- **THEN** the option reads "Freitag bis Sonntag" as its second line and Adunata stores no arrival and no departure

#### Scenario: Long gathering
- **WHEN** a gathering lasts from 5 to 18 July
- **THEN** the second line of "Die ganze Zeit" names "5. bis 18. Juli"

#### Scenario: Defaults of a period
- **WHEN** a member of a gathering of 3 days chooses "Nur zeitweise" for the first time
- **THEN** arrival is the first day at 18:00 and departure the last day at 15:00

#### Scenario: One day
- **WHEN** a member of a gathering of one day chooses "Nur zeitweise"
- **THEN** the form shows no date picker, and the fields "Ankunft" and "Abfahrt" hold 10:00 and 18:00 as defaults

#### Scenario: Preview
- **WHEN** a member comes from the evening of the first day to the afternoon of the last day of a gathering of 3 days
- **THEN** the preview starts in the first third and ends in the last third, and a screen reader reads it as one image named with the period

#### Scenario: Groups
- **WHEN** a screen reader reaches the date picker for the day of departure
- **THEN** it reads the group "Abreise" together with the field

### Requirement: Stored values the form keeps
Opening and saving a form SHALL not change a stored arrival or departure that the person did not touch. A response with only one stored end SHALL open with "Nur zeitweise", and the missing end SHALL stay unstated until the person changes it.

#### Scenario: Only an arrival
- **WHEN** a response holds an arrival and no departure and the member saves it without touching the departure
- **THEN** Adunata stores the same arrival and no departure

#### Scenario: Late arrival without a departure
- **WHEN** a response holds an arrival at 16:00 on the last day and no departure and the member saves it
- **THEN** the form reports no wrong order, because an unstated departure means the end of the gathering, and Adunata stores the response

### Requirement: Order of arrival and departure in the form
The form SHALL mark a departure at or before the arrival as invalid with an edge in the error colour and the message "Die Abreise liegt vor der Anreise. Wähle eine spätere Uhrzeit oder einen späteren Tag." below it, and hide the preview. The date picker for the departure SHALL disable the days before the day of arrival. A change that moves the day of departure SHALL be announced.

#### Scenario: Departure before arrival
- **WHEN** a member of a gathering of one day chooses arrival 18:00 and departure 15:00
- **THEN** the departure has an edge in the error colour, the field refers to the message "Die Abfahrt liegt vor der Ankunft. Wähle eine spätere Uhrzeit.", which uses the labels of the one-day form, and the preview disappears

#### Scenario: Save with the wrong order
- **WHEN** the member presses "Antwort speichern" while the departure is invalid
- **THEN** nothing is sent and the focus moves to the departure

#### Scenario: Day of arrival moves past the departure
- **WHEN** a member of a gathering from Friday to Sunday sets the arrival to Sunday while the departure is Saturday
- **THEN** the departure moves to Sunday and a screen reader announces "Abreise auf So., 14. März gesetzt"

### Requirement: Wording of the last day to answer
The response page SHALL name a last day as the last day included, with one wording on the whole page: "bis einschließlich" in the German interface. Without a deadline, the day before the first day SHALL serve as the last day to change a response.

#### Scenario: With a deadline
- **WHEN** a member opens the link of a gathering whose last day to answer is 25 February 2027
- **THEN** the page reads "Bitte antworte bis einschließlich 25.02.2027." and "Du kannst deine Antwort bis einschließlich 25.02.2027 ändern." and no line reads "bis zum"

#### Scenario: Without a deadline
- **WHEN** a member opens the link of a gathering without a deadline whose first day is 12 March 2027
- **THEN** the page names no day to answer and states that the response can change until 11 March 2027 included

### Requirement: Closed link
A link that accepts no response SHALL show a heading and a sentence for its state in the section below the gathering. Cancelled SHALL read "Dieses Treffen ist abgesagt" and "Du musst nichts weiter tun." and name the browser tab "Abgesagt: " with the title. Begun and ended SHALL each read their own heading, a sentence and the member's own response, if one is stored.

#### Scenario: Cancelled
- **WHEN** a member opens the link of a cancelled gathering
- **THEN** the section reads "Dieses Treffen ist abgesagt" and "Du musst nichts weiter tun.", holds no empty paragraph and the browser tab starts with "Abgesagt: "

#### Scenario: Ended
- **WHEN** a member who accepted without a car opens the link after the last day
- **THEN** the section reads "Das Treffen ist vorbei", "Deine Antwort lässt sich nicht mehr ändern." and "Deine Antwort: Ja, ohne Auto"

#### Scenario: Begun
- **WHEN** a member opens the link on the first day
- **THEN** the section reads "Das Treffen hat begonnen" and says to speak with the people who plan the gathering

### Requirement: Failed save
When saving a response fails, the form SHALL show an error alert in a live region that exists before the alert, and keep every entered value. A failed download of the calendar file SHALL show an error alert the same way.

#### Scenario: Server unreachable
- **WHEN** a member presses "Antwort speichern" and the server does not answer
- **THEN** an error alert says that saving failed, a screen reader announces it, and every entry stays as it was

### Requirement: Form of organizers after saving
The page of an organizer for one invitation SHALL keep the form open after saving and show a success alert that names the member above the save button.

#### Scenario: Save on a member's behalf
- **WHEN** an organizer saves the response of Anna Bergmann
- **THEN** the form stays open with the saved values and a success alert reads "Antwort von Anna Bergmann gespeichert."

## MODIFIED Requirements

### Requirement: Change a response
A member SHALL be able to change a response through the same link until the deadline for responses has passed or, without a deadline, until the first day of the gathering begins in the time zone of the instance. Adunata SHALL show the stored values when the member opens the link again. After the deadline has passed and before the first day begins, the member SHALL only be able to decline, as the requirement "Decline after the deadline" describes. After the gathering has begun the link SHALL show the response without a form.

#### Scenario: Change from tentative to accepted
- **WHEN** a member who answered tentative opens the link again, presses "Antwort ändern" and chooses accepted
- **THEN** the form shows the earlier values and Adunata stores the new status

#### Scenario: Open the link after the start
- **WHEN** a member opens the personal link on the first day of the gathering
- **THEN** Adunata shows the stored response and offers no form

#### Scenario: Change on the last day to answer
- **WHEN** today is 6 March 2027, the gathering has the first day 14 March 2027 and a deadline of 7 days and a member changes the response to accepted
- **THEN** Adunata stores the new status

### Requirement: Responses by organizers
An organizer SHALL be able to enter and change the response of any invitation with the same fields as the member, also after the gathering has begun. Adunata SHALL record whether the member or an organizer made the last change and when.

#### Scenario: Answer on a member's behalf
- **WHEN** a member accepts by phone and an organizer enters the acceptance
- **THEN** Adunata stores the acceptance and the overview shows that an organizer made the last change

#### Scenario: Member opens the link afterwards
- **WHEN** a member opens the personal link after an organizer changed the response before the gathering began
- **THEN** the page shows the values the organizer entered

### Requirement: Confirmation
Adunata SHALL confirm a stored response on the page right away. It SHALL send no mail for a response. The confirmation and the read-only view of a member's own response SHALL show the car with its free seats, or that the member arrives without a car. They SHALL show nothing about a car for a response without a statement about a car, such as a decline.

#### Scenario: Save a response
- **WHEN** a member saves a response
- **THEN** the form gives way to a success alert with the heading "Antwort gespeichert", which takes the focus, followed by a list of the saved values, the sentence on how long the response can change and the button "Antwort ändern"

#### Scenario: Confirmation names the period
- **WHEN** a member of a gathering of 3 days saves a period from Friday 18:00 to Sunday 15:00
- **THEN** the list names the period as "Fr., 18:00 bis So., 15:00"

#### Scenario: Confirmation names the car
- **WHEN** a member with an English interface saves an acceptance with a car and 3 free seats
- **THEN** the confirmation names the car with 3 free seats

#### Scenario: Return with a stored response
- **WHEN** a member with a stored response opens the link while it is open
- **THEN** the page shows the same list under the heading "Deine Antwort" without a success alert, and offers "Antwort ändern"

#### Scenario: Change after the confirmation
- **WHEN** the member presses "Antwort ändern"
- **THEN** the form appears with every stored value chosen and the focus on the question for the status

#### Scenario: Read-only view names the car
- **WHEN** a member who accepted with a car and 2 free seats opens the personal link after the gathering has begun
- **THEN** the page shows the status and the car with 2 free seats

### Requirement: Attendees visible to members
On the response page Adunata SHALL show a member the names of everyone invited to the same gathering who accepted or accepted tentatively. The page SHALL list them under the headings "Dabei" and "Vielleicht", each with its count and a list of its own. It SHALL show only counts for declined and pending invitations. It SHALL never show another member's period, beds, car, free seats, comment or mail address.

#### Scenario: Member looks at attendees
- **WHEN** a member opens the personal link of a gathering with three accepted, one tentative and two declined invitations
- **THEN** the page shows "Dabei (3)" with a list of three names, "Vielleicht (1)" with a list of one name and states that two declined

#### Scenario: Own response after saving
- **WHEN** a member accepts and saves
- **THEN** the list under "Dabei" holds the member's name without a reload

#### Scenario: Comment of another member
- **WHEN** another invited member has added a comment
- **THEN** the page does not show that comment

#### Scenario: Car of another member
- **WHEN** another invited member accepted with a car and 4 free seats
- **THEN** neither the page nor the data the server sends for the personal link holds that car or its free seats

### Requirement: Notice on the response page
The response page SHALL state below the question for the status that other invited members see the member's name and whether the member comes. It SHALL name the comment field "Kommentar (freiwillig)" and ask "Wie viele Betten?" and "Wie viele Plätze sind frei, ohne dich?" for the counts.

#### Scenario: Member reads the notice
- **WHEN** a member opens the response form
- **THEN** the page states that other invited members see the name and whether the member comes

#### Scenario: Notice at the car question
- **WHEN** a member chooses Ja and a car
- **THEN** neither the car question nor the comment field carries a hint about what only organizers see

### Requirement: Decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the personal link SHALL report the state `deadlinePassed`. The page SHALL show the heading "Die Frist ist abgelaufen", the last day to answer, the stored response in a paragraph of its own, the attendees and a button "Ich sage ab" with no choice made. The button SHALL reveal the optional comment and "Absage speichern". A member who already declined SHALL see no button. A member without a response SHALL be able to decline too. Adunata SHALL store a decline from the member, with its comment. Adunata SHALL refuse every other status from the member with status 422 and the error code `deadlinePassed` on the field `gathering` and store nothing. The states SHALL take precedence in this order: cancelled, ended, begun, `deadlinePassed`, open. The response form of organizers SHALL stay as it is.

#### Scenario: Open the link after the deadline
- **WHEN** today is 7 March 2027 and a member who accepted opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** the page shows the heading "Die Frist ist abgelaufen", the acceptance in a paragraph of its own, the attendees and the button "Ich sage ab", and no choice group

#### Scenario: Late decline
- **WHEN** the deadline has passed, the gathering has not begun and a member presses "Ich sage ab", enters the comment "Krank" and presses "Absage speichern"
- **THEN** Adunata stores the status declined with the comment and the change by the member

#### Scenario: Already declined
- **WHEN** the deadline has passed and a member who declined opens the link
- **THEN** the page shows the heading, the last day to answer and "Deine Antwort: Nein" and offers no button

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
