## MODIFIED Requirements

### Requirement: Invitation mail
The invitation mail SHALL name the gathering, its places joined as "Joined places" of `gatherings` describes, and its span and SHALL contain the member's personal link. Its subject SHALL name the title and the span of the gathering, separated by a comma. It SHALL be written in the member's language. It SHALL link the privacy notice and the imprint when the operator configured them, inside the surface after the content. Its HTML part SHALL show, in this order, the head of a mail about a gathering, the greeting, the request to answer with the last day to answer, the button "Jetzt antworten" with the personal link, the note "Dieser Link ist persönlich." followed by the request not to forward the mail, a separator, the description of the gathering when it has one and the sentence about the calendar file. Its plain text part SHALL carry the same content in the same order, opening with the place line, the title and the full date on their own lines and showing the full personal link where the HTML part shows the button.

#### Scenario: Mail content
- **WHEN** Adunata sends an invitation to a member whose language is German
- **THEN** the mail is in German and contains the title, the joined places, span and personal link of the gathering

#### Scenario: Subject names title and span
- **WHEN** Adunata sends an invitation for the gathering "Probenwochenende" from 12 to 14 March 2027 to a member whose language is German
- **THEN** the subject of the mail is `Einladung: Probenwochenende, 12.–14. März 2027`

#### Scenario: Head and button of the HTML part
- **WHEN** Adunata invites a member whose language is German to the gathering "Probenwochenende" at Kloster Drübeck from Friday 12 to Sunday 14 March 2027
- **THEN** the HTML part shows "Kloster Drübeck, März 2027" in italics, then "Probenwochenende" as a heading, then a day strip with the cells "Fr 12.", "Sa 13." and "So 14.", then "Freitag, 12. bis Sonntag, 14. März 2027", and it holds a link with the label "Jetzt antworten" whose target is the personal link

#### Scenario: Note about the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** both parts hold "Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort."

#### Scenario: Plain text part
- **WHEN** Adunata queues the invitation mail of the scenario "Head and button of the HTML part"
- **THEN** the plain text part starts with the lines "Kloster Drübeck, März 2027", "Probenwochenende" and "Freitag, 12. bis Sonntag, 14. März 2027" and holds the full personal link on a line of its own

#### Scenario: Without a description
- **WHEN** Adunata invites a member to a gathering without a description
- **THEN** the separator is followed only by the sentence about the calendar file

#### Scenario: Entered values in the head
- **WHEN** an organizer names a gathering `<b>Probe</b>` at the place `<i>Saal</i>` and Adunata sends the invitation
- **THEN** the heading and the place line of the HTML part show the text as written and the HTML part holds no `<b>` or `<i>` element from it

#### Scenario: Two places in the head
- **WHEN** Adunata invites a member whose language is German to a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** both parts open with the place line "Köln und Düsseldorf, März 2027"
