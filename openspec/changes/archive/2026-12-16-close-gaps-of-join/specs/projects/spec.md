## MODIFIED Requirements

### Requirement: Preview of joining below the field "Projects"
For a new gathering, and for a gathering without invited members that is not cancelled, a preview SHALL stand below the field "Projects" while at least one active member of a ticked line-up stands at the gathering after saving. It SHALL count each active member of the ticked line-ups once and SHALL be left out while the last day lies before today or a line-up loads or failed to load.

#### Scenario: One ticked project
- **WHEN** an organizer ticks Weihnachtsoratorium, whose line-up holds 25 active members, in the form of a new gathering
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.", in German "25 Mitwirkende von Weihnachtsoratorium stehen nach dem Speichern an diesem Treffen."

#### Scenario: One member
- **WHEN** the line-up of the only ticked project holds one active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium stands at this gathering after saving.", in German "Einer der Mitwirkenden von Weihnachtsoratorium steht nach dem Speichern an diesem Treffen."

#### Scenario: Two ticked projects
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold 50 active members together, 6 of them in both
- **THEN** the preview reads "50 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, 6 of them are in both.", in German "50 Mitwirkende von Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, 6 davon wirken in beiden mit."

#### Scenario: One shared member
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold 26 active members together, one of them in both
- **THEN** the preview reads "26 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, one of them is in both.", in German "26 Mitwirkende von Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, einer davon wirkt in beiden mit."

#### Scenario: One member in two line-ups
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold only the same active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium and Passion stands at this gathering after saving and is in both.", in German "Einer der Mitwirkenden von Weihnachtsoratorium und Passion steht nach dem Speichern an diesem Treffen und wirkt in beiden mit."

#### Scenario: One shared member of three projects
- **WHEN** 30 active members stand in the line-ups of Weihnachtsoratorium, Passion and Sommer together, one of them in more than one, and an organizer ticks the three projects
- **THEN** the preview reads "30 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, one of them is in more than one.", in German "30 Mitwirkende von Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, einer davon wirkt in mehreren mit."

#### Scenario: One member in three line-ups
- **WHEN** an organizer ticks Weihnachtsoratorium, Passion and Sommer, whose line-ups hold only the same active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium, Passion, and Sommer stands at this gathering after saving and is in more than one.", in German "Einer der Mitwirkenden von Weihnachtsoratorium, Passion und Sommer steht nach dem Speichern an diesem Treffen und wirkt in mehreren mit."

#### Scenario: Two ticked projects without a shared member
- **WHEN** an organizer ticks two projects whose line-ups hold 40 active members and none in both
- **THEN** the preview reads "40 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving."

#### Scenario: Three ticked projects
- **WHEN** an organizer ticks three projects whose line-ups hold 70 active members, 8 of them in more than one
- **THEN** the preview reads "70 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, 8 of them are in more than one.", in German "70 Mitwirkende von Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, 8 davon wirken in mehreren mit."

#### Scenario: Ticked project without a line-up
- **WHEN** an organizer ticks only a project whose line-up holds no active member
- **THEN** the form shows no preview

#### Scenario: One project with and one without a line-up
- **WHEN** an organizer ticks Weihnachtsoratorium with 25 active members and Sommer without a line-up
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving."

#### Scenario: Inactive member in a ticked line-up
- **WHEN** the line-up of the ticked project Weihnachtsoratorium holds 25 active members and one inactive member
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving. One inactive member does not join.", whose second sentence reads in German "Ein inaktives Mitglied kommt nicht dazu."

#### Scenario: Two inactive members in ticked line-ups
- **WHEN** the line-ups of the ticked projects Weihnachtsoratorium and Passion hold 40 active members, none in both, and two inactive members
- **THEN** the preview ends with "2 inactive members do not join.", in German "2 inaktive Mitglieder kommen nicht dazu."

#### Scenario: Past last day
- **WHEN** an organizer ticks Weihnachtsoratorium with 25 active members in the form of a new gathering whose last day was yesterday
- **THEN** the form shows no preview

#### Scenario: Preview matches the notice after saving
- **WHEN** an organizer chooses "Create gathering" on the page of a project whose line-up holds 3 active members, reads the preview and saves the gathering
- **THEN** the preview read "3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving." and the notice on the page of the project says "3 members of the line-up stand at it, not notified yet."

### Requirement: Look and announcement of the preview
The preview SHALL be a surface with an edge in the text colour and no alert colour, and it SHALL be no live region. A visually hidden region with `role="status"` SHALL hold only the first sentence of the preview after each change of a tick and SHALL stay empty until the first change. The preview SHALL ask nothing, and saving SHALL stay as it is and send no mail.

