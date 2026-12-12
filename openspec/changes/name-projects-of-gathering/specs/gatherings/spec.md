## MODIFIED Requirements

### Requirement: Cancellation mail content
The HTML part of the mail SHALL show the head of a mail about a gathering with the heading "Cancelled: ", in German "Abgesagt: ", and the title, a day strip with a dashed edge whose every weekday and every number is struck through on its own, then the greeting, the sentence that the gathering does not take place followed by "There is nothing more for you to do.", in German "Du musst nichts weiter tun.", and the sentence about the calendar file. Its plain text part SHALL carry the same content. For a gathering in one or more projects the head of both parts SHALL end with the line "Part of {names}", in German "Teil von {names}", below the full date, as the invitation mail shows it.

#### Scenario: Content of the cancellation mail
- **WHEN** an organizer cancels the gathering "Probenwochenende" at Kloster Drübeck from 12 to 14 March 2027 and a member's language is German
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, the heading "Cancelled: Probenwochenende", in German "Abgesagt: Probenwochenende", a day strip with a dashed edge in which the German "Fr", "12.", "Sa", "13.", "So" and "14." are each struck through on their own, and the German "Freitag, 12. bis Sonntag, 14. März 2027", and both parts read "Probenwochenende in Kloster Drübeck, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende in Kloster Drübeck, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the struck cells "Fri", "12", "Sat", "13", "Sun" and "14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Legal links in the cancellation mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer cancels a gathering for a member whose language is German
- **THEN** both parts of the cancellation mail end with links labelled "Privacy notice", in German "Datenschutzerklärung", and "Imprint", in German "Impressum", to the two addresses, after the sentence about the calendar file

#### Scenario: Cancellation of a gathering in a project
- **WHEN** an organizer cancels the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027", for the member Mehmet whose language is English
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Cancelled: Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** the HTML part shows "Part of Weihnachtsoratorium 2027" after the full date and before the greeting as a paragraph with `class="muted"` in 14 px, and holds no link to a project
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the heading "Cancelled: Probenwochenende Frühjahr", in German "Abgesagt: Probenwochenende Frühjahr", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,"

#### Scenario: Cancellation of a gathering without a project
- **WHEN** an organizer cancels a gathering that lies in no project
- **THEN** neither part of the mail holds "Part of", in German "Teil von", and the plain text part follows the full date with an empty line and the greeting

### Requirement: Rows of the gathering list
Each row SHALL show a date block, the title as a link, the location and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline. A cancelled gathering SHALL show the label "Cancelled", in German "Abgesagt", and one sentence with the number of members invited, never a tally bar. A row in the group of a project SHALL name the other projects of its gathering below the location, muted in small text, as "also in Passion", in German "auch in Passion", with several names by name ignoring case and joined as places are joined. In the list by date, upcoming and past, a row of a gathering in one or more projects SHALL show "Part of {names}", in German "Teil von {names}", below the location, muted in small text and without a link, as "Page about one gathering" of `user-interface` describes the line. A row that stands under a project, in the group of a project or on the page of a project, SHALL never show "Part of". A row of the section "Without project" SHALL name no project.

#### Scenario: Cancelled gathering in a year
- **WHEN** an open year holds a cancelled past gathering to which 3 members were invited
- **THEN** its row shows the label "Cancelled", in German "Abgesagt", with a dashed edge, no tally bar and "3 invitees were told of the cancellation.", in German "3 Eingeladene haben eine Absage bekommen."

#### Scenario: Row with responses
- **WHEN** an upcoming gathering has 18 accepted, 3 tentative, 6 declined and 4 pending invitations and its last day to answer is 25 February 2027
- **THEN** its row shows a date block, the title as a link, the location, a tally bar, "18 yes, 3 maybe, 6 no, 4 pending", in German "18 Ja, 3 vielleicht, 6 Nein, 4 offen", and "Answers until 02/25/2027", in German "Antworten bis 25.02.2027"

#### Scenario: Deadline passed
- **WHEN** the last day to answer of an upcoming gathering with invitations has passed
- **THEN** its row reads "The deadline has passed.", in German "Die Frist ist abgelaufen.", below the counts

#### Scenario: No deadline or past gathering
- **WHEN** an upcoming gathering with invitations has no deadline, or a gathering with invitations is past
- **THEN** its row shows the counts and no note about the deadline

#### Scenario: No invitations
- **WHEN** a gathering that is not cancelled has no invitations
- **THEN** its row reads "Nobody invited yet.", in German "Noch niemand eingeladen.", and shows no tally bar

#### Scenario: Cancelled with one or no invitee
- **WHEN** a cancelled gathering had one invitation, or none
- **THEN** its row reads "One invited person was told of the cancellation." or "Nobody was invited.", in German "Eine eingeladene Person hat eine Absage bekommen." or "Niemand war eingeladen."

#### Scenario: Also in another project
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and the organizer looks at its row in the group of Weihnachtsoratorium
- **THEN** the row reads "also in Passion", in German "auch in Passion", below the location, and shows no "Part of", in German "Teil von"

#### Scenario: Also in two other projects
- **WHEN** a gathering lies in the projects Weihnachtsoratorium, passion and Johannes and the organizer looks at its row in the group of Weihnachtsoratorium in English
- **THEN** the row reads "also in Johannes and passion"

#### Scenario: Row of a gathering in projects
- **WHEN** an organizer opens the gathering list by date with an upcoming gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and an open past year with a gathering in the project "Passion 2028"
- **THEN** the upcoming row shows "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil von Passion 2028 und Weihnachtsoratorium 2027", below the location, muted in small text and without a link
- **AND** the past row shows "Part of Passion 2028", in German "Teil von Passion 2028", below the location

#### Scenario: Row of a gathering without a project
- **WHEN** the gathering list by date shows a gathering that lies in no project
- **THEN** its row shows no "Part of", in German "Teil von"

#### Scenario: Row under a project
- **WHEN** an organizer opens the page of the project "Weihnachtsoratorium 2027" with a gathering that also lies in "Passion 2028"
- **THEN** the row of that gathering reads "also in Passion 2028", in German "auch in Passion 2028", below the location and shows no "Part of", in German "Teil von"
