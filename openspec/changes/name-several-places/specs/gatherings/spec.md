## MODIFIED Requirements

### Requirement: Gathering data
A gathering SHALL have a title, an ordered list of places, a first day and a last day. The description SHALL be optional. The last day SHALL NOT be before the first day. A first day equal to the last day SHALL be valid. A new first day SHALL NOT be before today in the time zone of the instance. When a gathering changes, this applies only if its first day differs from the stored one. The form SHALL offer only days that can be valid and SHALL move the last day along with the first day.

#### Scenario: Create a gathering
- **WHEN** an organizer creates a gathering with title, the places "Köln" and "Düsseldorf", first day and last day
- **THEN** Adunata stores the gathering with the places in this order and lists it among upcoming gatherings

#### Scenario: Last day before first day
- **WHEN** an organizer enters a last day that lies before the first day
- **THEN** Adunata rejects the gathering and marks the last day as invalid

#### Scenario: One-day gathering
- **WHEN** an organizer creates a gathering whose first day is today and whose last day equals the first day
- **THEN** Adunata stores the gathering

#### Scenario: New gathering starts in the past
- **WHEN** an organizer creates a gathering whose first day lies before today
- **THEN** Adunata rejects the gathering with the error code `firstDayInPast` on the first day and the form shows a translated message at the first day

#### Scenario: Changed first day in the past
- **WHEN** an organizer changes the first day of a gathering that has not ended to a day before today that differs from the stored first day
- **THEN** Adunata rejects the change with the error code `firstDayInPast` on the first day and keeps the gathering as it was

#### Scenario: Running gathering keeps its first day
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and sends that first day unchanged
- **THEN** Adunata stores the change

#### Scenario: Calendar of the first day
- **WHEN** an organizer opens the calendar of the first day
- **THEN** every day before today by the date of the browser is disabled, except the first day already chosen, and today is enabled

#### Scenario: Calendar of the last day
- **WHEN** an organizer has chosen 12 March as the first day and opens the calendar of the last day
- **THEN** every day before 12 March is disabled and 12 March is enabled

#### Scenario: Last day moves with the first day
- **WHEN** the first day is 12 March, the last day is 14 March and the organizer changes the first day to 15 March
- **THEN** the form shows 17 March as the last day

#### Scenario: Nothing moves without both days
- **WHEN** the last day is set, the first day is empty and the organizer chooses a first day
- **THEN** the last day stays as it was

### Requirement: Save and add another gathering
The form for a new gathering SHALL offer a second button "Save & add another", in German "Speichern & Weiter", after the button "Save". The form that changes a gathering SHALL NOT offer it. "Save" SHALL stay the button that the Enter key triggers and SHALL open the page of the stored gathering.

#### Scenario: Second button only for a new gathering
- **WHEN** an organizer opens the form for a new gathering and then the form that changes a gathering
- **THEN** the first form shows "Save" followed by "Save & add another" and the second form shows "Save" without "Save & add another"

#### Scenario: Save and add another
- **WHEN** an organizer fills the form for a new gathering with title "Probenwochenende", the place "Wernigerode", a description and the days 12 to 14 March 2027 and chooses "Save & add another"
- **THEN** Adunata stores the gathering, the form stays open with title, places and description unchanged, first and last day are empty, the focus is on the title and an element with `role="status"` reads the title and "Fri, March 12 – Sun, March 14, 2027" with a link to the page of the stored gathering

#### Scenario: Next save replaces the line
- **WHEN** an organizer stores a gathering with "Save & add another" and then another one with different days the same way
- **THEN** the line names only the second gathering

#### Scenario: Refusal replaces the line
- **WHEN** an organizer stores a gathering with "Save & add another" and the next save with "Save & add another" is refused because the first day lies in the past
- **THEN** the line disappears, the form keeps every value, marks the first day and moves the focus to it

#### Scenario: Enter saves and opens the page
- **WHEN** an organizer fills the form for a new gathering and presses Enter in the title
- **THEN** Adunata stores the gathering and opens its page

