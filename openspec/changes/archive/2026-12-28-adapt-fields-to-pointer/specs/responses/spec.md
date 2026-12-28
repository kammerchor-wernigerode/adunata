# Spec Delta

## MODIFIED Requirements

### Requirement: Whole gathering or a period
The form SHALL ask "When are you there?", in German "Wann bist du da?", with the options "The whole time", in German "Die ganze Zeit", and "Only part of the time", in German "Nur zeitweise". "Only part of the time", in German "Nur zeitweise", SHALL show the labelled pairs "Arrival", in German "Anreise", and "Departure", in German "Abreise", each a date picker for the day and a field for the time, and a presence bar as preview. A calendar SHALL enable only the days of the gathering, and a native day field SHALL carry them as its limits.

#### Scenario: Whole gathering
- **WHEN** a member of a gathering from Friday to Sunday keeps "The whole time", in German "Die ganze Zeit", and saves
- **THEN** the option reads "Friday to Sunday", in German "Freitag bis Sonntag", as its second line and Adunata stores no arrival and no departure

#### Scenario: Long gathering
- **WHEN** a gathering lasts from 5 to 18 July
- **THEN** the second line of "The whole time", in German "Die ganze Zeit", names "5 to July 18", in German "5. bis 18. Juli"

#### Scenario: Defaults of a period
- **WHEN** a member of a gathering of 3 days chooses "Only part of the time", in German "Nur zeitweise", for the first time
- **THEN** arrival is the first day at 18:00 and departure the last day at 15:00

#### Scenario: Preview
- **WHEN** a member comes from the evening of the first day to the afternoon of the last day of a gathering of 3 days
- **THEN** the preview starts in the first third and ends in the last third, and a screen reader reads it as one image named with the period

#### Scenario: Groups
- **WHEN** a screen reader reaches the date picker for the day of departure
- **THEN** it reads the group "Departure", in German "Abreise", together with the field

### Requirement: Order of arrival and departure in the form
The form SHALL mark a departure at or before the arrival as invalid with an edge in the error colour and the message "Departure lies before arrival. Choose a later time or a later day.", in German "Die Abreise liegt vor der Anreise. Wähle eine spätere Uhrzeit oder einen späteren Tag.", below it, and hide the preview. A calendar for the departure SHALL disable the days before the day of arrival, and a native day field SHALL start its limits there. A change that moves the day of departure SHALL be announced.

#### Scenario: Departure before arrival
- **WHEN** a member of a gathering of one day chooses arrival 18:00 and departure 15:00
- **THEN** the departure has an edge in the error colour, the field refers to the message "Departure lies before arrival. Choose a later time.", in German "Die Abfahrt liegt vor der Ankunft. Wähle eine spätere Uhrzeit.", which uses the labels of the one-day form, and the preview disappears

#### Scenario: Save with the wrong order
- **WHEN** the member presses "Save response", in German "Antwort speichern", while the departure is invalid
- **THEN** nothing is sent and the focus moves to the departure

#### Scenario: Day of arrival moves past the departure
- **WHEN** a member of a gathering from Friday to Sunday sets the arrival to Sunday while the departure is Saturday
- **THEN** the departure moves to Sunday and a screen reader announces "Departure set to Sun, March 14", in German "Abreise auf So., 14. März gesetzt"

### Requirement: Stored values the form keeps
Opening and saving a form SHALL not change a stored arrival or departure that the person did not touch, except one on another day than the only day of a gathering of one day. A response with only one stored end SHALL open with "Only part of the time", in German "Nur zeitweise", and the missing end SHALL stay unstated until the person changes it.

#### Scenario: Only an arrival
- **WHEN** a response holds an arrival and no departure and the member saves it without touching the departure
- **THEN** Adunata stores the same arrival and no departure

#### Scenario: Late arrival without a departure
- **WHEN** a response holds an arrival at 16:00 on the last day and no departure and the member saves it
- **THEN** the form reports no wrong order, because an unstated departure means the end of the gathering, and Adunata stores the response

## ADDED Requirements

### Requirement: Days of a period checked on saving
On saving, the form SHALL refuse an arrival or a departure on a day outside the gathering, also a stored one, with "Choose a day from March 12 to March 14.", in German "Wähle einen Tag vom 12. bis 14. März.", at the field and with the days of the gathering. It SHALL then send nothing and move the focus to the first such field.

#### Scenario: Day after the gathering
- **WHEN** a member of a gathering from 12 to 14 March 2027 chooses 20 March 2027 as the arrival in a native day field whose picker offers that day, and presses "Save response", in German "Antwort speichern"
- **THEN** the arrival shows the message and has the focus, the departure is unchanged and nothing is sent

#### Scenario: Stored day outside a shortened gathering
- **WHEN** a member opens a stored response whose arrival lies before the new first day of the gathering and presses "Save response"
- **THEN** the form shows the message only after the press and sends nothing

#### Scenario: Cleared day
- **WHEN** a member clears the day of arrival on a phone and presses "Save response"
- **THEN** the arrival shows "Choose both a day and a time.", in German "Wähle Tag und Uhrzeit.", and nothing is sent

### Requirement: Period with a day outside the gathering
An arrival outside the gathering SHALL not move the departure. While a day lies outside the gathering, the form SHALL hide the preview and not compare arrival and departure.

#### Scenario: Arrival after the gathering
- **WHEN** a member of a gathering from 12 to 14 March with departure on 13 March chooses 20 March as the arrival in a native day field
- **THEN** the departure stays 13 March without a message and the preview disappears

### Requirement: Stored time on a gathering of one day
The form of a gathering of one day has no field for the day. It SHALL drop a stored arrival or departure on another day, because nobody could see or change that day there. The form then shows the period that it saves. A time that the member enters in the open form SHALL move to the only day. The form SHALL follow the days of the gathering while it is open, so a dropped day returns when the gathering gets its days back.

#### Scenario: Stored period of a gathering shortened to one day
- **WHEN** a member opens a stored response from 12 March at 18:00 to 13 March at 15:00 after the gathering was shortened to 13 March, and presses "Save response"
- **THEN** the form sends no arrival and 13 March at 15:00 as the departure
