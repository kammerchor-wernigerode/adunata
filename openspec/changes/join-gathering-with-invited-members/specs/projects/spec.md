## ADDED Requirements

### Requirement: Joining a gathering with invited members
A gathering at which members stand SHALL join a project while it is neither cancelled nor ended. An invited member SHALL be a member who stands at the gathering, so the join SHALL leave a member taken out there as it is. The join SHALL handle each invited member whom no line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save, by the response at this gathering. A member who accepted or accepted tentatively SHALL enter the line-up of the project, stay at the gathering with the response and the link to it, and stand at the other gatherings of the project as "Line-up stands at the gatherings" describes. Every active member of the line-up who does not stand at the gathering yet SHALL come to it as "Gathering draws from the line-up" describes. Joining SHALL send no mail.

#### Scenario: Join with responses
- **WHEN** the gathering "Adventssingen" lies in no project, 15 of its 27 invited members accepted, 3 accepted tentatively, 4 declined and 5 never answered, the line-up of Weihnachtsoratorium holds 7 active members of whom none stands at "Adventssingen", and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** "Adventssingen" lies in Weihnachtsoratorium, its line-up holds the 18 members who accepted or accepted tentatively and the 7 members it held before, the 18 stand at "Adventssingen" with their responses, the 9 others are asked for Weihnachtsoratorium and have no invitation at "Adventssingen", the 7 stand there without a response and not notified yet, and the outbox of mails holds no new mail

#### Scenario: Accepted member at the other gatherings
- **WHEN** Ben accepted "Adventssingen", Weihnachtsoratorium has the upcoming gathering "Probe", the cancelled gathering "Stimmprobe" and the past gathering "Auftakt", no mail of a project named "Probe" to Ben, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Ben stands at "Probe" without a response and not notified yet, and has no invitation at "Stimmprobe" or "Auftakt"

#### Scenario: Accepted member after a mail of a project
- **WHEN** a mail of Weihnachtsoratorium named "Probe" to Ben, who was asked and then left the asked state, Ben accepted "Adventssingen", and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Ben's invitation at "Probe" is notified and has an active link

#### Scenario: Member taken out at the gathering
- **WHEN** an organizer took Dora off "Adventssingen" before it joins Weihnachtsoratorium
- **THEN** Dora stays taken out there, is not asked for Weihnachtsoratorium and is not in its line-up

#### Scenario: Join of a running gathering
- **WHEN** "Adventssingen" began yesterday and ends tomorrow and joins Weihnachtsoratorium
- **THEN** Adunata stores the join as for an upcoming gathering

### Requirement: Members who become asked through a join
An invited member whom no line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save, and who declined or never answered SHALL become asked in the joining project and SHALL no longer stand at the gathering. Adunata SHALL keep no invitation and no response of the member there. A decline SHALL stay stored with its comment as the decline of the asked member at this gathering, which becomes the response No once the member enters the line-up, as "Joining the line-up by answering" describes.

#### Scenario: Kept decline
- **WHEN** Clara declined "Adventssingen" with the comment "Bin im Urlaub" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Clara is asked for Weihnachtsoratorium, has no invitation at "Adventssingen", her stored decline at "Adventssingen" holds the comment "Bin im Urlaub", and the overview of "Adventssingen" does not list her

#### Scenario: Kept decline counts after joining the line-up
- **WHEN** Clara declined "Adventssingen", it joined Weihnachtsoratorium and Clara then answers Yes to "Probe" through the link to Weihnachtsoratorium
- **THEN** Clara is in the line-up, "Probe" holds Yes and "Adventssingen" holds No

### Requirement: Members who stay at a joining gathering
A member whom a line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save SHALL keep the invitation at the gathering with its response and link, and the join SHALL neither put the member in a line-up nor make the member asked. This SHALL hold for a member of the line-up of the joining project and for a member who stands at the gathering through the line-up of another project of the gathering.

#### Scenario: Member already in the line-up
- **WHEN** Emil is in the line-up of Weihnachtsoratorium, declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Emil still stands at "Adventssingen" with his decline and is not asked for Weihnachtsoratorium

