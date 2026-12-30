# Spec Delta

## MODIFIED Requirements

### Requirement: Other projects of a gathering on the page of a project
A gathering that lies in other projects too SHALL name them in its row below the places, muted in small text, as "also in Passion", in German "auch im Projekt Passion", with several names, in German after "auch in den Projekten", joined as places are joined.

#### Scenario: Gathering in two projects
- **WHEN** a gathering of the project Weihnachtsoratorium lies in the project Passion too
- **THEN** its row on the page of Weihnachtsoratorium reads "also in Passion" below the places

### Requirement: Page "Set line-up"
The page SHALL live at `/projects/<id>/line-up` in the whole frame. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende im Projekt {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Set line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page "Set line-up" on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Gathering in another project on a card
A gathering that also lies in another project SHALL show "also in {names}", in German "auch im Projekt {names}" for one project and "auch in den Projekten {names}" for several, in muted text below the day strip.

#### Scenario: Gathering in two projects
- **WHEN** a gathering of Weihnachtsoratorium also lies in Passion
- **THEN** its card on the page of Weihnachtsoratorium reads "also in Passion"

### Requirement: Open card without a response
An open card without a response SHALL show the choice "Yes", "Maybe", "No" as a `radiogroup` named "Are you coming to {title}?", in German "Kommst du zum Treffen {title}?". A choice SHALL reveal the rest of the response form: for Yes and Maybe the period with "The whole time" chosen, beds, car with its three choices and comment, for No only the comment. `response-visibility` and "Save response" SHALL follow.

#### Scenario: Choose Yes
- **WHEN** a member chooses "Yes" on the card of "Probe"
- **THEN** the card reveals the period with "The whole time" chosen, beds, car, comment, "Other invited members see your name and whether you come." and "Save response"

#### Scenario: Choose No
- **WHEN** a member chooses "No" on a card
- **THEN** the card reveals only the comment, the sentence of visibility and "Save response"

### Requirement: Preview of joining below the field "Projects"
For a new gathering, and for a gathering without invited members that is not cancelled, a preview SHALL stand below the field "Projects" while at least one active member of a ticked line-up stands at the gathering after saving. It SHALL count each active member of the ticked line-ups once and SHALL be left out while the last day lies before today or a line-up loads or failed to load.

#### Scenario: One ticked project
- **WHEN** an organizer ticks Weihnachtsoratorium, whose line-up holds 25 active members, in the form of a new gathering
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving.", in German "25 Mitwirkende im Projekt Weihnachtsoratorium stehen nach dem Speichern an diesem Treffen."

#### Scenario: One member
- **WHEN** the line-up of the only ticked project holds one active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium stands at this gathering after saving.", in German "Einer der Mitwirkenden im Projekt Weihnachtsoratorium steht nach dem Speichern an diesem Treffen."

#### Scenario: Two ticked projects
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold 50 active members together, 6 of them in both
- **THEN** the preview reads "50 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, 6 of them are in both.", in German "50 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, 6 davon wirken in beiden mit."

#### Scenario: One shared member
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold 26 active members together, one of them in both
- **THEN** the preview reads "26 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, one of them is in both.", in German "26 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen, einer davon wirkt in beiden mit."

#### Scenario: One member in two line-ups
- **WHEN** an organizer ticks Weihnachtsoratorium and Passion, whose line-ups hold only the same active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium and Passion stands at this gathering after saving and is in both.", in German "Einer der Mitwirkenden in den Projekten Weihnachtsoratorium und Passion steht nach dem Speichern an diesem Treffen und wirkt in beiden mit."

#### Scenario: One shared member of three projects
- **WHEN** 30 active members stand in the line-ups of Weihnachtsoratorium, Passion and Sommer together, one of them in more than one, and an organizer ticks the three projects
- **THEN** the preview reads "30 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, one of them is in more than one.", in German "30 Mitwirkende in den Projekten Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, einer davon wirkt in mehreren mit."

#### Scenario: One member in three line-ups
- **WHEN** an organizer ticks Weihnachtsoratorium, Passion and Sommer, whose line-ups hold only the same active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium, Passion, and Sommer stands at this gathering after saving and is in more than one.", in German "Einer der Mitwirkenden in den Projekten Weihnachtsoratorium, Passion und Sommer steht nach dem Speichern an diesem Treffen und wirkt in mehreren mit."

#### Scenario: Two ticked projects without a shared member
- **WHEN** an organizer ticks two projects whose line-ups hold 40 active members and none in both
- **THEN** the preview reads "40 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving.", in German "40 Mitwirkende in den Projekten Weihnachtsoratorium und Passion stehen nach dem Speichern an diesem Treffen."

#### Scenario: Three ticked projects
- **WHEN** an organizer ticks three projects whose line-ups hold 70 active members, 8 of them in more than one
- **THEN** the preview reads "70 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, 8 of them are in more than one.", in German "70 Mitwirkende in den Projekten Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, 8 davon wirken in mehreren mit."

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

### Requirement: Gathering in a second project on the page of one member
For each gathering of the project that is neither cancelled nor ended and also lies in another project whose line-up holds the member, the sentence of consequence SHALL go on with "{name} stays at {title}, because {name} is also in the line-up of {other}.", in German "{name} bleibt am Treffen {title}, denn {name} wirkt auch im Projekt {other} mit.", with several projects, in German after "auch in den Projekten", joined as places are joined. The acceptance there SHALL not count as lapsing.

#### Scenario: Gathering in two projects
- **WHEN** the gathering "Generalprobe" of Weihnachtsoratorium also lies in Passion, whose line-up holds Clara, and Clara accepted it
- **THEN** the sentence goes on with "Clara Grün stays at Generalprobe, because Clara Grün is also in the line-up of Passion." and the acceptance at "Generalprobe" is not counted as lapsing

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in the whole frame. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} im Projekt {project}". The sections "Gatherings", "Link to the project" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings", "Link to the project" and "Line-up" follow

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page of Clara Grün in Weihnachtsoratorium on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

