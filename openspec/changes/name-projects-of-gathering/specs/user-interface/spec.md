## MODIFIED Requirements

### Requirement: Page about one gathering
A page or a mail about one gathering SHALL show, in this order, the place of the gathering in italics, its title and its day strip. The response page, the overview of a gathering and the mails about a gathering are such pages. The form of a gathering SHALL instead show title and places as fields and the day strip of the chosen days below the fields of the first and the last day.

A gathering that lies in one or more projects SHALL show on such a page, directly below the day strip and muted in small text, the line "Part of {names}", in German "Teil von {names}". `{names}` SHALL be the current names of its projects by name ignoring case, joined in the language of the reader as "Joined places" of `gatherings` joins places. A mail SHALL show the line below the full date of its head, with the names as they were when Adunata stored the mail. A gathering without a project SHALL show no line. A name SHALL wrap and never be cut. The overview SHALL show each name as a link to the page of its project. The response page and the mails SHALL show the line without a link and SHALL show nothing else about a project.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering at Kloster Drübeck in March 2027
- **THEN** the first section shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title of the gathering and then its day strip

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering
- **THEN** the page still shows the place, the title and the day strip, with a dashed edge on the strip

#### Scenario: Form of a gathering
- **WHEN** an organizer edits a gathering of 3 days
- **THEN** the form shows no italic line of the place, and the day strip with three cells stands below the fields of the first and the last day

#### Scenario: Response page of a gathering in a project
- **WHEN** a member whose language is English opens the personal link of an open gathering with a description that lies in the project "Weihnachtsoratorium 2027"
- **THEN** directly below the day strip and before the description the page shows "Part of Weihnachtsoratorium 2027" muted in small text, and the line holds no link
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027"

#### Scenario: Two projects in alphabetical order
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and a member whose language is English opens its personal link
- **THEN** the line reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil von Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Names of mixed case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium", "passion" and "Johannes" and a member whose language is English opens its personal link or reads its invitation
- **THEN** the line reads "Part of Johannes, passion, and Weihnachtsoratorium", in German "Teil von Johannes, passion und Weihnachtsoratorium", on the response page, on the overview, in the list by date and in the mail

#### Scenario: Three projects
- **WHEN** a gathering lies in the projects "C", "A" and "B" and an organizer opens its overview
- **THEN** the line reads "Part of A, B, and C", in German "Teil von A, B und C"

#### Scenario: Gathering without a project
- **WHEN** a member opens the personal link of a gathering that lies in no project and an organizer opens its overview
- **THEN** neither page shows "Part of", in German "Teil von", the day strip of the response page is followed by the description of the gathering, and the day strip of the overview is followed by the notes for a cancelled or ended gathering, the deadline and the description

#### Scenario: Response page in every state with a day strip
- **WHEN** a member opens the personal link of a gathering in the project "Passion 2028" that is cancelled, that has begun or that has ended
- **THEN** the page shows "Part of Passion 2028", in German "Teil von Passion 2028", below the day strip in each of the three states

#### Scenario: Personal link carries only the names
- **WHEN** someone requests `GET /api/invitation` with the personal link of a gathering in the project "Passion 2028", which has a description
- **THEN** the gathering of the response carries `projectNames` with the single entry "Passion 2028" and holds neither the id nor the description of the project
- **AND** the response page holds no link to a page under `/projects`

#### Scenario: Overview links each project
- **WHEN** an organizer opens the overview of a gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028"
- **THEN** directly below the day strip, before the notes for a cancelled or ended gathering, the deadline and the description, the page shows muted in small text "Part of Passion 2028 and Weihnachtsoratorium 2027"
- **AND** "Passion 2028" and "Weihnachtsoratorium 2027" are each a link to the page of their project that follows "Links", while "Part of" and " and " are plain text

#### Scenario: Overview of a cancelled or ended gathering
- **WHEN** an organizer opens the overview of a cancelled gathering and of an ended gathering, each in the project "Passion 2028"
- **THEN** both pages show "Part of Passion 2028" with "Passion 2028" as a link below the day strip

#### Scenario: Renamed project on the next load
- **WHEN** an organizer renames the project "Passion 2028" to "Passion 2029" and then opens the overview of a gathering in it, and a member opens the personal link of that gathering
- **THEN** both pages read "Part of Passion 2029", in German "Teil von Passion 2029"

#### Scenario: Long names on a narrow screen
- **WHEN** a gathering lies in two projects whose names have 100 characters without spaces, and its overview, its row in the gathering list by date and its response page are shown at 320 px and at 390 px with text at 200 %
- **THEN** each name is visible in full and no page scrolls sideways

#### Scenario: Mail keeps the name it was stored with
- **WHEN** Adunata stores an invitation of a gathering in the project "Passion 2028" in the outbox and an organizer then renames the project to "Passion 2029"
- **THEN** the stored mail still reads "Part of Passion 2028", the rename stores no new mail, and an invitation that the organizer resends afterwards reads "Part of Passion 2029"

#### Scenario: Mail keeps the name of a deleted project
- **WHEN** Adunata stores an invitation of a gathering in the project "Passion 2028" in the outbox and an organizer then deletes the project
- **THEN** the stored mail still reads "Part of Passion 2028", the deletion stores no new mail, and an invitation that the organizer resends afterwards holds no "Part of"