#### Scenario: Member through another project
- **WHEN** "Adventssingen" lies in Passion, Fritz stands there through the line-up of Passion and never answered, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Fritz still stands at "Adventssingen" without a response, is not asked for Weihnachtsoratorium and is not in its line-up

#### Scenario: Accepted member through another project
- **WHEN** "Adventssingen" lies in Passion, Greta stands there through the line-up of Passion and accepted, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Greta still stands at "Adventssingen" with her acceptance and is not in the line-up of Weihnachtsoratorium

### Requirement: Joining two projects in one step
An organizer SHALL be able to tick two or more projects for a gathering with invited members and save them in one step. A member who accepted or accepted tentatively SHALL then enter the line-up of each of them, and a member who declined or never answered SHALL become asked in each of them, with the decline stored for each. The line-ups of all of them SHALL come to the gathering.

#### Scenario: Two projects
- **WHEN** Ben accepted and Clara declined "Adventssingen", and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium and Passion in one step
- **THEN** Ben is in both line-ups, Clara is asked for both projects with her decline stored for both, and every active member of both line-ups stands at "Adventssingen"

### Requirement: Joining cannot be taken back
When a gathering that joined a project with invited members leaves it later, every member who stands at it SHALL stay, the line-up of the project SHALL stay as it is and the members who became asked SHALL not come back to the gathering.

#### Scenario: Leave after the join
- **WHEN** "Adventssingen" joined Weihnachtsoratorium, which made Clara asked, and an organizer then removes the tick of Weihnachtsoratorium and saves
- **THEN** every member who stood at "Adventssingen" before still stands there, the line-up of Weihnachtsoratorium is unchanged, Clara has no invitation at "Adventssingen" and is still asked for Weihnachtsoratorium

### Requirement: Checking a join
The route `POST /api/gatherings/{id}/join-check` SHALL need an organizer session, SHALL take the ids of the projects as the form ticks them and SHALL answer the outcome that "Outcome of a check" describes without storing anything. It SHALL answer with status 401 without a session, 404 for an unknown gathering and 422 with the codes of "Joining and leaving projects" of `gatherings` for a cancelled or ended gathering or a deleted project.

#### Scenario: Check without a session
- **WHEN** a request without a session cookie checks a join
- **THEN** Adunata answers with status 401

#### Scenario: Check for a deleted project
- **WHEN** an organizer checks a join to a project that was deleted meanwhile
- **THEN** Adunata answers with status 422 and the code `deleted` at `projectIds` with the id of that project as `conflict`

### Requirement: Outcome of a check
The outcome SHALL hold the number of invited members, then for each ticked project the gathering does not lie in yet its name, the number of members who enter its line-up, the number of members who become asked split into those who declined and those who never answered, and the number of members of its line-up who come to the gathering. It SHALL then hold the first and last names of every member who leaves the gathering, sorted by last name and then first name, and an opaque confirmation that stands for exactly this outcome.

#### Scenario: Outcome before the save
- **WHEN** an organizer checks the join of "Adventssingen" with its 27 invited members to Weihnachtsoratorium as in "Join with responses"
- **THEN** the answer names 27 invited members, for Weihnachtsoratorium 18 who enter the line-up, 9 who become asked of whom 4 declined and 5 never answered and 7 who come from the line-up, the 9 names sorted by last name and a confirmation, and the gathering, its invitations and the line-up are unchanged

#### Scenario: Members who stay are not counted
- **WHEN** "Adventssingen" lies in Passion, 10 of its 27 invited members stand there only through the line-up of Passion, and an organizer checks the join to Weihnachtsoratorium
- **THEN** none of the 10 is counted among those who enter the line-up or become asked and none of them is named

### Requirement: Confirming the join
A save that joins a project for a gathering at which members stand SHALL carry the confirmation of a check. The server SHALL compute the outcome again under the locks of the save and SHALL store the join only when the confirmation stands for that outcome. Otherwise it SHALL answer with status 422 and the code `changed` at `projectIds` and store nothing. The save of the form and the join SHALL happen in one transaction.

#### Scenario: Response changed after the check
- **WHEN** an organizer checked the join of "Adventssingen" and Clara then changes her response from No to Yes before the organizer saves
- **THEN** the save answers with status 422 and the code `changed` at `projectIds` and "Adventssingen" does not lie in the project

