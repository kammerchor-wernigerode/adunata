## MODIFIED Requirements

### Requirement: HTML part of the invitation mail
The HTML part of the invitation mail SHALL show, in this order, the head, the greeting, the request to answer with the last day, the button with the personal link, the note that the link is personal, a separator, the description if any and the sentence about the calendar file. Once the gathering has begun, the sentence for a begun gathering of "Last day to answer in mails" SHALL replace the request and the button SHALL offer to view the gathering. For a gathering in one or more projects the head SHALL end below the full date with "Part of {names}", in German "Teil von {names}", as a muted paragraph with `class="muted"` in 14 px in the sans-serif typeface. The mail SHALL hold no link to a project and no description of a project, and its subject, its preheader and its calendar file SHALL stay as they are without a project.

#### Scenario: Head and button of the HTML part
- **WHEN** Adunata invites a member whose language is German to the gathering "Probenwochenende" at Kloster Drübeck from Friday 12 to Sunday 14 March 2027
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, then "Probenwochenende" as a heading, then a day strip with the German cells "Fr 12.", "Sa 13." and "So 14.", then the German "Freitag, 12. bis Sonntag, 14. März 2027", and it holds a link with the label "Answer now", in German "Jetzt antworten", whose target is the personal link
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the cells "Fri 12", "Sat 13" and "Sun 14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Button once the gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer invites a member whose language is German or resends an invitation to them
- **THEN** the HTML part holds a link with the label "View gathering", in German "Treffen ansehen", whose target is the personal link and holds no "Answer now", in German "Jetzt antworten"

#### Scenario: English button once the gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer invites a member whose language is English
- **THEN** the HTML part holds a link with the label "View gathering" whose target is the personal link and holds no "Answer now"

#### Scenario: Note about the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** both parts hold "This link is personal. Please do not forward this mail, because it works without a password.", in German "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort."

#### Scenario: Without a description
- **WHEN** Adunata invites a member to a gathering without a description
- **THEN** the separator is followed only by the sentence about the calendar file

#### Scenario: Entered values in the head
- **WHEN** an organizer names a gathering `<b>Probe</b>` at the place `<i>Saal</i>` and Adunata sends the invitation
- **THEN** the heading and the place line of the HTML part show the text as written and the HTML part holds no `<b>` or `<i>` element from it

#### Scenario: Head of a gathering in a project
- **WHEN** an organizer invites a member whose language is English to the gathering of the scenario "Head and button of the HTML part", which lies in the project "Weihnachtsoratorium 2027", or resends the invitation
- **THEN** the HTML part shows "Part of Weihnachtsoratorium 2027" directly after the full date and before the greeting, as a paragraph with `class="muted"` in 14 px that sets no font family of its own
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027"
- **AND** the mail holds no link to a page under `/projects`, its subject and preheader equal those of the same gathering without a project, and its calendar file names no project

#### Scenario: Two projects with long names in the head
- **WHEN** Adunata invites a member whose language is English to a gathering in two projects whose names have 100 characters each
- **THEN** the HTML part shows both full names by name ignoring case joined by " and ", in German " und ", after "Part of", in German "Teil von"

#### Scenario: Project name with markup
- **WHEN** a gathering lies in the project `<b>Passion</b>` and Adunata sends the invitation to a member whose language is English
- **THEN** the HTML part shows "Part of <b>Passion</b>" as written and holds no `<b>` element from it

#### Scenario: Head of a gathering without a project
- **WHEN** Adunata invites a member to a gathering that lies in no project
- **THEN** the HTML part holds no "Part of", in German "Teil von", and the greeting follows the full date

### Requirement: Plain text part of the invitation mail
The plain text part of the invitation mail SHALL carry the same content in the same order, opening with the place line, the title and the full date on their own lines and showing the full personal link where the HTML part shows the button. For a gathering in one or more projects the line "Part of {names}", in German "Teil von {names}", SHALL follow the full date on a line of its own, before the empty line and the greeting.

#### Scenario: Plain text part
- **WHEN** Adunata queues the invitation mail of the scenario "Head and button of the HTML part"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende" and "Friday, March 12 to Sunday, March 14, 2027", in German "Kloster Drübeck, März 2027", "Probenwochenende" and "Freitag, 12. bis Sonntag, 14. März 2027", and holds the full personal link on a line of its own

#### Scenario: Plain text part of a gathering in a project
- **WHEN** Adunata invites the member Mehmet whose language is English to the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,"

#### Scenario: Plain text part of a gathering in two projects
- **WHEN** Adunata invites a member to a gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028"
- **THEN** the fourth line of the plain text part reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil von Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Plain text part of a gathering without a project
- **WHEN** Adunata invites a member to a gathering that lies in no project
- **THEN** the plain text part holds no "Part of", in German "Teil von", and the full date is followed by an empty line and the greeting

### Requirement: Reminder mail
The body of the reminder mail SHALL follow the invitation mail, with the head of a mail about a gathering, the new personal link as the button "Answer now", in German "Jetzt antworten", and the links to the privacy notice and the imprint when the operator configured them. In place of the request to answer it SHALL say that no answer has arrived yet, with the last day to answer when there is one, and that a reply to the mail does not reach Adunata. For a gathering in one or more projects its head SHALL show "Part of {names}", in German "Teil von {names}", in both parts as the invitation mail does.

#### Scenario: Reminder content
- **WHEN** Adunata reminds a member and the operator configured a privacy notice and an imprint
- **THEN** the mail says that no answer has arrived yet and contains the title, location, span, the new personal link and both legal links

#### Scenario: Reply by mail
- **WHEN** Adunata reminds a member whose language is German and the operator set no name of the ensemble
- **THEN** the HTML part holds "Answer with the button. A reply to this mail does not reach Adunata.", in German "Antworte über den Knopf. Eine Antwort auf diese Mail kommt bei Adunata nicht an." and the plain text part holds "Answer through the link. A reply to this mail does not reach Adunata.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an."

#### Scenario: Reminder without a deadline
- **WHEN** Adunata reminds a member whose language is German for a gathering without a deadline
- **THEN** the sentence after the greeting reads "we have no answer from you yet.", in German "von dir ist noch keine Antwort eingegangen."

#### Scenario: Reminder of a gathering in a project
- **WHEN** Adunata reminds the member Mehmet whose language is English of the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** the HTML part shows "Part of Weihnachtsoratorium 2027" after the full date and before the greeting as a paragraph with `class="muted"` in 14 px
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,", and the HTML part shows "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027"
