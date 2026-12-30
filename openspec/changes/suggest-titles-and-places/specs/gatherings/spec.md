# Spec Delta

## ADDED Requirements

### Requirement: Suggested titles and places
The fields "Title", in German "Titel", and "Places (optional)", in German "Orte (freiwillig)", SHALL suggest titles and places of all stored gatherings, whether upcoming, past or cancelled, in the form of a new and of a stored gathering. A title or a place that no gathering has SHALL stay possible, and choosing a suggestion SHALL never be required.

#### Scenario: Title of a past gathering
- **WHEN** a past gathering is titled "Regular rehearsal" and an organizer types "reg" into "Title" in the form of a new gathering
- **THEN** a list below the field suggests "Regular rehearsal"

#### Scenario: Form of a stored gathering
- **WHEN** another gathering has the place "Wernigerode" and an organizer opens the form of a stored gathering and types "wer" into the field of the places
- **THEN** a list below the field suggests "Wernigerode"

#### Scenario: New value
- **WHEN** an organizer types the title "Summer party" and the place "Harzburg", which no gathering has, and saves
- **THEN** Adunata stores the gathering with "Summer party" and "Harzburg"

### Requirement: Own values of an edited gathering
The form of a stored gathering SHALL NOT count the title and the places of that gathering for the suggestions, so it suggests only values that another gathering has.

#### Scenario: Value of the edited gathering only
- **WHEN** only one gathering has the place "Wernigerodee" and an organizer opens this entry for changes in its form and deletes the last "e"
- **THEN** no list shows

### Requirement: Opening the suggestions
The list SHALL open when an organizer types and at least one suggestion fits the typed text. The focus, text that the form fills in and an entry opened for changes SHALL NOT open it before the organizer types. Without typed text or without a fitting suggestion no list and no message SHALL show.

#### Scenario: Focus alone
- **WHEN** an organizer stores a gathering with "Save & add another", in German "Speichern & Weiter", and the focus is on the title
- **THEN** no list shows until the organizer types

#### Scenario: Entry opened for changes
- **WHEN** another gathering has the place "Köln" and an organizer opens the entry "Köln" for changes with Backspace
- **THEN** no list shows, and after the organizer deletes the "n" the list suggests "Köln"

#### Scenario: Nothing fits
- **WHEN** an organizer types "xyz" and no title has these letters
- **THEN** no list and no message shows

#### Scenario: Only spaces
- **WHEN** an organizer types a space into the empty title
- **THEN** no list shows

### Requirement: Search of the suggestions
A suggestion SHALL fit when it holds the typed characters in their order, also with other characters between them. Case and spaces around the typed text SHALL not matter.

#### Scenario: Part of a value
- **WHEN** a gathering has the place "Parish hall Wernigerode" and an organizer types "WERNI" into the field of the places
- **THEN** the list suggests "Parish hall Wernigerode"

#### Scenario: Letter doubled
- **WHEN** a gathering has the place "Salzburg" and an organizer types "saal"
- **THEN** the list does not suggest "Salzburg"

#### Scenario: Letter left out
- **WHEN** a gathering has the place "Köln" and an organizer types "kln"
- **THEN** the list suggests "Köln"

### Requirement: Order and number of the suggestions
The list SHALL show at most 5 suggestions, the closest match first. A value that starts with the typed text SHALL stand before one with a later word that starts with it, that one before a value that holds it only inside a word, and that one before a value with other characters between the typed ones. Equally close values SHALL stand by the number of gatherings that have them, the highest first, and then by the alphabet of the language that Adunata shows.

#### Scenario: Match before frequency
- **WHEN** five gatherings are titled "Dress rehearsal", one is titled "Rehearsal weekend" and an organizer types "reh"
- **THEN** "Rehearsal weekend" stands before "Dress rehearsal"

#### Scenario: Frequency between equal matches
- **WHEN** one gathering is titled "Rehearsal", three are titled "Rehearsal weekend" and an organizer types "reh"
- **THEN** "Rehearsal weekend" stands before "Rehearsal"

