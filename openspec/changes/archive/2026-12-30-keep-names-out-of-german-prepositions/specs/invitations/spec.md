# Spec Delta

## MODIFIED Requirements

### Requirement: Project in the head of the invitation mail
For a gathering in one or more projects the head SHALL end below the full date with "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, as a muted paragraph with `class="muted"` in 14 px in the sans-serif typeface. The mail SHALL hold no link to a project and no description of a project, and its subject, its preheader and its calendar file SHALL stay as they are without a project.

#### Scenario: Head of a gathering in a project
- **WHEN** an organizer invites a member whose language is English to the gathering of the scenario "Head and button of the HTML part", which lies in the project "Weihnachtsoratorium 2027", or resends the invitation
- **THEN** the HTML part shows "Part of Weihnachtsoratorium 2027" directly after the full date and before the greeting, as a paragraph with `class="muted"` in 14 px that sets no font family of its own
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027"
- **AND** the mail holds no link to a page under `/projects`, its subject and preheader equal those of the same gathering without a project, and its calendar file names no project

#### Scenario: Two projects with long names in the head
- **WHEN** Adunata invites a member whose language is English to a gathering in two projects whose names have 100 characters each
- **THEN** the HTML part shows both full names by name ignoring case joined by " and ", in German " und ", after "Part of", in German "Teil der Projekte"

#### Scenario: Project name with markup
- **WHEN** a gathering lies in the project `<b>Passion</b>` and Adunata sends the invitation to a member whose language is English
- **THEN** the HTML part shows "Part of <b>Passion</b>" as written and holds no `<b>` element from it

#### Scenario: Head of a gathering without a project
- **WHEN** Adunata invites a member to a gathering that lies in no project
- **THEN** the HTML part holds no "Part of", in German "Teil des Projekts" or "Teil der Projekte", and the greeting follows the full date

### Requirement: Plain text part of the invitation mail
The plain text part of the invitation mail SHALL carry the same content in the same order, opening with the place line, the title and the full date, with the times of a gathering that has them, on their own lines and showing the full personal link where the HTML part shows the button. For a gathering in one or more projects the line "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, SHALL follow the full date on a line of its own, before the empty line and the greeting.

#### Scenario: Plain text part
- **WHEN** Adunata queues the invitation mail of the scenario "Head and button of the HTML part"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende" and "Friday, March 12 to Sunday, March 14, 2027", in German "Kloster Drübeck, März 2027", "Probenwochenende" and "Freitag, 12. bis Sonntag, 14. März 2027", and holds the full personal link on a line of its own

#### Scenario: Plain text part of a gathering in a project
- **WHEN** Adunata invites the member Mehmet whose language is English to the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,"

#### Scenario: Plain text part of a gathering in two projects
- **WHEN** Adunata invites a member to a gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028"
- **THEN** the fourth line of the plain text part reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Plain text part of a gathering without a project
- **WHEN** Adunata invites a member to a gathering that lies in no project
- **THEN** the plain text part holds no "Part of", in German "Teil des Projekts" or "Teil der Projekte", and the full date is followed by an empty line and the greeting

### Requirement: Project in the head of the reminder mail
For a gathering in one or more projects its head SHALL show "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, in both parts as the invitation mail does.

#### Scenario: Reminder of a gathering in a project
- **WHEN** Adunata reminds the member Mehmet whose language is English of the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** the HTML part shows "Part of Weihnachtsoratorium 2027" after the full date and before the greeting as a paragraph with `class="muted"` in 14 px
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,", and the HTML part shows "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027"