#### Scenario: Member invited after the form opened
- **WHEN** an organizer opens the form of a gathering without invited members, another organizer invites a member, and the first organizer ticks a project and saves without a confirmation
- **THEN** the save answers with status 422 and the code `changed` at `projectIds` and stores nothing

#### Scenario: Unchanged outcome
- **WHEN** an organizer checked the join of "Adventssingen", changed its title in the form and saves with the confirmation while nothing else changed
- **THEN** "Adventssingen" has the new title and lies in the project in the same transaction

### Requirement: Old link to a gathering in a project
When a member becomes asked through a join, the link of the member to the gathering, if the invitation had an active one, SHALL become a link of the member to the project. It SHALL open the page of the member at `/project`, answer on every route of a link to a project as a link to the project does and answer with status 404 on every route of a link to a gathering. A working link to the project that the member had before SHALL keep working. A revoked one SHALL stay revoked, and the old link then SHALL open nothing. A link that stopped working because the member left the line-up SHALL stay stopped. An invitation without an active link SHALL give the member no link. "End of an old link" says when it stops.

#### Scenario: Old link opens the project
- **WHEN** Clara declined "Adventssingen" through her link, "Adventssingen" joins Weihnachtsoratorium and Clara opens that link
- **THEN** the page of Clara in Weihnachtsoratorium opens at `/project` with the card of "Adventssingen" reading "Your response: No"

#### Scenario: Old link on the routes of a gathering
- **WHEN** a request to `GET /api/invitation`, `PUT /api/invitation/response` or `GET /api/invitation/calendar` carries the old secret of Clara's link to "Adventssingen" after the join
- **THEN** Adunata answers with status 404

#### Scenario: Earlier link to the project stays
- **WHEN** Clara was asked for Weihnachtsoratorium by a mail of the project, declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** both the link of the mail and the old link to "Adventssingen" open the page of Clara in Weihnachtsoratorium

#### Scenario: Revoked link to the gathering
- **WHEN** an organizer revoked Clara's link to "Adventssingen" before it joins Weihnachtsoratorium
- **THEN** that link still opens the page of an invalid link after the join

#### Scenario: Revoked link to the project before the join
- **WHEN** Clara is asked for Weihnachtsoratorium, her link to the project was revoked, she declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** her old link to "Adventssingen" opens the page of an invalid link and her link to the project stays revoked

#### Scenario: Former member of the line-up
- **WHEN** Clara was taken out of the line-up of Weihnachtsoratorium, so the link of her earlier mail of the project no longer works, she declined "Adventssingen" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** her old link to "Adventssingen" opens the project and the link of her earlier mail still opens the page of an invalid link

#### Scenario: Secrets of members who stay
- **WHEN** "Adventssingen" joins Weihnachtsoratorium and Ben, who accepted, opens his link to "Adventssingen" and a request to `GET /api/project` carries his secret
- **THEN** the link opens the response page of "Adventssingen" and the request answers with status 404

### Requirement: End of an old link
A newer mail of the project, a revocation of the member's link to the project, the end of the project as "Expiry of a link to a project" describes and a member who is neither asked nor in the line-up SHALL stop the old link as they stop the link to the project.

#### Scenario: Newer mail of the project
- **WHEN** Clara became asked through the join of "Adventssingen", answered Yes to "Probe" through her old link, was taken out of the line-up of Weihnachtsoratorium and is then invited to Weihnachtsoratorium by mail
- **THEN** the old link to "Adventssingen" opens the page of an invalid link and the link of the mail opens the project

#### Scenario: Revoked link to the project
- **WHEN** Clara became asked through the join and her link to Weihnachtsoratorium is revoked
- **THEN** the old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Project ended
- **WHEN** Clara became asked through the join and the last day of the last gathering of Weihnachtsoratorium has passed
- **THEN** the old link to "Adventssingen" opens the page of an invalid link

### Requirement: Old link with two projects
When a member becomes asked in two or more projects through one join, the old link SHALL open the project that begins earliest after the join, as "Span and order of projects" describes, and of projects that begin on the same day the first by name ignoring case. The member SHALL get no link to the other projects until a mail of such a project brings one.