#### Scenario: More than five
- **WHEN** seven different titles start with "Reh" and an organizer types "reh"
- **THEN** the list shows five of them

### Requirement: Values left out of the suggestions
Values that differ only in case SHALL give one suggestion, in the spelling that most gatherings have, and SHALL count together. Between equally frequent spellings the one with the upper case first SHALL show. The field of the places SHALL not suggest a place that is already an entry of the field, without regard to case, nor a stored place with a comma, because no gathering can be saved with it.

#### Scenario: Two spellings
- **WHEN** two gatherings have the place "Köln", one has "köln" and an organizer types "k"
- **THEN** the list suggests "Köln" once and not "köln"

#### Scenario: Chosen place
- **WHEN** the field holds the entry "köln", other gatherings have the places "Köln" and "Königswinter" and an organizer types "kö"
- **THEN** the list suggests only "Königswinter"

#### Scenario: Stored place with a comma
- **WHEN** a gathering has the stored place "Music academy, Springfield" and an organizer types "music"
- **THEN** the list does not suggest it

### Requirement: Keys of the suggestions
The list SHALL open without a marked suggestion, and typing SHALL remove the mark. The arrow keys down and up SHALL mark the next and the previous suggestion, go on at the other end of the list and leave the focus and the typed text as they are. Enter SHALL choose the marked suggestion and not save the form. Without a mark every key SHALL work as without the list. The pointer SHALL never mark a suggestion.

#### Scenario: Choose with the keyboard
- **WHEN** the list below the title suggests "Rehearsal weekend" first and the organizer presses the arrow key down and Enter
- **THEN** the title reads "Rehearsal weekend", the list is closed, the focus is in the title and nothing is saved

#### Scenario: Enter without a mark in the title
- **WHEN** a valid form shows suggestions below the title, none is marked and the organizer presses Enter
- **THEN** Adunata saves the gathering with the typed title

#### Scenario: Enter without a mark in the places
- **WHEN** an organizer types "Hal", the list suggests "Halle" without a mark and the organizer presses Enter
- **THEN** the field shows the entry "Hal"

#### Scenario: Up from the typed text
- **WHEN** the list shows three suggestions without a mark and the organizer presses the arrow key up
- **THEN** the third suggestion is marked

### Requirement: Repeats of a held Enter
While an organizer holds Enter in "Title" or in the field of the places, only the first press SHALL count. Its repeats SHALL do nothing, with or without a marked suggestion and whether the list is open or not.

#### Scenario: Enter held on a marked suggestion
- **WHEN** a valid form suggests "Rehearsal" below the title, the organizer marks it and holds Enter
- **THEN** the title reads "Rehearsal" and nothing is saved

### Requirement: Choosing a suggestion
A click, a tap or Enter on a suggestion SHALL choose it, close the list and keep the focus in the field. In "Title" it SHALL replace the typed text. In the field of the places it SHALL become an entry in place of the typed text, at the position where typed text would become one, and SHALL be announced like any added place.

#### Scenario: Click on a place
- **WHEN** an organizer types "wer" into the field of the places and clicks the suggestion "Wernigerode"
- **THEN** the field shows the entry "Wernigerode" and no entry "wer", the input is empty and has the focus, and the status element reads "Wernigerode added.", in German "Wernigerode hinzugefügt."

#### Scenario: Changed place keeps its position
- **WHEN** the field holds "Köln" and "Düsseldorf", the organizer opens "Köln", replaces the text by "bo" and chooses the suggestion "Bonn"
- **THEN** the field holds "Bonn" and "Düsseldorf" in this order

### Requirement: Closing the suggestions
Escape, leaving the field, a press beside the field and the list, saving and turning the typed text into an entry SHALL close the list without choosing a suggestion, also a marked one. Escape SHALL keep the typed text and the focus. The next typed character SHALL open the list again.