#### Scenario: No double save
- **WHEN** a save runs after an organizer chose "Save & add another"
- **THEN** both "Save" and "Save & add another" are disabled until the save finishes

#### Scenario: List shows the stored gathering
- **WHEN** an organizer stores a gathering with "Save & add another" and opens the gathering list
- **THEN** the list shows the stored gathering among the upcoming gatherings

### Requirement: Form after Save & add another
The button "Save & add another" SHALL store the gathering and keep the form open with its title, every place in its order and its description, empty first and last day and the focus on the title.

#### Scenario: Form stays open after the second button
- **WHEN** an organizer chooses "Save & add another" for a valid new gathering with the places "Köln" and "Düsseldorf"
- **THEN** Adunata stores the gathering and keeps the form open with its title, the entries "Köln" and "Düsseldorf" in this order and its description, empty first and last day and the focus on the title

## ADDED Requirements

### Requirement: Places of a gathering
The API SHALL carry the places of a gathering as the list of texts `places` in `Gathering`, `GatheringInput` and `InvitedGathering`, in the order the organizer entered them. Adunata SHALL trim each place and SHALL neither drop nor reorder a place.

#### Scenario: Order kept
- **WHEN** an organizer stores the places " Düsseldorf " and "Köln"
- **THEN** the API returns `places` as `["Düsseldorf", "Köln"]`

### Requirement: Validation of the places
Adunata SHALL refuse a list with the error at the field `places` and the code `required` when the list is empty or a place is empty after trimming, `tooLong` when a place has more than 200 characters after trimming, `comma` when a place holds a comma, `duplicate` when two places are equal without regard to case and `tooMany` when the list holds more than 20 places. The rule on commas SHALL live in the validation of the server, not in the database.

#### Scenario: Empty list
- **WHEN** an organizer stores a gathering with `places` `[]`
- **THEN** Adunata refuses it with status 422 and the code `required` at the field `places`

#### Scenario: Place with a comma
- **WHEN** an organizer stores a gathering with the place "Köln, Dom"
- **THEN** Adunata refuses it with the code `comma` at the field `places`

#### Scenario: Place too long
- **WHEN** an organizer stores a place of 201 characters
- **THEN** Adunata refuses it with the code `tooLong` at the field `places`

#### Scenario: Same place twice
- **WHEN** an organizer stores the places "Köln" and "köln"
- **THEN** Adunata refuses it with the code `duplicate` at the field `places`

#### Scenario: Too many places
- **WHEN** an organizer stores 21 places
- **THEN** Adunata refuses it with the code `tooMany` at the field `places`, and 20 places are stored

### Requirement: Stored locations become places
Upgrading an instance SHALL turn the location of every stored gathering into a list with that one place, unchanged. Adunata SHALL split no stored text. A stored place with a comma SHALL load unchanged and SHALL be refused with the code `comma` on the next save of its gathering.

#### Scenario: Location with separators
- **WHEN** an instance with a gathering at "Köln / Düsseldorf" is upgraded
- **THEN** the gathering has the one place "Köln / Düsseldorf"

#### Scenario: Location with a comma
- **WHEN** an instance with a gathering at "Music academy, Springfield" is upgraded and an organizer saves the gathering unchanged
- **THEN** the form showed one entry "Music academy, Springfield" and Adunata refuses the save with the code `comma` at the field `places`

### Requirement: Field of the places
The form of a gathering SHALL show the places in one field labelled "Orte", in English "Places", with one entry per place followed by a text input, and the hint "Mehrere Orte trennst du mit Komma oder Enter.", in English "Separate several places with a comma or Enter.", below it. The field SHALL offer no selection and no suggestions.

#### Scenario: Two places
- **WHEN** an organizer opens the form of a gathering at "Köln" and "Düsseldorf" in German
- **THEN** the field "Orte" shows the entries "Köln" and "Düsseldorf" in this order, an empty input and the hint below

