# Spec Delta

## MODIFIED Requirements

### Requirement: Changes that count
A save of a gathering SHALL count as a change of its schedule when it changes the first day, the last day, the start time, the end time, a time zone or the places, or when it sets or clears a mark that the days or the places are not fixed yet. A save that changes only the title, the description or the deadline SHALL not count. A save of a cancelled gathering SHALL not count.

#### Scenario: New place
- **WHEN** an organizer saves the gathering "Probenwochenende" with the place "Jugendherberge Musterstadt" in place of "Gemeindehaus Musterstadt"
- **THEN** the save counts as a change of the schedule

#### Scenario: New time zone
- **WHEN** an organizer saves a gathering with the same days and times and another time zone of the start
- **THEN** the save counts as a change of the schedule

#### Scenario: New title, description and deadline
- **WHEN** an organizer saves a gathering with a new title, a new description and a new number of days of the deadline, and the same days, times and places
- **THEN** the save does not count, Adunata stores it without a question and no member gets a mail

#### Scenario: Cancelled gathering
- **WHEN** an organizer saves a cancelled gathering with a new place
- **THEN** Adunata stores the save without a question and no member gets a mail

#### Scenario: Mark cleared
- **WHEN** an organizer clears the mark of the places of a gathering with three members who would get the change mail and sends no decision
- **THEN** the save counts as a change of the schedule and the answer has status 409 with `count` 3

#### Scenario: Mark set later
- **WHEN** an organizer marks the days of a gathering that members know and keeps the days
- **THEN** the save counts as a change of the schedule

#### Scenario: Mark on a gathering nobody knows
- **WHEN** an organizer sets or clears a mark of a gathering without a notified or named member
- **THEN** Adunata stores the save without a question

### Requirement: State a member heard last
For each member Adunata SHALL know the days, the times, the time zones, the places and both marks of a gathering that the member heard last. A member hears the state of a gathering through each mail about it to that member: an invitation mail, a reminder, a mail of a project that names the gathering and a change mail. A mail SHALL count once it is queued, whether or not its delivery succeeds. A change that no mail carried SHALL leave the state the member heard last as it was.

#### Scenario: Change without a mail, then a change with a mail
- **WHEN** Anna was invited to a gathering on 12 March, an organizer moves it to 19 March and saves without a mail, and later moves it to 20 March and saves with a mail
- **THEN** the change mail to Anna names 12 March as the earlier day and never names 19 March

#### Scenario: Reminder after a change without a mail
- **WHEN** an organizer moves a gathering without a mail, then reminds the pending member Ben, and later changes only the place and saves with a mail
- **THEN** the change mail to Ben names the earlier place and no earlier day

#### Scenario: Mark set and cleared again
- **WHEN** an organizer marks the days of a gathering that Anna knows without a mark, saves with a mail and clears the mark two minutes later
- **THEN** the second save raises no question and Anna gets no change mail

### Requirement: Preheader of the change mail
The preheader SHALL name the changed parts. For a change of the places alone it SHALL name the new places, with "New places:", in German "Neue Orte:", for more than one, or say that the place changed when the gathering has no place now or when only the mark of the places changed. Marked places SHALL read with "probably" after the colon.

#### Scenario: Only the place changed
- **WHEN** only the place of "Probenwochenende" changed, to "Jugendherberge Musterstadt"
- **THEN** the preheader is "New place: Jugendherberge Musterstadt.", in German "Neuer Ort: Jugendherberge Musterstadt."

#### Scenario: Only the date changed
- **WHEN** only the days or the times changed
- **THEN** the preheader is "Date changed.", in German "Termin geändert."

#### Scenario: Days and places changed
- **WHEN** the days and the places changed
- **THEN** the preheader is "Date and place changed.", in German "Termin und Ort geändert."

#### Scenario: Place removed
- **WHEN** only the places changed and the gathering has no place now
- **THEN** the preheader is "Place changed.", in German "Ort geändert."

#### Scenario: New place that is not fixed
- **WHEN** only the places changed, to "Hannover" and "Celle", which are marked
- **THEN** the preheader is "New places: probably Hannover and Celle.", in German "Neue Orte: voraussichtlich Hannover und Celle."

#### Scenario: Only the mark of the places changed
- **WHEN** the mark of the places was cleared and the place stays "Harz"
- **THEN** the preheader is "Place changed.", in German "Ort geändert."

### Requirement: Sentence about what changed
After the greeting the change mail SHALL name the parts that changed in one sentence. The date covers the days, the times, the time zones and the mark of the days, and the place covers the places and their mark: "the date has changed.", in German "der Termin hat sich geändert.", "the place has changed.", in German "der Ort hat sich geändert.", or "date and place have changed.", in German "Termin und Ort haben sich geändert.".

#### Scenario: Only a time changed
- **WHEN** only the end time changed
- **THEN** the sentence reads "the date has changed."

#### Scenario: Both parts changed
- **WHEN** the first day and the places changed
- **THEN** the sentence reads "date and place have changed."

#### Scenario: Only a mark changed
- **WHEN** only the mark of the days changed
- **THEN** the sentence reads "the date has changed.", in German "der Termin hat sich geändert."

### Requirement: Earlier values in the change mail
Directly below that sentence the mail SHALL hold one line for each changed part with the value the member heard last: "Previously: <value>", in German "Bisher: <value>". The earlier date SHALL be written as the full form of start and end writes it in the head, and the earlier places as the place line joins them, without month and year. A value that was marked when the member heard it SHALL read with "probably" before it, also when only the mark changed. An earlier state without a place SHALL read "Previously: Place to follow", in German "Bisher: Ort folgt". The new values SHALL stand only in the head.

#### Scenario: Date and place
- **WHEN** a gathering moved from Friday 12 March 2027, 18:00, to Sunday 14 March 2027, 13:00, at "Gemeindehaus Musterstadt" to other days and places
- **THEN** the mail holds "Previously: Friday, March 12, 18:00 to Sunday, March 14, 2027, 13:00" and "Previously: Gemeindehaus Musterstadt"

#### Scenario: Only the place
- **WHEN** only the place changed
- **THEN** the mail holds one line with "Previously", the one of the place

#### Scenario: First place
- **WHEN** a gathering without a place gets the place "Gemeindehaus Musterstadt"
- **THEN** the mail holds "Previously: Place to follow"

#### Scenario: Gathering without times
- **WHEN** a gathering without times moved from 12 to 14 March 2027 to 19 to 21 March 2027
- **THEN** the line with "Previously" writes the earlier days as the head writes days without times

#### Scenario: Mark of the days cleared
- **WHEN** a gathering without times from 12 to 14 March 2027 loses the mark of its days and keeps them
- **THEN** the mail holds "Previously: probably Friday, March 12 to Sunday, March 14, 2027", in German "Bisher: voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027", and its head and its subject name the days without "probably"

#### Scenario: Mark of the places set
- **WHEN** the place "Harz" of a gathering in March 2027 gets the mark
- **THEN** the mail holds "Previously: Harz", in German "Bisher: Harz", and its place line reads "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz"