#### Scenario: Earliest project
- **WHEN** Clara declined "Adventssingen" on 6 December, Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen", and "Adventssingen" joins both
- **THEN** Clara's old link opens Weihnachtsoratorium and Clara has no working link to Passion

#### Scenario: Same first day
- **WHEN** neither Weihnachtsoratorium nor Passion has a gathering before "Adventssingen" and "Adventssingen" joins both
- **THEN** Clara's old link opens Passion

### Requirement: Step "Check the change"
The step SHALL stand on the route of the form of the gathering in place of the title of the page and the form, and the form SHALL keep every value while the step is open. From the top it SHALL show the heading "Check the change", in German "Änderung prüfen", as the `h1` of the page with `tabIndex={-1}`, which receives the focus when the step opens, followed by a section with an edge named by the heading that holds the opening sentence, the paragraphs of "Texts of the consequences", the names of "Names in the step", the closing sentence, a region with `role="alert"`, and "Save and add to the project", in German "Speichern und ins Projekt hängen", as `primary` and "Back to the form", in German "Zurück zum Formular", as `outline`.

#### Scenario: Step with 27 invited members
- **WHEN** an organizer ticks Weihnachtsoratorium for "Adventssingen" as in "Join with responses" and chooses "Save"
- **THEN** the heading "Check the change" has the focus and the step reads "Adventssingen joins Weihnachtsoratorium. For its 27 invited members this then holds:", the three paragraphs of the consequences, the 9 names, "This cannot be taken back. If you take the gathering out later, the 9 do not come back.", an empty region with `role="alert"`, "Save and add to the project" and "Back to the form"

### Requirement: Opening and closing sentence of the step
The opening sentence SHALL read "{title} joins {name}. For its 27 invited members this then holds:", in German "{title} kommt in {name}. Für seine 27 Eingeladenen gilt dann:", and for one invited member "{title} joins {name}. For its one invited member this then holds:", in German "{title} kommt in {name}. Für das eine eingeladene Mitglied gilt dann:". The closing sentence SHALL read "This cannot be taken back. If you take the gathering out later, the 9 do not come back.", in German "Das lässt sich nicht zurücknehmen. Hängst du das Treffen später aus, kommen die 9 nicht zurück.", for one member who becomes asked "This cannot be taken back. If you take the gathering out later, the one member does not come back.", in German "Das lässt sich nicht zurücknehmen. Hängst du das Treffen später aus, kommt das eine Mitglied nicht zurück.", and without one only "This cannot be taken back.", in German "Das lässt sich nicht zurücknehmen."

#### Scenario: Nobody becomes asked
- **WHEN** every invited member of the gathering accepted and an organizer opens the step
- **THEN** the step shows no paragraph about asked members, no names and reads "This cannot be taken back." without a second sentence

#### Scenario: One invited member
- **WHEN** the gathering "Adventssingen" has one invited member who declined and an organizer opens the step for Weihnachtsoratorium
- **THEN** the step reads "Adventssingen joins Weihnachtsoratorium. For its one invited member this then holds:" and ends with "This cannot be taken back. If you take the gathering out later, the one member does not come back."

### Requirement: Texts of the consequences
Each consequence SHALL be a paragraph of its own, without a paragraph for a count of 0, with the part before the first verb in the weight 600. The members who enter the line-up SHALL read "18 take part in {name}, because they accepted or accepted tentatively.", in German "18 wirken in {name} mit, denn sie haben zugesagt oder vorläufig zugesagt.", for one "One member takes part in {name}, because they accepted or accepted tentatively.", in German "Ein Mitglied wirkt in {name} mit, denn es hat zugesagt oder vorläufig zugesagt." The members of the line-up who come SHALL read "7 members of the line-up of {name} come to {title}, not notified yet.", in German "7 Mitwirkende von {name} kommen an {title}, noch nicht benachrichtigt.", for one "One member of the line-up of {name} comes to {title}, not notified yet.", in German "Einer der Mitwirkenden von {name} kommt an {title}, noch nicht benachrichtigt."