### Requirement: Heading line of the selection of members for a project
Below the heading "Invite members", in German "Mitglieder einladen", the step "Choice" SHALL say in muted text "to {name} with {count} upcoming gatherings", in German "zum Projekt {name} mit {count} kommenden Treffen", and for one gathering "to {name} with one upcoming gathering", in German "zum Projekt {name} mit einem kommenden Treffen", where `{count}` counts the gatherings of the project that have neither ended nor been cancelled.

#### Scenario: One upcoming gathering
- **WHEN** an organizer opens the selection of Weihnachtsoratorium with one upcoming gathering
- **THEN** the page shows "Invite members" and below it, muted, "to Weihnachtsoratorium with one upcoming gathering"

### Requirement: Step "Check" of the selection for a project
The step "Check the invitation", in German "Einladung prüfen", SHALL read "{count} members receive an invitation to {name}. The mail names these {gatherings} gatherings.", in German "{count} Mitglieder bekommen eine Einladung zum Projekt {name}. Die Mail nennt diese {gatherings} Treffen.", and for one member "One member receives an invitation to {name}. The mail names these {gatherings} gatherings.", in German "Ein Mitglied bekommt eine Einladung zum Projekt {name}. Die Mail nennt diese {gatherings} Treffen."

#### Scenario: Two members and three gatherings
- **WHEN** an organizer ticks two members on the selection of Weihnachtsoratorium with 3 upcoming gatherings and presses "Continue"
- **THEN** the step reads "2 members receive an invitation to Weihnachtsoratorium. The mail names these 3 gatherings.", lists the 3 gatherings with title and days by first day and offers "Send 2 invitations"

### Requirement: Greeting and request of the mail of a project
The HTML part SHALL show the greeting `invitation-mail-greeting` 20 px below the line of the span. The request SHALL read "we are asking whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich, ob du im Projekt {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", 12 px below the greeting.

#### Scenario: Request of the project
- **WHEN** Adunata sends the mail of the project Weihnachtsoratorium 2027 to an English-speaking member
- **THEN** the HTML part shows "Hello {firstName}," 20 px below the line of the span and "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come." 12 px below it

