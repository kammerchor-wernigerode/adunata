# Spec Delta

## ADDED Requirements

### Requirement: Word for a mark
Days or places of a gathering that are marked as not fixed yet SHALL read with the word "Probably", in German "Voraussichtlich", before them, once before all places. It SHALL start with a capital letter at the start of a line or a value and with a small one within a line, a sentence or a subject and after a colon. No preposition SHALL follow or precede it. No text about a mark SHALL use the German "vorläufig", which belongs to an answer.

#### Scenario: Several places
- **WHEN** the places "Hannover" and "Celle" are marked and stand alone in a line
- **THEN** the line reads "Probably Hannover and Celle", in German "Voraussichtlich Hannover und Celle"

#### Scenario: Within a line
- **WHEN** a notice names the stored gathering "Tour" from 12 March 2027 at 18:00 to 14 March 2027 at 15:00 with marked days
- **THEN** it reads "Tour, probably Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00 saved.", in German "Tour, voraussichtlich Fr., 12. März, 18:00 – So., 14. März 2027, 15:00 gespeichert."

### Requirement: Marked days in a text
Wherever a page or a mail names start and end of one gathering in a text, in the compact, short or full form or as days without times, the mark SHALL stand before it when the days are marked. That covers rows, subtitles, notices, options, "The whole time" in the response form, subjects and entries of a mail.

#### Scenario: Line of its own
- **WHEN** an organizer opens the page "Line-up at this gathering" of a gathering without times from 12 to 14 March 2027 with marked days
- **THEN** the line below the heading reads "Probably Fri, March 12 – Sun, March 14, 2027", in German "Voraussichtlich Fr., 12. – So., 14. März 2027"

#### Scenario: Subject of a mail
- **WHEN** Adunata invites a member to that gathering
- **THEN** the subject ends with ", probably March 12–14, 2027", in German ", voraussichtlich 12.–14. März 2027"

#### Scenario: The whole time
- **WHEN** a member opens the response form of a gathering from Friday to Sunday without times and with marked days
- **THEN** the second line of "The whole time" reads "Probably Friday to Sunday", in German "Voraussichtlich Freitag bis Sonntag"

### Requirement: Marked days beside their days
Where a day strip or a date block shows marked days on a page, a line SHALL carry the mark: "Probably" and the compact form for a gathering with times, or "Probably" and the days in words with day and month for one without. The line SHALL stand where the line of the times stands, in its size and colour. The form of a gathering SHALL show no such line, because its checkbox says the same.

#### Scenario: Several days without times
- **WHEN** a member opens the personal link of a gathering from 12 to 14 March 2027 without times and with marked days
- **THEN** the line below the day strip reads "Probably March 12 to 14", in German "Voraussichtlich 12. bis 14. März"

#### Scenario: One day without times
- **WHEN** the gathering lasts only 19 June 2027
- **THEN** the line reads "Probably June 19", in German "Voraussichtlich 19. Juni"

#### Scenario: Form of a gathering
- **WHEN** an organizer ticks the checkbox below start and end
- **THEN** the form shows the day strip as before and no line with "Probably" below it

### Requirement: Parts without the mark of the days
The cells and the name of a day strip, a date block, a month with its year, the span of a project, the last day to answer and a day in a message about a field SHALL stay as they are when the days of a gathering are marked.

#### Scenario: Head of a project
- **WHEN** the only gathering of a project runs from 12 to 14 March 2027 with marked days
- **THEN** the head of the project names 12 to 14 March 2027 without "Probably"

#### Scenario: Last day to answer
- **WHEN** a member opens the personal link of a gathering with marked days and a deadline
- **THEN** the sentence about the last day to answer reads as without the mark

## MODIFIED Requirements

### Requirement: Gathering without times in a text
A gathering without times SHALL read at every place as it does without this requirement. No form SHALL add a time, a word or a mark to it, except the word "Probably" for days that are not fixed yet, as "Word for a mark" says.

#### Scenario: Whole days
- **WHEN** a gathering from 12 to 14 March 2027 has no times and its days are not marked
- **THEN** the list of gatherings, the overview, the response page and the mails name its days and no time