### Requirement: Entries of the field of the places
An entry SHALL show the name of the place as a button named "<place> ändern", in English "Change <place>", and a button that removes it named "<place> entfernen", in English "Remove <place>". A long name SHALL wrap inside its entry, and the page SHALL never scroll sideways.

#### Scenario: Long name at 390 px
- **WHEN** a place of 200 characters without spaces is shown at a width of 390 px
- **THEN** the name wraps inside its entry and the page has no horizontal scrollbar

### Requirement: Entering places
A comma or the Enter key SHALL turn the typed text into an entry at the end of the list. Pasted text with commas SHALL give one entry per part, in order, without empty parts. Leaving the input SHALL turn the typed text into an entry, after the pointer is released when a pointer caused it. Saving with either button SHALL first turn the typed text into an entry. The window losing the focus SHALL NOT turn it into an entry. Enter with typed text SHALL NOT save the form.

#### Scenario: Comma ends a place
- **WHEN** an organizer types "Köln,"
- **THEN** the field shows the entry "Köln" and an empty input

#### Scenario: Paste
- **WHEN** an organizer pastes "Köln, Düsseldorf,, Halle (Saale), köln"
- **THEN** the field shows the entries "Köln", "Düsseldorf" and "Halle (Saale)" in this order and no message

#### Scenario: Typed text when saving
- **WHEN** an organizer types "Halle" without a comma and chooses "Save" or "Save & add another"
- **THEN** the stored gathering has "Halle" as its last place

#### Scenario: Click below the field
- **WHEN** an organizer has typed "Halle" and clicks "Save & add another"
- **THEN** the click reaches the button and the stored gathering has "Halle" as its last place

### Requirement: Changing places
The Backspace key in the empty input SHALL open the last entry as text in the input. A click or a tap on the name of an entry, or the keyboard on its button, SHALL open that entry as text in the input, and the changed place SHALL return to its old position. Removing an entry SHALL move the focus to the button that removes the next entry, or the previous when it was the last. Without an entry left the focus SHALL move to the input when the keyboard removed it and to the field otherwise.

#### Scenario: Backspace
- **WHEN** the field holds "Köln" and "Düsseldorf" and the organizer presses Backspace in the empty input
- **THEN** the field holds the entry "Köln" and the input holds "Düsseldorf"

#### Scenario: Replace the only place
- **WHEN** the field holds "Köln", the organizer clicks its name, replaces the text by "Bonn" and presses Enter
- **THEN** the field holds the one entry "Bonn"

#### Scenario: Change the first of two
- **WHEN** the field holds "Köln" and "Düsseldorf" and the organizer opens "Köln", changes it to "Bonn" and presses Enter
- **THEN** the field holds "Bonn" and "Düsseldorf" in this order

#### Scenario: Remove with the keyboard
- **WHEN** the field holds "Köln" and "Düsseldorf" and the organizer removes "Köln" with the keyboard
- **THEN** the field holds "Düsseldorf" and the focus is on the button "Düsseldorf entfernen"

#### Scenario: Remove the last entry by pointer
- **WHEN** the field holds only "Köln" and the organizer removes it with a click
- **THEN** the focus is on the field and not on the input

### Requirement: Duplicate places in the form
The field SHALL not add a place that the list already holds without regard to case. The typed text SHALL stay in the input and a line below the hint SHALL read "<place> steht schon in der Liste.", in English "<place> is already in the list.", in the muted text colour and without a status colour, until the organizer types again.

#### Scenario: Duplicate typed
- **WHEN** the field holds "Köln" and the organizer types "köln" and presses Enter
- **THEN** the field still holds one entry, the input holds "köln" and the line reads "köln steht schon in der Liste."

#### Scenario: Line goes away
- **WHEN** the line about a duplicate shows and the organizer types a letter
- **THEN** the line is gone