### Requirement: Plain text part of the mail of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button and a line `---` in place of the rule. Each gathering SHALL be a block of lines with place line, title, full date and the line of its deadline where it has one, with an empty line between blocks. The name of the ensemble SHALL start the plain text part as "Name of the ensemble in the plain text part" of `mail-delivery` requires for every mail.

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "we are asking whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", "", "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text
- **WHEN** Adunata sends the same mail to a German-speaking member
- **THEN** the plain text part holds the German forms of the request, "we are asking whether you take part in Weihnachtsoratorium 2027.", in German "wir fragen dich, ob du im Projekt Weihnachtsoratorium 2027 mitwirkst.", of the first line of a deadline, "Answers until the end of February 25, 2027", in German "Antworten bis einschließlich 25. Februar 2027", and of the calendar sentence, "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", in German "Die angehängte Datei trägt die Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet."

### Requirement: Request of the mail "Invite again"
The request of the mail "Invite again" SHALL read "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du im Projekt {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst." The sentence before the button SHALL be `project-mail-join` followed by the sentence that the reminder of a gathering chooses. The mail SHALL say "Maybe" and never "tentative".

#### Scenario: Plain text part without the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" to a German-speaking member on an instance without the name of the ensemble and without a contact mail address
- **THEN** the plain text part holds the German form of the request "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du im Projekt {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", and the German forms of `project-mail-join` and `reminder-mail-reply-link`, the full link in place of the button, `---` in place of the rule and not the preheader

### Requirement: Opening and closing sentence of the step
The opening sentence SHALL read "{title} joins {name}. For its 27 invited members this then holds:", in German "{title} kommt ins Projekt {name}. Für seine 27 Eingeladenen gilt dann:", and for one invited member "{title} joins {name}. For its one invited member this then holds:", in German "{title} kommt ins Projekt {name}. Für das eine eingeladene Mitglied gilt dann:".

#### Scenario: One invited member
- **WHEN** the gathering "Adventssingen" has one invited member who declined and an organizer opens the step for Weihnachtsoratorium
- **THEN** the step reads "Adventssingen joins Weihnachtsoratorium. For its one invited member this then holds:" and ends with "This cannot be taken back. If you take the gathering out later, the one member does not come back."

### Requirement: Text of the members who enter the line-up
The members who enter the line-up SHALL read "18 take part in {name}, because they accepted or accepted tentatively.", in German "18 wirken im Projekt {name} mit, denn sie haben zugesagt oder vorläufig zugesagt.", for one "One member takes part in {name}, because they accepted or accepted tentatively.", in German "Ein Mitglied wirkt im Projekt {name} mit, denn es hat zugesagt oder vorläufig zugesagt."

#### Scenario: Plural texts
- **WHEN** the step shows the join of "Adventssingen" as in "Join with responses"
- **THEN** it reads "18 take part in Weihnachtsoratorium, because they accepted or accepted tentatively.", the paragraph of the asked members and "7 members of the line-up of Weihnachtsoratorium come to Adventssingen.", with "18", "9" and "7 members of the line-up of Weihnachtsoratorium" in the weight 600

### Requirement: Text of the members of the line-up who come
The members of the line-up who come SHALL read, without a word about a notification, "7 members of the line-up of {name} come to {title}.", in German "7 Mitwirkende im Projekt {name} kommen zum Treffen {title} dazu.", for one "One member of the line-up of {name} comes to {title}.", in German "Einer der Mitwirkenden im Projekt {name} kommt zum Treffen {title} dazu."

#### Scenario: One of each
- **WHEN** one invited member accepted, one declined and the line-up brings one member
- **THEN** the step reads "One member takes part in Weihnachtsoratorium, because they accepted or accepted tentatively.", "One member no longer stands at Adventssingen and is asked in Weihnachtsoratorium. They declined. Their link to Adventssingen then leads to the project." and "One member of the line-up of Weihnachtsoratorium comes to Adventssingen."