#### Scenario: Plural texts
- **WHEN** the step shows the join of "Adventssingen" as in "Join with responses"
- **THEN** it reads "18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.", the paragraph of the asked members and "7 members of the line-up of Weihnachtsoratorium come to Adventssingen, not notified yet.", with "18", "9" and "7 members of the line-up of Weihnachtsoratorium" in the weight 600

#### Scenario: Nobody comes from the line-up
- **WHEN** every active member of the line-up of the ticked project stands at the gathering already and an organizer opens the step
- **THEN** the step shows no paragraph about members of the line-up who come to the gathering

#### Scenario: One of each
- **WHEN** one invited member accepted, one declined and the line-up brings one member
- **THEN** the step reads "One member takes part in Weihnachtsoratorium, because they accepted or accepted tentatively.", "One member no longer stands at Adventssingen and is asked in Weihnachtsoratorium. They declined. Their link to Adventssingen then leads to the project." and "One member of the line-up of Weihnachtsoratorium comes to Adventssingen, not notified yet."

### Requirement: Paragraph of the members who become asked
The paragraph SHALL read "9 no longer stand at {title} and are asked in {name}.", in German "9 stehen nicht mehr an {title} und sind in {name} angefragt.", for one "One member no longer stands at {title} and is asked in {name}.", in German "Ein Mitglied steht nicht mehr an {title} und ist in {name} angefragt.", then the split, then "Their link to {title} then leads to the project.", in German "Ihr Link zu {title} führt dann zum Projekt.", for one member in German "Sein Link zu {title} führt dann zum Projekt." The split SHALL read "4 of them declined, 5 never answered.", in German "4 davon haben abgesagt, 5 nie geantwortet.", with "One of them declined", in German "Einer davon hat abgesagt", and "one never answered", in German "einer nie geantwortet", for a count of one. When all declined it SHALL read "They declined.", in German "Sie haben abgesagt.", for one member "Es hat abgesagt.", and when none answered "They never answered.", in German "Sie haben nie geantwortet.", for one member "Es hat nie geantwortet."

#### Scenario: Declined and never answered
- **WHEN** of 9 members who become asked 4 declined and 5 never answered
- **THEN** the paragraph reads "9 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 4 of them declined, 5 never answered. Their link to Adventssingen then leads to the project."

#### Scenario: Only members who never answered
- **WHEN** the 3 members who become asked never answered
- **THEN** the paragraph reads "3 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. They never answered. Their link to Adventssingen then leads to the project."

#### Scenario: One decline among several
- **WHEN** of 6 members who become asked one declined and 5 never answered
- **THEN** the split reads "One of them declined, 5 never answered."

### Requirement: Names in the step
Below the paragraph of the members who become asked the step SHALL name them as running text and not as a table, each with first and last name, separated by commas, sorted by last name and then first name.

#### Scenario: Names by last name
- **WHEN** Clara Zeller, Anton Berg and Hanna Adler become asked
- **THEN** the step reads "Hanna Adler, Anton Berg, Clara Zeller"

### Requirement: Saving without the step
When the check finds no member who enters a line-up, becomes asked or comes from a line-up, "Save" SHALL save with its confirmation without opening the step.

#### Scenario: Nothing changes for any member
- **WHEN** every member who stands at the gathering stands there through the line-up of Passion and every active member of the line-up of Weihnachtsoratorium stands there too, and an organizer ticks Weihnachtsoratorium and chooses "Save"
- **THEN** the gathering is saved in Weihnachtsoratorium without the step

### Requirement: Step with two projects
With two or more newly ticked projects the step SHALL show the opening sentence and the paragraphs of the consequences once per project, each block under the name of its project as `h3`, in the order of the field "Projects". The names of the members who leave the gathering SHALL stand once, after the last block, and the closing sentence SHALL count each of them once.

#### Scenario: Two projects
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion for "Adventssingen" and chooses "Save"
- **THEN** the step shows "Weihnachtsoratorium" and "Passion" as `h3`, each followed by its opening sentence and paragraphs, then the names once and then the closing sentence

### Requirement: Back to the form
"Back to the form" SHALL close the step, show the form with every value and move the focus to "Save".

#### Scenario: Back to the form
- **WHEN** an organizer changed the title, opened the step and chooses "Back to the form"
- **THEN** the form shows the changed title and the tick, and "Save" has the focus