### Requirement: Places for screen readers
The list of entries SHALL be named "Gewählte Orte", in English "Chosen places". The input SHALL be described by the hint and by the sentence "Die Rücktaste im leeren Feld öffnet den letzten Ort zum Ändern.", in English "Backspace in the empty field opens the last place for changes.".

#### Scenario: Description of the input
- **WHEN** an organizer reaches the input of the places in German
- **THEN** the list of entries is named "Gewählte Orte" and the input is described by "Mehrere Orte trennst du mit Komma oder Enter." and "Die Rücktaste im leeren Feld öffnet den letzten Ort zum Ändern."

### Requirement: Announcements of the places
Each change SHALL be announced in an element with `role="status"`: "<places> hinzugefügt.", "<place> entfernt.", "<place> zum Ändern geöffnet." and the line about a duplicate, in English "<places> added.", "<place> removed.", "<place> opened for changes.".

#### Scenario: Added
- **WHEN** an organizer adds "Köln" in German
- **THEN** the status element reads "Köln hinzugefügt."

#### Scenario: Removed
- **WHEN** an organizer removes "Köln" in English
- **THEN** the status element reads "Köln removed."

### Requirement: Errors of the field of the places
The field of the places SHALL show a refusal of the server as the other fields of the form do, with an edge in the error colour and the message below. A refused save with an error at `places` SHALL move the focus to the input of the places.

#### Scenario: Save without a place
- **WHEN** an organizer saves a gathering with an empty field of the places
- **THEN** the field shows "Gib mindestens einen Ort an." with the error edge and the focus is on the input of the places

### Requirement: Messages of the places
In German the codes at the field `places` SHALL read: `required` "Gib mindestens einen Ort an.", `tooLong` "Ein Ort hat höchstens 200 Zeichen.", `comma` "Ein Ort enthält kein Komma. Öffne ihn und trenne die Orte mit Enter.", `duplicate` "Jeder Ort darf nur einmal vorkommen." and `tooMany` "Ein Treffen hat höchstens 20 Orte.".

#### Scenario: Stored place with a comma
- **WHEN** an organizer saves a gathering whose stored place is "Music academy, Springfield"
- **THEN** the field shows "Ein Ort enthält kein Komma. Öffne ihn und trenne die Orte mit Enter." and keeps the entry

### Requirement: English messages of the places
In English the codes at the field `places` SHALL read: `required` "Enter at least one place.", `tooLong` "A place has at most 200 characters.", `comma` "A place holds no comma. Open it and separate the places with Enter.", `duplicate` "Each place may appear only once." and `tooMany` "A gathering has at most 20 places.".

#### Scenario: Save without a place in English
- **WHEN** an organizer whose language is English saves a gathering with an empty field of the places
- **THEN** the field shows "Enter at least one place."

### Requirement: Joined places
Every page and every mail that names the place of a gathering SHALL show its places joined as a list in the language of the reader: German joins the last two with " und " and the others with ", ", English joins two with " and " and three or more with ", " and ", and " before the last.

#### Scenario: German
- **WHEN** a gathering has the places "Köln", "Düsseldorf" and "Halle"
- **THEN** a German page and a German mail show "Köln, Düsseldorf und Halle"

#### Scenario: English
- **WHEN** the same gathering is shown in English
- **THEN** page and mail show "Köln, Düsseldorf, and Halle", and with only "Köln" and "Düsseldorf" they show "Köln and Düsseldorf"

### Requirement: Where places are joined
Pages and mails SHALL give the same text for the same list and language. The gathering list, the overview of a gathering, the response page and the place line and cancellation sentence of the mails are such places. Text of a place SHALL stay escaped in the HTML of mails.

#### Scenario: Response page
- **WHEN** a member whose language is German opens the personal link of a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** the italic line reads "Köln und Düsseldorf, März 2027"

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Köln" and "Düsseldorf" from 12 to 14 March 2027 and a member's language is German
- **THEN** both parts read "Probenwochenende in Köln und Düsseldorf, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