#### Scenario: Member notified by an earlier mail of the project
- **WHEN** "Konzert" lies in Weihnachtsoratorium and Emil stands there through its line-up, a mail of Weihnachtsoratorium named "Konzert" to Mia while she was asked for it, Mia is in the line-up of Passion only, and an organizer ticks Passion in the form of "Konzert" and chooses "Save"
- **THEN** the step reads "One member of the line-up of Passion comes to Konzert.", in German "Einer der Mitwirkenden im Projekt Passion kommt zum Treffen Konzert dazu.", and after "Save and add to the project" Mia's invitation at "Konzert" is notified and has an active link

### Requirement: Paragraph of the members who become asked
The paragraph SHALL start with "9 no longer stand at {title} and are asked in {name}.", in German "9 stehen nicht mehr am Treffen {title} und sind im Projekt {name} angefragt.", for one "One member no longer stands at {title} and is asked in {name}.", in German "Ein Mitglied steht nicht mehr am Treffen {title} und ist im Projekt {name} angefragt.". The split SHALL follow.

#### Scenario: Declined and never answered
- **WHEN** of 9 members who become asked 4 declined and 5 never answered
- **THEN** the paragraph reads "9 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 4 of them declined, 5 never answered. Their link to Adventssingen then leads to the project."

### Requirement: Link sentence in the paragraph of the members who become asked
After the split the paragraph SHALL end with "Their link to {title} then leads to the project.", in German "Ihr Link zum Treffen {title} führt dann zum Projekt.", for one member in German "Sein Link zum Treffen {title} führt dann zum Projekt.". With two or more joining projects only the paragraph under the project of the old link of the outcome SHALL end with it.

#### Scenario: Link sentence for one member in German
- **WHEN** one member becomes asked and a German-speaking organizer opens the step for the gathering "Adventssingen"
- **THEN** the paragraph ends with "Sein Link zum Treffen Adventssingen führt dann zum Projekt."

#### Scenario: Link sentence with two projects
- **WHEN** Clara declined "Adventssingen", Weihnachtsoratorium has a gathering on 1 November, Passion has none before "Adventssingen" on 6 December, and an organizer ticks both and chooses "Save"
- **THEN** the paragraph of the asked members under "Weihnachtsoratorium" ends with "Their link to Adventssingen then leads to the project." and the paragraph under "Passion" ends with "They declined." without that sentence

### Requirement: Refused save from the step
A refusal with `changed` SHALL load the check again, show the new numbers and names in the open step and show "Something changed at {title} in the meantime. Check the change again.", in German "Am Treffen {title} hat sich inzwischen etwas geändert. Prüfe die Änderung noch einmal.", as an `Alert` of the kind error in that region. Every other refusal SHALL close the step and show the form as a refused "Save" shows it.

#### Scenario: Project deleted while the step was open
- **WHEN** Weihnachtsoratorium is deleted while the step is open and the organizer chooses "Save and add to the project"
- **THEN** the form returns with "The project Weihnachtsoratorium no longer exists. Its tick is removed. Save again." at the field "Projects", which has the focus

#### Scenario: Outcome changed while the step was open
- **WHEN** Clara changes her response from No to Yes while the step is open and the organizer chooses "Save and add to the project"
- **THEN** the step stays open, now reads "19 take part in Weihnachtsoratorium, because they accepted or accepted tentatively." and "8 no longer stand at Adventssingen and are asked in Weihnachtsoratorium. 3 of them declined, 5 never answered. Their link to Adventssingen then leads to the project.", no longer names Clara, and the region shows "Something changed at Adventssingen in the meantime. Check the change again."

### Requirement: Notice on arrival through the old link
As long as the gathering of the old link lies in the project, the page opened through the old link SHALL show "{title} now belongs to {name}.", in German "{title} gehört jetzt zum Projekt {name}.", in its region for notices, as a paragraph inside a block with an edge in the text colour, without an `Alert`, inside a live region. The page opened through any other link SHALL not show it.

#### Scenario: Notice with an edge
- **WHEN** Clara opens her old link to "Adventssingen" after it joined Weihnachtsoratorium
- **THEN** the region for notices reads "Adventssingen now belongs to Weihnachtsoratorium." as a paragraph inside a block with an edge and no `Alert`

#### Scenario: Link of the mail of the project
- **WHEN** Clara had a link to Weihnachtsoratorium from a mail of the project before the join and opens that link
- **THEN** the page shows no notice about "Adventssingen"

