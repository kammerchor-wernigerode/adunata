# Spec Delta

## ADDED Requirements

### Requirement: Times in the invitation mail and the reminder mail
The invitation mail and the reminder mail of a gathering with times SHALL name the times in the subject in the short form of `user-interface` in place of the span of days. Below the day strip they SHALL name them in the full form, in the HTML part and in the text part. The day strip SHALL stay as it is. The mail of a gathering without times SHALL read as it does without this requirement.

#### Scenario: Subject of the invitation
- **WHEN** an organizer invites a member to "Spring rehearsal weekend" from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** the subject reads "Invitation: Spring rehearsal weekend, Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00", in German "Einladung: Probenwochenende Frühjahr, Fr., 12. März, 18:00 – So., 14. März 2027, 15:00"

#### Scenario: Subject of the reminder
- **WHEN** an organizer reminds a member of "Sectional rehearsal" on 19 June 2027 from 10:00 to 17:00
- **THEN** the subject reads "Reminder: Sectional rehearsal, Sat, June 19, 2027, 10:00–17:00", in German "Erinnerung: Stimmprobe, Sa., 19. Juni 2027, 10:00–17:00"

#### Scenario: Head of the mail
- **WHEN** a member reads the invitation to that weekend in German
- **THEN** the line below the day strip reads "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00", in German "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00", and the text part holds the same line

#### Scenario: Time zone in the mail
- **WHEN** both times of the gathering lie in Europe/Helsinki and the instance has the time zone Europe/Berlin
- **THEN** subject and line end with "(both Helsinki time)", in German "(beides Ortszeit Helsinki)"

#### Scenario: Gathering without times
- **WHEN** an organizer invites a member to a gathering without times
- **THEN** subject and head name the days as before

## MODIFIED Requirements

### Requirement: Language and subject of the reminder mail
The reminder mail SHALL be written in the member's language. Its subject SHALL start with `Reminder:`, in German `Erinnerung:`, and then name the title and the span of a gathering without times, or the times of a gathering with times, separated by a comma, as the invitation does.

#### Scenario: Subject of a German reminder
- **WHEN** Adunata reminds a member whose language is German for the gathering "Probenwochenende" from 12 to 14 March 2027
- **THEN** the subject of the mail is the German `Erinnerung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Subject of an English reminder
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the subject of the mail starts with `Reminder: Probenwochenende, `

### Requirement: HTML part of the invitation mail
The HTML part of the invitation mail SHALL show, in this order, the head, the greeting, the request to answer with the last day, the button with the personal link, the note that the link is personal, a separator, the description if any and the sentence about the calendar file. Once the gathering has begun, the sentence for a begun gathering of "Last day to answer in mails" SHALL replace the request and the button SHALL offer to view the gathering. For a gathering with times the subject and the line of the date SHALL name the times as "Times in the invitation mail and the reminder mail" says.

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

### Requirement: Plain text part of the invitation mail
The plain text part of the invitation mail SHALL carry the same content in the same order, opening with the place line, the title and the full date on their own lines and showing the full personal link where the HTML part shows the button. For a gathering in one or more projects the line "Part of {names}", in German "Teil von {names}", SHALL follow the full date on a line of its own, before the empty line and the greeting. For a gathering with times the subject and the line of the date SHALL name the times as "Times in the invitation mail and the reminder mail" says.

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
