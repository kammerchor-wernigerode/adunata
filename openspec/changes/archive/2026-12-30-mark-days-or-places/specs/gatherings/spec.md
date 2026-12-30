# Spec Delta

## ADDED Requirements

### Requirement: Marks of a gathering
A gathering SHALL carry two independent marks, one that its start and end are not fixed yet and one that its places are not fixed yet. The API SHALL carry `daysProbable` wherever it carries `start` and `end` of a gathering and `placesProbable` wherever it carries its `places`. In `GatheringInput` an absent mark SHALL mean that it is not set. Start and end SHALL stay required.

#### Scenario: One mark
- **WHEN** an organizer creates a gathering at "Harz" with `placesProbable` true and without `daysProbable`
- **THEN** reading it returns `placesProbable` true and `daysProbable` false

#### Scenario: New gathering with marks
- **WHEN** an organizer creates a gathering with both marks
- **THEN** Adunata stores it and queues no mail

#### Scenario: Marked days without a day
- **WHEN** an organizer saves a gathering with `daysProbable` true and without a first day
- **THEN** Adunata refuses the save as it does without the mark

### Requirement: Places not fixed need a place
A gathering without a place SHALL carry no mark of the places. A save with `placesProbable` true and no place SHALL succeed and store the mark as not set.

#### Scenario: Save without a place
- **WHEN** a request changes a gathering without invited members to `places` `[]` and `placesProbable` true
- **THEN** the answer has status 200 and holds `placesProbable` false

#### Scenario: Last place removed
- **WHEN** an organizer removes the only place of a gathering with marked places, saves, and later adds the place "Harz" in a new visit to the form
- **THEN** the checkbox of the places has no tick

### Requirement: Marked gathering works like any other
Apart from `gathering-changes`, a mark SHALL change no rule about a gathering. Members SHALL see a marked gathering, get invitations to it and answer it. The order of the lists, the last day to answer and whether a gathering has begun or ended SHALL follow the entered days.

#### Scenario: Answer to a marked gathering
- **WHEN** a member opens the personal link of a gathering with both marks and accepts
- **THEN** Adunata stores the response as for a gathering without marks

#### Scenario: Marked days in the past
- **WHEN** the last day of a gathering with marked days has passed
- **THEN** the gathering is past in every list

### Requirement: Stored gatherings without marks
An upgrade SHALL leave both marks of every stored gathering unset and SHALL queue no mail.

#### Scenario: Upgrade
- **WHEN** an instance with an invited member and a gathering at "Harz" is upgraded and an organizer then saves the gathering with only a new title
- **THEN** both marks are not set and the save raises no question about a mail

### Requirement: Checkboxes for the marks in the form
The form of a gathering SHALL show the checkbox "Not fixed yet", in German "Stehen noch nicht fest", directly below the field of the places, and the checkbox "Not fixed yet", in German "Steht noch nicht fest", below start and end and above the day strip.

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** both checkboxes have no tick

#### Scenario: Stored marks
- **WHEN** an organizer opens the form of a gathering whose days are marked and whose places are not
- **THEN** only the checkbox below start and end has a tick

### Requirement: Hints of the checkboxes for the marks
Each checkbox for a mark SHALL have a hint below it that also describes it for a screen reader: "Members read “Probably” before the places.", in German "Mitglieder lesen „Voraussichtlich“ vor den Orten.", and "Members read “Probably” before start and end.", in German "Mitglieder lesen „Voraussichtlich“ vor Beginn und Ende.".

#### Scenario: Two checkboxes for a screen reader
- **WHEN** a screen reader reads both checkboxes
- **THEN** each has the name "Not fixed yet" and its own hint as its description

### Requirement: Checkbox of the places without a place
The checkbox of the places SHALL be disabled and show no tick while the field of the places holds neither an entry nor typed text. A tick set before SHALL come back when the field holds a place again before the gathering is saved or the form is left.

#### Scenario: Form without a place
- **WHEN** an organizer opens the form for a new gathering
- **THEN** the checkbox of the places is disabled, and it can be ticked as soon as the organizer types "Harz"

#### Scenario: Place replaced
- **WHEN** an organizer ticks the checkbox, removes the only place and enters "Celle"
- **THEN** the checkbox is disabled without a tick in between and has its tick again with "Celle"

#### Scenario: Only place opened for changes
- **WHEN** an organizer opens the only place of a gathering with marked places for changes
- **THEN** the checkbox stays enabled and keeps its tick

### Requirement: Marks after Save & add another
After "Save & add another", in German "Speichern & Weiter", the form SHALL keep the mark of the places as the save stored it and clear the mark of start and end.

#### Scenario: Next gathering
- **WHEN** an organizer saves a new gathering at "Harz" with both checkboxes ticked through "Save & add another"
- **THEN** the form shows "Harz" with the tick of the places, empty days and no tick below start and end

#### Scenario: Next gathering after one without a place
- **WHEN** an organizer ticks the checkbox of the places, removes the only place, saves through "Save & add another" and enters "Celle" for the next gathering
- **THEN** the checkbox of the places has no tick