#### Scenario: Gathering left the project
- **WHEN** "Adventssingen" joined Weihnachtsoratorium, then left it again, and Clara opens her old link
- **THEN** the page of Clara in Weihnachtsoratorium opens without the notice

### Requirement: Mail of the reminder of a project
The reminder SHALL go to its member in the language of the member. Its subject SHALL read "Your gatherings in {name}: {count} open", in German "Erinnerung: {name}, {count} Treffen offen", and with one named gathering "Your gatherings in {name}: one open", in German "Erinnerung: {name}, ein Treffen offen".

#### Scenario: Subjects
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 with one, two and three named gatherings to an English-speaking and to a German-speaking member
- **THEN** the subjects read "Your gatherings in Weihnachtsoratorium 2027: one open", "Your gatherings in Weihnachtsoratorium 2027: 2 open" and "Your gatherings in Weihnachtsoratorium 2027: 3 open", in German "Erinnerung: Weihnachtsoratorium 2027, ein Treffen offen", "Erinnerung: Weihnachtsoratorium 2027, 2 Treffen offen" and "Erinnerung: Weihnachtsoratorium 2027, 3 Treffen offen"

### Requirement: Preheader of the reminder of a project
The preheader SHALL read "Tell us whether you come to {titles}.", in German "Sag uns zum Treffen {titles}, ob du kommst." and with two named gatherings "Sag uns zu den Treffen {titles}, ob du kommst.". `{titles}` SHALL name the title of one named gathering, the titles of two joined by "and", in German "und", and from three on the first title followed by "and {count} more gatherings", in German "und zu {count} weiteren Treffen", where `{count}` counts the other named gatherings.

#### Scenario: Titles for one, two and three gatherings
- **WHEN** Adunata sends the reminder naming "Probenwochenende Frühjahr", then "Probenwochenende Frühjahr" and "Generalprobe", then those two and "Konzert", in this order
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr.", "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe." and "Tell us whether you come to Probenwochenende Frühjahr and 2 more gatherings.", in German "Sag uns zum Treffen Probenwochenende Frühjahr, ob du kommst.", "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst." and "Sag uns zum Treffen Probenwochenende Frühjahr und zu 2 weiteren Treffen, ob du kommst.", and the plain text part holds none of them

### Requirement: Head and request of the reminder of a project
Below the name of the project the reminder SHALL show in muted text the line "{count} open gatherings", in German "{count} offene Treffen", or with one gathering "one open gathering", in German "ein offenes Treffen", without a span. The request after the greeting `invitation-mail-greeting` SHALL read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst im Projekt {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Line below the name with one gathering
- **WHEN** Adunata sends the reminder naming one gathering to a German-speaking member
- **THEN** the line below the name of the project reads "one open gathering", in German "ein offenes Treffen"

### Requirement: Preheader and request of the mail "Notify line-up"
The preheader SHALL be the one of "Preheader of the reminder of a project". The request SHALL read "you are in the line-up of {name}. Tell us for the gatherings below whether you come.", in German "du wirkst im Projekt {name} mit. Sag uns zu den Treffen unten, ob du kommst.".

#### Scenario: Preheader with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" naming "Probenwochenende Frühjahr" and "Generalprobe"
- **THEN** the hidden preheader reads "Tell us whether you come to Probenwochenende Frühjahr and Generalprobe.", in German "Sag uns zu den Treffen Probenwochenende Frühjahr und Generalprobe, ob du kommst.", and the plain text part does not hold it

### Requirement: Content left out of the mail "Notify line-up"
The mail "Notify line-up" SHALL hold no sentence about joining and no description of the project. No part of it SHALL ask whether the member takes part, and none SHALL say that the member was asked, that the mail is a reminder or that an answer is missing.

#### Scenario: No question and no reminder
- **WHEN** Adunata sends the mail "Notify line-up" in English and in German
- **THEN** neither part holds "Will you take part?", "whether you take part", "you join the line-up", "once more", "Reminder" or "no answer", in German "Wirkst du mit?", "ob du im Projekt", "wirkst du mit.", "noch einmal", "Erinnerung" or "keine Antwort"