### Requirement: Saving from the step
"Save and add to the project" SHALL save the gathering with every change of the form and the join in one transaction with the confirmation of the check. It SHALL then go where "Save" of the form goes and SHALL carry the notice "{title}, {span} saved.", as the catalog holds `gathering-saved`, which the page of the project or the overview of the gathering shows in its region for notices. Both buttons SHALL be disabled while the save runs.

#### Scenario: Save from the step
- **WHEN** an organizer chooses "Save and add to the project" in the step of "Adventssingen" from 6 to 7 December 2027
- **THEN** the overview of "Adventssingen" opens and shows the notice "Adventssingen, 6–7 December 2027 saved." with the span as the form writes it

### Requirement: Failed save from the step
A save that fails without an answer of the server or with an unexpected status SHALL show "Something went wrong. Try again.", as the catalog holds `error-unexpected`, as an `Alert` of the kind error in the region with `role="alert"`, and the step SHALL stay open with every value. A refusal with `changed` SHALL load the check again, show the new numbers and names in the open step and show "Something changed at {title} in the meantime. Check the change again.", in German "An {title} hat sich inzwischen etwas geändert. Prüfe die Änderung noch einmal.", as an `Alert` of the kind error in that region. Every other refusal SHALL close the step and show the form as a refused "Save" shows it.

#### Scenario: Failed save
- **WHEN** the server answers the save from the step with status 500
- **THEN** the region with `role="alert"` shows "Something went wrong. Try again." as an `Alert` of the kind error and the step stays open with every value

#### Scenario: Project deleted while the step was open
- **WHEN** Weihnachtsoratorium is deleted while the step is open and the organizer chooses "Save and add to the project"
- **THEN** the form returns with "The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again." at the field "Projects", which has the focus

#### Scenario: Outcome changed while the step was open
- **WHEN** Clara changes her response from No to Yes while the step is open and the organizer chooses "Save and add to the project"
- **THEN** the step stays open, now reads "19 take part in Weihnachtsoratorium, because they accepted or accepted tentatively." and "8 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 3 of them declined, 5 never answered. Their link to Adventssingen then leads to the project.", no longer names Clara, and the region shows "Something changed at Adventssingen in the meantime. Check the change again."

### Requirement: Size of the step "Check the change"
The step SHALL hold at 320 px and at 390 px with text at 200 %. A name of a member or a project of 100 characters SHALL break and never be cut. The page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the step names a member whose last name has 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Narrow screen
- **WHEN** the step for a project with a name of 100 characters without spaces is shown at 320 px
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Arrival through the old link
When a member opens the old link to a gathering that became a link to a project, the client SHALL find out through the routes of a link to a project that the secret opens a project and SHALL then show the page at `/project` with the secret only in the fragment and in the header `Authorization`, replacing the entry of the history. When that request fails with another status than 200 or 404, the page SHALL show the error page of a page whose data does not load instead of the page of an invalid link. The card of the gathering SHALL show a kept decline as the stored response, "Your response: No", in German "Deine Antwort: Nein".

#### Scenario: Arrival with a kept decline
- **WHEN** Clara declined "Adventssingen", it joined Weihnachtsoratorium and Clara opens `/invitation#<her old secret>`
- **THEN** the address becomes `/project#<her old secret>` and the card of "Adventssingen" reads "Your response: No"

#### Scenario: Arrival of a member who never answered
- **WHEN** Hanna never answered "Adventssingen", it joined Weihnachtsoratorium and Hanna opens her old link
- **THEN** the page of Hanna in Weihnachtsoratorium opens and the card of "Adventssingen" offers "Yes", "Maybe" and "No"

#### Scenario: Invalid link stays invalid
- **WHEN** someone opens `/invitation#<secret>` with a secret that matches neither an invitation nor a link to a project
- **THEN** the page of an invalid link of a gathering opens and the address stays `/invitation`