#### Scenario: Only the first sentence is spoken
- **WHEN** an organizer ticks a project whose line-up holds 25 active members and one inactive member
- **THEN** the region with `role="status"` holds "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving." without the sentence about the inactive member, and the preview itself has no `role` and no `aria-live`

#### Scenario: Form opened with a ticked project
- **WHEN** an organizer chooses "Create gathering" on the page of a project with a line-up
- **THEN** the preview shows and the region with `role="status"` is empty

#### Scenario: Preview vanishes
- **WHEN** an organizer removes the only tick that caused a preview
- **THEN** the preview and the region with `role="status"` are empty

#### Scenario: Saving sends no mail
- **WHEN** an organizer saves a new gathering while the preview names 25 members
- **THEN** the gathering has 25 invitations, not notified yet, and the outbox of mails holds no new mail

### Requirement: Responses of invited members at a join
The join SHALL handle each invited member whom no line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save, by the response at this gathering. A member who accepted or accepted tentatively SHALL enter the line-up of the project, stay at the gathering with the response and the link to it, and stand at the other gatherings of the project as "Line-up stands at the gatherings" and "Invitations for a member who joins the line-up" describe.

#### Scenario: Join with responses
- **WHEN** the gathering "Adventssingen" lies in no project, 15 of its 27 invited members accepted, 3 accepted tentatively, 4 declined and 5 never answered, the line-up of Weihnachtsoratorium holds 7 active members of whom none stands at "Adventssingen", and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** "Adventssingen" lies in Weihnachtsoratorium, its line-up holds the 18 members who accepted or accepted tentatively and the 7 members it held before, the 18 stand at "Adventssingen" with their responses, the 9 others are asked for Weihnachtsoratorium and have no invitation at "Adventssingen", the 7 stand there without a response and not notified yet, and the outbox of mails holds no new mail

#### Scenario: Accepted member at the other gatherings
- **WHEN** Ben accepted "Adventssingen", Weihnachtsoratorium has the upcoming gathering "Probe", the cancelled gathering "Stimmprobe" and the past gathering "Auftakt", no mail of a project named "Probe" to Ben, and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Ben stands at "Probe" without a response and not notified yet, and has no invitation at "Stimmprobe" or "Auftakt"

#### Scenario: Accepted member after a mail of a project
- **WHEN** a mail of Weihnachtsoratorium named "Probe" to Ben, who was asked and then left the asked state, Ben accepted "Adventssingen", and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Ben's invitation at "Probe" is notified and has an active link

#### Scenario: Inactive member who accepted
- **WHEN** Ida is inactive, accepted "Adventssingen", no line-up holds her and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** Ida is in the line-up of Weihnachtsoratorium, still stands at "Adventssingen" with her acceptance and the check before the save counted her among the members who enter the line-up

### Requirement: Members who become asked through a join
An invited member whom no line-up holds, as the line-ups stand before the join, of a project the gathering lies in after the save, and who declined or never answered SHALL become asked in the joining project and SHALL no longer stand at the gathering. Adunata SHALL keep no invitation and no response of the member there.

#### Scenario: Kept decline
- **WHEN** Clara declined "Adventssingen" with the comment "Bin im Urlaub" and "Adventssingen" joins Weihnachtsoratorium
- **THEN** Clara is asked for Weihnachtsoratorium, has no invitation at "Adventssingen", her stored decline at "Adventssingen" holds the comment "Bin im Urlaub", and the overview of "Adventssingen" does not list her

#### Scenario: Inactive member who never answered
- **WHEN** Jakob is inactive, never answered "Adventssingen", no line-up holds him and an organizer saves the join of "Adventssingen" to Weihnachtsoratorium from the step "Check the change"
- **THEN** Jakob is asked for Weihnachtsoratorium, has no invitation at "Adventssingen" and the check before the save counted him among the members who never answered and not among the members of the line-up who come

### Requirement: Checking a join
The route `POST /api/gatherings/{id}/join-check` SHALL need an organizer session, SHALL take the ids of the projects as the form ticks them and the first and last day as the form holds them and SHALL answer the outcome that "Outcome of a check" describes without storing anything. It SHALL answer with status 401 without a session, 404 for an unknown gathering and 422 with the codes of "Joining and leaving projects" and "Refusal of a deleted project" of `gatherings` for a cancelled or ended gathering or a deleted project.

#### Scenario: Check without a session
- **WHEN** a request without a session cookie checks a join
- **THEN** Adunata answers with status 401

#### Scenario: Check for a deleted project
- **WHEN** an organizer checks a join to a project that was deleted meanwhile
- **THEN** Adunata answers with status 422 and the code `deleted` at `projectIds` with the id of that project as `conflict`

