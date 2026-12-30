# Spec Delta

## MODIFIED Requirements

### Requirement: Project line on pages about a gathering
A gathering that lies in one or more projects SHALL show on a page or in a mail about one gathering, directly below the day strip, or below the line of the times of a gathering with times, and muted in small text, the line "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several. `{names}` SHALL be the current names of its projects by name ignoring case, joined in the language of the reader as "Joined places" of `gatherings` joins places. A gathering without a project SHALL show no line.

#### Scenario: Response page of a gathering in a project
- **WHEN** a member whose language is English opens the personal link of an open gathering with a description that lies in the project "Weihnachtsoratorium 2027"
- **THEN** directly below the day strip and before the description the page shows "Part of Weihnachtsoratorium 2027" muted in small text, and the line holds no link
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027"

#### Scenario: Two projects by name ignoring case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and a member whose language is English opens its personal link
- **THEN** the line reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Names of mixed case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium", "passion" and "Johannes" and a member whose language is English opens its personal link or reads its invitation
- **THEN** the line reads "Part of Johannes, passion, and Weihnachtsoratorium", in German "Teil der Projekte Johannes, passion und Weihnachtsoratorium", on the response page, on the overview, in the list by date and in the mail

#### Scenario: Three projects
- **WHEN** a gathering lies in the projects "C", "A" and "B" and an organizer opens its overview
- **THEN** the line reads "Part of A, B, and C", in German "Teil der Projekte A, B und C"

#### Scenario: Gathering without a project
- **WHEN** a member opens the personal link of a gathering that lies in no project and an organizer opens its overview
- **THEN** neither page shows "Part of", in German "Teil des Projekts" or "Teil der Projekte", the day strip of the response page is followed by the description of the gathering, and the day strip of the overview is followed by the notes for a cancelled or ended gathering, the deadline and the description

#### Scenario: Response page in every state with a day strip
- **WHEN** a member opens the personal link of a gathering in the project "Passion 2028" that is cancelled, that has begun or that has ended
- **THEN** the page shows "Part of Passion 2028", in German "Teil des Projekts Passion 2028", below the day strip in each of the three states

#### Scenario: Renamed project on the next load
- **WHEN** an organizer renames the project "Passion 2028" to "Passion 2029" and then opens the overview of a gathering in it, and a member opens the personal link of that gathering
- **THEN** both pages read "Part of Passion 2029", in German "Teil des Projekts Passion 2029"

#### Scenario: Gathering with times in a project
- **WHEN** a member opens the personal link of a gathering with times that lies in the project "Passion 2028"
- **THEN** the line of the times stands directly below the day strip and "Part of Passion 2028", in German "Teil des Projekts Passion 2028", directly below that line