#### Scenario: Project of the old link fails to load
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` answers with status 404 and `GET /api/project` with status 500
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", and not the page of an invalid link

### Requirement: Notice on arrival through the old link
As long as the gathering of the old link lies in the project, the page opened through the old link SHALL show "{title} now belongs to {name}.", in German "{title} gehört jetzt zu {name}.", in its region for notices, as a paragraph inside a block with an edge in the text colour, without an `Alert`, inside a live region. The page opened through any other link SHALL not show it.

#### Scenario: Notice with an edge
- **WHEN** Clara opens her old link to "Adventssingen" after it joined Weihnachtsoratorium
- **THEN** the region for notices reads "Adventssingen now belongs to Weihnachtsoratorium." as a paragraph inside a block with an edge and no `Alert`

#### Scenario: Link of the mail of the project
- **WHEN** Clara had a link to Weihnachtsoratorium from a mail of the project before the join and opens that link
- **THEN** the page shows no notice about "Adventssingen"

#### Scenario: Gathering left the project
- **WHEN** "Adventssingen" joined Weihnachtsoratorium, then left it again, and Clara opens her old link
- **THEN** the page of Clara in Weihnachtsoratorium opens without the notice

## MODIFIED Requirements

### Requirement: Gatherings opened by a link to a project
A link to a project SHALL open the page of that project for its member and nothing else. For an asked member it SHALL open every gathering of the project. For a member of the line-up it SHALL open the gatherings of the project at which the member stands. A secret of a link to a project SHALL answer 404 on every route of a link to a gathering, and a secret of a link to a gathering SHALL answer 404 on every route of a link to a project, except the old link that "Old link to a gathering in a project" describes, which answers on the routes of a link to a project.

#### Scenario: Asked member sees every gathering
- **WHEN** an asked member opens the link to a project with three gatherings
- **THEN** the page and the data the server sends hold all three gatherings

#### Scenario: Member of the line-up sees own gatherings
- **WHEN** a member of the line-up stands at two of the three gatherings of a project and opens the link to it
- **THEN** the page and the data the server sends hold only those two gatherings

#### Scenario: Secret of a project on the routes of a gathering
- **WHEN** a request to `GET /api/invitation`, `PUT /api/invitation/response` or `GET /api/invitation/calendar` carries the secret of a link to a project
- **THEN** Adunata answers with status 404

#### Scenario: Secret of a gathering on the routes of a project
- **WHEN** a request to a route of a link to a project carries the secret of a link to a gathering at which its member stands
- **THEN** Adunata answers with status 404

#### Scenario: Old link on the routes of a project
- **WHEN** a request to `GET /api/project` carries the old secret of a link to a gathering whose member became asked through a join
- **THEN** Adunata answers with status 200 and the page of that member in the project

### Requirement: A new mail of the project replaces the link
Each mail of the project to a member SHALL store the hash of a new secret in place of the old one in the transaction that queues the mail, so the link of an earlier mail of the project and every old link to a gathering that became a link of the member to the project stop working.

#### Scenario: Second mail invalidates the first link
- **WHEN** Clara was invited to a project, took the link of her mail, joined the line-up, was taken out of it and is invited again
- **THEN** the link of the first mail opens the page of an invalid link and the link of the second mail opens the project

#### Scenario: Mail invalidates the old link to a gathering
- **WHEN** Clara became asked for Weihnachtsoratorium through the join of "Adventssingen", joined the line-up by answering Yes, was taken out of it and is then invited to Weihnachtsoratorium by mail
- **THEN** her old link to "Adventssingen" opens the page of an invalid link

### Requirement: Head of the page of a project
The first section SHALL show the name of the project as `h1`, below it muted "{span}, {count} gatherings", in German "{span}, {count} Treffen", for the gatherings the page shows, a live region for notices, the paragraph of the member, the description and the status line. Without a gathering the muted line SHALL be missing. The live region for notices SHALL hold the notice of "Arrival through the old link" when the page was opened through such a link.

#### Scenario: Four gatherings
- **WHEN** a member opens the link to a project whose four gatherings span 12 March to 20 December 2027
- **THEN** below the `h1` the page reads the span from 12 March to 20 December 2027, written as the page of a project for organizers writes it, followed by ", 4 gatherings"

#### Scenario: Notice in the live region
- **WHEN** Clara opens her old link to "Adventssingen" after it joined Weihnachtsoratorium
- **THEN** "Adventssingen now belongs to Weihnachtsoratorium." stands inside the live region below the muted line