#### Scenario: Check with a changed first day
- **WHEN** an organizer moves the first day of "Adventssingen" in the form and checks its join
- **THEN** the outcome follows the first day of the form, and the stored first day of "Adventssingen" is unchanged

#### Scenario: Check with a last day before today
- **WHEN** "Adventssingen" has begun, an organizer moves its last day in the form to yesterday, ticks Weihnachtsoratorium with 3 active members, checks its join and saves with the confirmation of the check
- **THEN** the outcome counts 0 members of the line-up who come, and the save lets "Adventssingen" lie in Weihnachtsoratorium without placing any of the 3

### Requirement: Outcome of a check
The outcome SHALL hold the number of invited members, then for each ticked project the gathering does not lie in yet its name, the number of members who enter its line-up, the number of members who become asked split into those who declined and those who never answered, the number of members of its line-up who come to the gathering, which is 0 while the last day of the check lies before today, and whether the old links of the members who become asked lead to it, as "Old link with two projects" describes with the first day of the check. When at least one project joins, exactly one joining project SHALL be the project of the old link.

#### Scenario: Outcome before the save
- **WHEN** an organizer checks the join of "Adventssingen" with its 27 invited members to Weihnachtsoratorium as in "Join with responses"
- **THEN** the answer names 27 invited members, for Weihnachtsoratorium 18 who enter the line-up, 9 who become asked of whom 4 declined and 5 never answered and 7 who come from the line-up, the 9 names sorted by last name and a confirmation, and the gathering, its invitations and the line-up are unchanged

#### Scenario: Members who stay are not counted
- **WHEN** "Adventssingen" lies in Passion, 10 of its 27 invited members stand there only through the line-up of Passion, and an organizer checks the join to Weihnachtsoratorium
- **THEN** none of the 10 is counted among those who enter the line-up or become asked and none of them is named

#### Scenario: Project of the old link
- **WHEN** Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen" on 6 December, and an organizer checks the join of "Adventssingen" to both
- **THEN** the outcome names Weihnachtsoratorium as the project of the old link and Passion not

#### Scenario: Project of the old link after a changed first day
- **WHEN** neither Weihnachtsoratorium nor Passion has a gathering before 1 November, Weihnachtsoratorium has one on 1 November, and an organizer moves "Adventssingen" from 6 December to 20 October in the form and checks its join to both
- **THEN** the outcome names Passion as the project of the old link, the first by name of two projects that begin on 20 October

### Requirement: Confirming the join
A save that joins a project for a gathering at which members stand SHALL carry the confirmation of a check. The server SHALL compute the outcome again under the locks of the save and SHALL store the join only when the confirmation stands for that outcome and the members the save places at the gathering from the line-ups are exactly the members of the line-ups who come in that outcome. The old links SHALL lead to the project of the old link of that outcome. Otherwise it SHALL answer with status 422 and the code `changed` at `projectIds` and store nothing. The save of the form and the join SHALL happen in one transaction.

#### Scenario: Response changed after the check
- **WHEN** an organizer checked the join of "Adventssingen" and Clara then changes her response from No to Yes before the organizer saves
- **THEN** the save answers with status 422 and the code `changed` at `projectIds` and "Adventssingen" does not lie in the project

#### Scenario: Member invited after the form opened
- **WHEN** an organizer opens the form of a gathering without invited members, another organizer invites a member, and the first organizer ticks a project and saves without a confirmation
- **THEN** the save answers with status 422 and the code `changed` at `projectIds` and stores nothing

#### Scenario: Unchanged outcome
- **WHEN** an organizer checked the join of "Adventssingen", changed its title in the form and saves with the confirmation while nothing else changed
- **THEN** "Adventssingen" has the new title and lies in the project in the same transaction

#### Scenario: Project of the old link without an asked member
- **WHEN** every invited member accepted "Adventssingen", an organizer checked its join to Weihnachtsoratorium and Passion, and another organizer then moves a gathering of Weihnachtsoratorium so that the project of the old link changes before the save
- **THEN** the save with the confirmation of the check lets "Adventssingen" lie in both projects, because no old link moves

#### Scenario: Member deactivated after the check
- **WHEN** an organizer checked the join of "Adventssingen" to Weihnachtsoratorium, whose line-up brings 7 active members, and another organizer then deactivates one of the 7 before the save
- **THEN** the save answers with status 422 and the code `changed` at `projectIds`, "Adventssingen" does not lie in Weihnachtsoratorium and nobody of the line-up stands at "Adventssingen"

