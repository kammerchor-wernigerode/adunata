# Spec Delta

## MODIFIED Requirements

### Requirement: Gatherings on the page of a project
Below the description the page SHALL show the section "Gatherings", in German "Treffen", as `h2` with "Create gathering", in German "Treffen anlegen", to the right of the heading with the variant `outline`. Below it SHALL stand "Upcoming", in German "Kommende", as `h3` in the sans serif with the weight 600, followed by the gatherings that are neither cancelled nor ended, by first day, as rows of the gathering list with date block, title as link to the overview, places if it has any, tally bar and counts.

#### Scenario: One gathering
- **WHEN** an organizer opens the page of a project with one upcoming gathering
- **THEN** "Upcoming" shows its row with the title as a link to its overview and there is no collapsed area

#### Scenario: Gathering without a place
- **WHEN** an organizer opens the page of a project with a gathering without a place
- **THEN** its row shows no line for the places and no text in their stead

### Requirement: Cards of the page of a project
The page SHALL show one card per gathering that has not ended, ordered by first day, with a cancelled one in its place. A card SHALL be a `section` with `aria-labelledby` on its title and show the place line in italics with the month, the title as `h2`, the day strip and `response-last-day` when the gathering has a deadline.

#### Scenario: Card with a deadline
- **WHEN** a member opens the link to a project with a gathering in Drübeck in March 2027 whose deadline is 1 March 2027
- **THEN** its card is a region named by its title and reads "Drübeck, March 2027", the title, the day strip and "Please answer by the end of {day}." with 1 March 2027 as the day, written as the response page writes it

#### Scenario: Card without a place
- **WHEN** a member opens the link to a project with a gathering without a place in March 2027
- **THEN** its card shows the place line "Place to follow, March 2027", in German "Ort folgt, März 2027", as "Place that follows" of `gatherings` says

### Requirement: Rows of the gatherings in the mail of a project
Each gathering SHALL be one row with 16 px between rows, showing the place line as `mail-place` forms it in muted italics, the title in 18 px inside a `strong`, the full date as `full-date-*` forms it, or the times as "Times of a gathering in the mails of a project" says, and in muted text the line of its deadline. The titles SHALL be no headings.

#### Scenario: Titles are no headings
- **WHEN** someone reads the HTML part of a mail of a project
- **THEN** each title of a gathering stands inside a `strong` with 18 px and no `h2` or `h3` holds it

#### Scenario: Gathering without a place
- **WHEN** a mail of a project, such as the invitation or the reminder, names a gathering without a place in March 2027
- **THEN** the place line of that gathering reads "Place to follow, March 2027", in German "Ort folgt, März 2027", in both parts of the mail