#### Scenario: Refused save
- **WHEN** Adunata refuses such a save
- **THEN** both ticks stay

### Requirement: Marked places in a line with the month
Where the month and the year follow the places in one line, that line SHALL start with month and year when the places are marked, followed by a comma and the marked places. This SHALL hold for the overview of a gathering, the response page, the cards behind a link to a project and the place line of every mail. The line SHALL never show the mark of the days.

#### Scenario: Marked place
- **WHEN** a member opens the personal link of a gathering in March 2027 at "Harz" with marked places
- **THEN** the italic line reads "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz"

#### Scenario: Several marked places in a mail
- **WHEN** Adunata invites a member to a gathering in March 2027 at "Hannover" and "Celle" with marked places
- **THEN** the place line of both parts reads "March 2027, probably Hannover and Celle", in German "März 2027, voraussichtlich Hannover und Celle"

#### Scenario: Only the days are marked
- **WHEN** only the days of a gathering in March 2027 at "Harz" are marked
- **THEN** the line reads "Harz, March 2027", in German "Harz, März 2027"

### Requirement: Marked places in a row of the gathering list
A row of the gathering list, also on the page of a project, SHALL show marked places as "Probably Harz", in German "Voraussichtlich Harz".

#### Scenario: Two marked places
- **WHEN** an organizer opens the list with a gathering at "Hannover" and "Celle" with marked places
- **THEN** its row shows "Probably Hannover and Celle", in German "Voraussichtlich Hannover und Celle"

### Requirement: Marks in the cancellation mail
The cancellation mail SHALL show the marks in its subject, its place line, its full date and its sentence. The English sentence SHALL leave out marked places, as it does for a gathering without a place, because "in" does not go with the mark.

#### Scenario: Cancelled with both marks
- **WHEN** an organizer cancels "Probenwochenende" at "Harz" from 12 to 14 March 2027 without times and with both marks
- **THEN** the subject reads "Cancelled: Probenwochenende, probably March 12–14, 2027", in German "Abgesagt: Probenwochenende, voraussichtlich 12.–14. März 2027"
- **AND** both parts hold the place line "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz", and the sentence "Probenwochenende, probably March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, voraussichtlich 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

## MODIFIED Requirements

### Requirement: Edit gatherings
An organizer SHALL be able to change every field of a gathering that has not ended. Existing responses SHALL keep their values when the span changes. A save that changes the days, the times, the places or a mark of a gathering SHALL ask the organizer about a mail to the members first, as the capability `gathering-changes` describes.

#### Scenario: Shorten a gathering
- **WHEN** an organizer moves the first day of a gathering one day later
- **THEN** Adunata keeps existing responses and marks each response whose period lies partly or wholly outside the new span

#### Scenario: New day for a gathering with a member to tell
- **WHEN** an organizer moves the first day of a gathering at which a notified member accepted and the save holds no decision about the mail
- **THEN** Adunata stores nothing and answers with status 409, as "Question before the save" of `gathering-changes` describes

### Requirement: Where places are joined
Pages and mails SHALL give the same text for the same list of at least one place and the same language, and the same text for marked places. The gathering list, the overview of a gathering, the response page and the place line of the mails and the cancellation sentence of an English mail are such places. What stands in their stead for a gathering without a place follows "Place that follows", "Cancellation mail without a place", "Marks in the cancellation mail" and "Rows of the gathering list", and "Head of the overview" of `responses`.

#### Scenario: Response page
- **WHEN** a member whose language is German opens the personal link of a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** the italic line reads "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Köln" and "Düsseldorf" from 12 to 14 March 2027 and a member's language is English
- **THEN** both parts read "Probenwochenende in Köln and Düsseldorf, March 12–14, 2027, does not take place. There is nothing more for you to do."
- **AND** a member whose language is German gets the place line "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027", and the sentence "Probenwochenende in Köln and Düsseldorf, March 12–14, 2027, does not take place. There is nothing more for you to do." without the places, in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

### Requirement: Times in a row of the gathering list
A row of a gathering with times SHALL show the times in the compact form of `user-interface` in a line of its own below the places and above the line of the projects, small and muted. The date block SHALL stay as it is. A row of a gathering without times SHALL show no such line, unless its days are marked. With marked days the line SHALL carry the mark, as "Marked days beside their days" of `user-interface` says.

#### Scenario: Row with times
- **WHEN** an organizer opens the list with a gathering from Friday 18:00 to Sunday 15:00
- **THEN** its row shows "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00", below the places

#### Scenario: Row without times
- **WHEN** the list holds a gathering without times whose days are not marked
- **THEN** its row looks as it does without this requirement

#### Scenario: Marked days with times
- **WHEN** the days of the gathering from Friday 18:00 to Sunday 15:00 are marked
- **THEN** its row shows "Probably Fri 18:00 to Sun 15:00", in German "Voraussichtlich Fr., 18:00 bis So., 15:00"

#### Scenario: Marked days without times
- **WHEN** the list holds a gathering from 12 to 14 March without times and with marked days
- **THEN** its row shows "Probably March 12 to 14", in German "Voraussichtlich 12. bis 14. März", below the places