#### Scenario: Member deactivated during the save
- **WHEN** an organizer saves the join of "Adventssingen" to Weihnachtsoratorium with the confirmation of a check, and a member of its line-up who comes is deactivated and committed after the save read the outcome but before it placed the line-up
- **THEN** the save answers with status 422 and the code `changed` at `projectIds`, "Adventssingen" does not lie in Weihnachtsoratorium and nobody of the line-up stands at "Adventssingen"

#### Scenario: Confirmation on a gathering without invited members
- **WHEN** nobody stands at "Adventssingen", the line-up of Weihnachtsoratorium holds 7 active members, and an organizer checks the join and saves the form with the confirmation of the check
- **THEN** "Adventssingen" lies in Weihnachtsoratorium and the 7 stand there without a response

#### Scenario: Old link after a changed first day
- **WHEN** an organizer moves "Adventssingen" from 6 December to 20 October and saves its join to Weihnachtsoratorium and Passion with the confirmation of a check of the form as in "Project of the old link after a changed first day", and Clara declined "Adventssingen" through her link
- **THEN** Clara's old link opens Passion

### Requirement: Text of the members who enter the line-up
The members who enter the line-up SHALL read "18 take part in {name}, because they accepted or accepted tentatively.", in German "18 wirken in {name} mit, denn sie haben zugesagt oder vorläufig zugesagt.", for one "One member takes part in {name}, because they accepted or accepted tentatively.", in German "Ein Mitglied wirkt in {name} mit, denn es hat zugesagt oder vorläufig zugesagt."

#### Scenario: Plural texts
- **WHEN** the step shows the join of "Adventssingen" as in "Join with responses"
- **THEN** it reads "18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.", the paragraph of the asked members and "7 members of the line-up of Weihnachtsoratorium come to Adventssingen.", with "18", "9" and "7 members of the line-up of Weihnachtsoratorium" in the weight 600

### Requirement: Text of the members of the line-up who come
The members of the line-up who come SHALL read, without a word about a notification, "7 members of the line-up of {name} come to {title}.", in German "7 Mitwirkende von {name} kommen an {title}.", for one "One member of the line-up of {name} comes to {title}.", in German "Einer der Mitwirkenden von {name} kommt an {title}."

#### Scenario: One of each
- **WHEN** one invited member accepted, one declined and the line-up brings one member
- **THEN** the step reads "One member takes part in Weihnachtsoratorium, because they accepted or accepted tentatively.", "One member no longer stands at Adventssingen and is asked in Weihnachtsoratorium. They declined. Their link to Adventssingen then leads to the project." and "One member of the line-up of Weihnachtsoratorium comes to Adventssingen."

#### Scenario: Member notified by an earlier mail of the project
- **WHEN** "Konzert" lies in Weihnachtsoratorium and Emil stands there through its line-up, a mail of Weihnachtsoratorium named "Konzert" to Mia while she was asked for it, Mia is in the line-up of Passion only, and an organizer ticks Passion in the form of "Konzert" and chooses "Save"
- **THEN** the step reads "One member of the line-up of Passion comes to Konzert.", in German "Einer der Mitwirkenden von Passion kommt an Konzert.", and after "Save and add to the project" Mia's invitation at "Konzert" is notified and has an active link

### Requirement: Link sentence in the paragraph of the members who become asked
After the split the paragraph SHALL end with "Their link to {title} then leads to the project.", in German "Ihr Link zu {title} führt dann zum Projekt.", for one member in German "Sein Link zu {title} führt dann zum Projekt.". With two or more joining projects only the paragraph under the project of the old link of the outcome SHALL end with it.

#### Scenario: Link sentence for one member in German
- **WHEN** one member becomes asked and a German-speaking organizer opens the step for the gathering "Adventssingen"
- **THEN** the paragraph ends with "Sein Link zu Adventssingen führt dann zum Projekt."

#### Scenario: Link sentence with two projects
- **WHEN** Clara declined "Adventssingen", Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen" on 6 December, and an organizer ticks both and chooses "Save"
- **THEN** the paragraph of the asked members under "Weihnachtsoratorium" ends with "Their link to Adventssingen then leads to the project." and the paragraph under "Passion" ends with "They declined." without that sentence

### Requirement: Failed arrival through the old link
When the request through the routes of a link to a project fails with another status than 200 or 404, the page SHALL show the error page of a page whose data does not load instead of the page of an invalid link.

#### Scenario: Project of the old link fails to load
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` answers with status 404 and `GET /api/project` with status 500
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", and not the page of an invalid link

#### Scenario: Failed refetch over an unknown link
- **WHEN** someone opens `/invitation#<secret>`, `GET /api/invitation` and `GET /api/project` answer with status 404 and a later refetch of `GET /api/project` fails
- **THEN** the page still shows "This link is not valid", in German "Dieser Link ist nicht gültig", and not the error page