#### Scenario: Escape
- **WHEN** the list below the field of the places is open for "wer" and the organizer presses Escape
- **THEN** the list is closed, the input still holds "wer" and has the focus, and typing "n" opens the list again

#### Scenario: Tab with a marked suggestion
- **WHEN** an organizer types "wer" into the field of the places, marks "Wernigerode" and presses Tab
- **THEN** the list is closed, the field shows the entry "wer" and the focus is on the next field

#### Scenario: Refused save
- **WHEN** the list below the title is open, no first day is chosen and the organizer presses Enter without a mark
- **THEN** the list is closed and the focus is on the first day

### Requirement: Suggestions for screen readers
Both inputs SHALL be comboboxes with a list of suggestions, named by their label, that say whether the list is open and which suggestion is marked. The list SHALL carry the name of its field. The hint, the sentence about the keys and the announcements of the places SHALL stay.

#### Scenario: Marked suggestion
- **WHEN** an organizer types "reg" into the title and presses the arrow key down
- **THEN** the title is an expanded combobox named "Title", in German "Titel", whose active descendant is the selected option "Regular rehearsal" in a listbox of the same name

#### Scenario: Closed list
- **WHEN** the list is closed
- **THEN** the combobox is not expanded and names neither a list nor an active descendant

### Requirement: Look of the suggestions
The list SHALL be as wide as its field and lie inside the window. A suggestion SHALL be at least 2.75rem high and break its text instead of cutting it. A list that is higher than the room SHALL scroll and keep the marked suggestion in view. The marked suggestion SHALL have an outline in the highlight colour while the operating system forces its own colours.

#### Scenario: Narrow window with enlarged text
- **WHEN** a gathering has a title of 100 characters without spaces and an organizer types its first letters at 390 px with text at 200 %
- **THEN** the list lies inside the window, the title wraps inside its suggestion and the page does not scroll sideways

### Requirement: Form without the list of gatherings
The form SHALL not wait for the list of gatherings, neither when it opens nor when it saves. While that list is missing or has failed, both fields SHALL work without suggestions, and no failure SHALL show.

#### Scenario: List fails
- **WHEN** an organizer opens the form of a new gathering, the server answers the request for the list of gatherings with status 500 and the organizer fills the form and saves
- **THEN** no list and no failure shows, and Adunata stores the gathering

#### Scenario: Save before the first answer
- **WHEN** an organizer stores "Winter party" with "Save & add another" before the first request for the list of gatherings has its answer
- **THEN** Adunata requests the list again after that answer, and typing "win" into the title suggests "Winter party" once the new answer is there

#### Scenario: List without an answer after the save
- **WHEN** the suggestions have loaded, an organizer stores a gathering with "Save & add another" and the list of gatherings then gets no answer
- **THEN** the form is ready for the next gathering, and the title still has suggestions

## MODIFIED Requirements

### Requirement: Field of the places
The form of a gathering SHALL show the places in one field labelled "Places (optional)", in German "Orte (freiwillig)", with one entry per place followed by a text input, and the hint "Separate several places with a comma or Enter.", in German "Mehrere Orte trennst du mit Komma oder Enter.", below it. The input SHALL suggest places of other gatherings, as "Suggested titles and places" describes.

#### Scenario: Two places
- **WHEN** an organizer opens the form of a gathering at "Köln" and "Düsseldorf" in German
- **THEN** the field "Places (optional)", in German "Orte (freiwillig)", shows the entries "Köln" and "Düsseldorf" in this order, an empty input and the hint below

### Requirement: Entering places
A comma or the Enter key SHALL turn the typed text into an entry at the end of the list, except that Enter with a marked suggestion adds that suggestion. Pasted text with commas SHALL give one entry per part, in order, without empty parts. Leaving the input SHALL turn the typed text into an entry, after the pointer is released when a pointer caused it. Saving with either button SHALL first turn the typed text into an entry. The window losing the focus SHALL NOT turn it into an entry. Enter with typed text SHALL NOT save the form.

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
