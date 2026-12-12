## ADDED Requirements

### Requirement: Taking a member out of the line-up
When an organizer takes a member out of the line-up of a project, the member SHALL leave the line-up and SHALL be taken out at every gathering of the project that has not ended, cancelled ones included, and the responses there SHALL be deleted, except at a cancelled gathering. A gathering that has ended SHALL keep the member and the response. Taking out SHALL send no mail and SHALL drop every mail about these invitations that waits in the outbox, except at a cancelled gathering, which keeps the response and the waiting mail that tells of the cancellation.

#### Scenario: Gatherings that have not ended
- **WHEN** Clara accepted an upcoming gathering and a running gathering of the project Weihnachtsoratorium and an organizer takes her out of its line-up
- **THEN** Clara is no longer in the line-up, is taken out at both gatherings, both responses are deleted and the outbox of mails holds no new mail

#### Scenario: Ended gathering is a record
- **WHEN** Clara accepted a gathering of the project that has ended and an organizer takes her out of the line-up
- **THEN** Clara still stands at the ended gathering with her acceptance

#### Scenario: Waiting mail is dropped
- **WHEN** an organizer notified Clara a minute ago, her invitation mail still waits in the outbox, and the organizer takes her out of the line-up
- **THEN** the outbox no longer holds that mail and no mail goes out to Clara

#### Scenario: Cancelled gathering keeps response and mail
- **WHEN** Clara accepted "Stimmprobe", an organizer cancels it, the cancellation mail to Clara still waits in the outbox, and the organizer takes her out of the line-up
- **THEN** Clara is taken out at "Stimmprobe", and her acceptance and the cancellation mail to her stay

#### Scenario: Member outside the line-up
- **WHEN** an organizer asks to take out a member who is not in the line-up of the project
- **THEN** Adunata changes nothing

### Requirement: Gathering in a second line-up of the member
A member taken out of the line-up of one project SHALL keep standing at a gathering that also lies in another project whose line-up holds the member, and SHALL keep the response there.

#### Scenario: Gathering in two projects
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion, Clara is in both line-ups and accepted it, and an organizer takes Clara out of the line-up of Weihnachtsoratorium
- **THEN** Clara stands at that gathering with her acceptance and is still in the line-up of Passion

### Requirement: Routes of taking out of the line-up
Taking out of the line-up SHALL need an organizer session. Without one Adunata SHALL answer with status 401 and change nothing. For a project id that no project has it SHALL answer with status 404 and change nothing. A member named both to join and to leave the line-up SHALL be neither added nor taken out, while the other members of the request change.

#### Scenario: Member in both lists
- **WHEN** an organizer adds Ben and takes out Ben and Clara in one request, while Clara and Ben are in the line-up and Ben accepted a gathering of the project
- **THEN** Clara is out of the line-up, Ben stays in it with his acceptance

#### Scenario: No organizer session
- **WHEN** a request to take a member out of the line-up comes without a valid organizer session
- **THEN** Adunata answers with status 401 and the member stays in the line-up

#### Scenario: Unknown project
- **WHEN** an organizer takes a member out of the line-up of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Page of one member in a project
The page SHALL live at `/projects/<id>/members/<memberId>` in reading width. Its heading `h1` and its browser tab SHALL read "{name} in {project}", in German "{name} in {project}". Below the heading it SHALL show, muted, "in the line-up", in German "wirkt mit", or for an inactive member "in the line-up, inactive", in German "wirkt mit, inaktiv". The sections "Gatherings" and "Line-up" SHALL follow in this order.

#### Scenario: Open the page
- **WHEN** an organizer opens the page of the active member Clara Grün in the project Weihnachtsoratorium
- **THEN** the `h1` and the browser tab read "Clara Grün in Weihnachtsoratorium", the line below reads "in the line-up", and the sections "Gatherings" and "Line-up" follow

#### Scenario: Inactive member
- **WHEN** an organizer opens the page of an inactive member of the line-up
- **THEN** the line below the heading reads "in the line-up, inactive"

### Requirement: Access to the page of one member
A member who is not in the line-up of the project SHALL redirect to the page of the project. A deleted or unknown project SHALL redirect to the gathering list. A failed load SHALL show the error of the route. Every route the page reads SHALL need an organizer session and SHALL answer with status 401 without one.

#### Scenario: Member outside the line-up
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member who is not in the line-up of that project
- **THEN** the page of the project opens

#### Scenario: Unknown project
- **WHEN** an organizer opens the page for a project id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

#### Scenario: No organizer session
- **WHEN** a request for the data of a member in a project comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Section "Gatherings" of the page of one member
The section "Gatherings", in German "Treffen", SHALL list one row per gathering of the project at which the member stands or is taken out, by first day. A row SHALL show the title as a link to the page of the member's invitation at that gathering, the days and the response in the words of the rows of the overview, with "not notified yet", in German "noch nicht benachrichtigt", for an invitation that is not notified at a gathering that has not ended. A cancelled gathering SHALL show "Cancelled", in German "Abgesagt", in place of the response.

#### Scenario: Rows of the gatherings
- **WHEN** Clara accepted the gathering "Probe" and is pending and not notified at "Konzert"
- **THEN** the section lists both gatherings by first day with their days, "Probe" links to Clara's invitation and shows "Accepted", and "Konzert" shows "Pending" and "not notified yet"

#### Scenario: Cancelled and ended gatherings
- **WHEN** Clara is not notified at the cancelled gathering "Abgesagt" and accepted the ended gathering "Herbstcamp" without being notified
- **THEN** the row of "Abgesagt" shows "Cancelled" and the row of "Herbstcamp" shows "Accepted", and neither shows "not notified yet"

#### Scenario: Project without gatherings
- **WHEN** the project of the page has no gathering
- **THEN** the section reads "No gatherings yet", in German "Noch keine Treffen"

### Requirement: Taken out row on the page of one member
The row of a gathering where the member is taken out SHALL show "taken out", in German "herausgenommen", in place of the response and SHALL have no link.

#### Scenario: Taken out at one gathering
- **WHEN** Clara is taken out at "Stimmprobe"
- **THEN** the row of "Stimmprobe" shows its title without a link, its days and "taken out"

### Requirement: Section "Line-up" of the page of one member
The section "Line-up", in German "Mitwirkung", SHALL hold a sentence of consequence and the button "Remove from the line-up", in German "Aus den Mitwirkenden nehmen", with the variant `outline`. The sentence SHALL read "{name} then stands at no upcoming gathering of the project. 3 acceptances lapse.", in German "{name} steht danach an keinem kommenden Treffen des Projekts. 3 Zusagen verfallen.", and SHALL leave out the second sentence without an acceptance that lapses.

#### Scenario: Three acceptances lapse
- **WHEN** Clara accepted two gatherings and tentatively accepted one gathering of the project that are neither cancelled nor ended and lie in no other project of her line-up
- **THEN** the section reads "Clara Grün then stands at no upcoming gathering of the project. 3 acceptances lapse." and offers "Remove from the line-up"

#### Scenario: One acceptance lapses
- **WHEN** one acceptance would lapse
- **THEN** the second sentence reads "One acceptance lapses.", in German "Eine Zusage verfällt."

#### Scenario: Nothing lapses
- **WHEN** Clara has no accepted or tentative response at a gathering of the project that is neither cancelled nor ended, or only at an ended or a cancelled one
- **THEN** the section reads only "Clara Grün then stands at no upcoming gathering of the project."

### Requirement: Gathering in a second project on the page of one member
For each gathering of the project that is neither cancelled nor ended and also lies in another project whose line-up holds the member, the sentence of consequence SHALL go on with "{name} stays at {title}, because {name} is also in the line-up of {other}.", in German "{name} bleibt an {title}, denn {name} wirkt auch in {other} mit.", with several projects joined as places are joined. The acceptance there SHALL not count as lapsing.

#### Scenario: Gathering in two projects
- **WHEN** the gathering "Generalprobe" of Weihnachtsoratorium also lies in Passion, whose line-up holds Clara, and Clara accepted it
- **THEN** the sentence goes on with "Clara Grün stays at Generalprobe, because Clara Grün is also in the line-up of Passion." and the acceptance at "Generalprobe" is not counted as lapsing

### Requirement: Withdraw period of removing from the line-up
"Remove from the line-up" SHALL never ask. It SHALL turn into "Withdraw removal", in German "Herausnehmen widerrufen", with the seconds left for ten seconds, as "Withdraw instead of confirm" of `user-interface` describes. While the period runs a region with `role="status"` SHALL say that the member is removed shortly, that the button withdraws it and that the page of the project opens afterwards.

#### Scenario: Start the period
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün
- **THEN** the button reads "Withdraw removal" with the seconds left behind `aria-hidden`, keeps the variant `outline` and the focus, "Pause the time" stands next to it, the region reads "Clara Grün will be removed shortly. Press the button again to withdraw it. The page of the project opens afterwards.", in German "Clara Grün wird gleich herausgenommen. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Seite des Projekts.", and no request goes out

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw removal" within ten seconds
- **THEN** no request goes out, Clara stays in the line-up and the region reads "Clara Grün stays in the line-up.", in German "Clara Grün wirkt weiter mit."

#### Scenario: Bar in forced colours
- **WHEN** the period runs with forced colours
- **THEN** the draining bar of the button is hidden

### Requirement: Outcome of removing from the line-up
When the period ends, Adunata SHALL take the member out of the line-up and open the page of the project with "{name} was removed from the line-up.", in German "{name} ist aus den Mitwirkenden genommen.", as an `Alert` of the kind success with `data-arrival-focus`. A failed removal SHALL show the text of `error-unexpected` as an `Alert` of the kind error in a region of its own with `role="alert"`, and the member SHALL stay in the line-up.

#### Scenario: Period ends
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün and waits ten seconds
- **THEN** Clara is out of the line-up and the page of the project opens with the focus on "Clara Grün was removed from the line-up."

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the page stays, shows the text of `error-unexpected` in its region with `role="alert"` and Clara stays in the line-up

### Requirement: Narrow page of one member
A name or a title of 100 characters on the page of one member SHALL break and never be cut. At 320 px, at 390 px with text at 200 % and in a wide container, in light and dark and with forced colours, the page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the page shows a member with a last name of 100 characters without spaces at 390 px with text at 200 % during the withdraw period
- **THEN** the whole name is visible in the heading and the sentences, the buttons stand below each other and the page has no horizontal scrollbar

### Requirement: Taken out member and the link to a project
A gathering where a member of the line-up is taken out SHALL be closed to the member's link to the project: the page behind the link SHALL not list it, and an answer to it and its calendar file SHALL answer with status 404 and store nothing. The other gatherings of the project SHALL stay open to the link as before. A gathering where an organizer took the member off by hand SHALL be closed alike to the link of an asked member, and a decline the asked member stored for it SHALL not be handed over when the member joins the line-up.

#### Scenario: Asked member taken off by hand
- **WHEN** Clara was taken off "Stimmprobe" by hand, then taken out of the line-up, and opens her link to the project as an asked member
- **THEN** the page lists "Probe" and not "Stimmprobe", an answer to "Stimmprobe" answers with status 404, and her Yes at "Probe" leaves her taken out at "Stimmprobe" without a response

#### Scenario: Taken off one gathering
- **WHEN** Clara of the line-up of Weihnachtsoratorium was taken off "Stimmprobe" and opens her link to the project
- **THEN** the page lists "Probe" and not "Stimmprobe", and an answer to "Stimmprobe" or a request for its calendar file through the link answers with status 404

## MODIFIED Requirements

### Requirement: Line-up of a project
A project SHALL have a line-up of members, "Line-up", in German "Mitwirkende". A member of the line-up takes part in the project. A project without gatherings MAY have a line-up. An organizer SHALL add only active members to the line-up, and an asked member SHALL join it through the first Yes or Maybe through the link to the project. Only an organizer SHALL take a member out of the line-up, and no response of a member of the line-up SHALL take the member out. Adding, joining and taking out SHALL send no mail. The line-up SHALL hold each member at most once. Deleting a member SHALL remove the member from every line-up.

#### Scenario: Line-up without gatherings
- **WHEN** an organizer adds two active members to the line-up of a project without gatherings
- **THEN** the line-up of the project holds both members and the outbox of mails holds no new mail

#### Scenario: Inactive member is never added
- **WHEN** an organizer saves the line-up of a project with an active and an inactive member ticked
- **THEN** only the active member enters the line-up

#### Scenario: Member already in the line-up
- **WHEN** an organizer adds a member who is in the line-up already
- **THEN** the line-up holds the member once

#### Scenario: Asked member joins by answering
- **WHEN** an asked member answers Maybe at a gathering of the project through the link to it
- **THEN** the line-up of the project holds the member and the outbox of mails holds no new mail

#### Scenario: Asked member who left the line-up joins again
- **WHEN** Clara was taken out of the line-up of Weihnachtsoratorium, is asked for it and answers Yes through the link to the project
- **THEN** Clara stands again, not notified yet, at every upcoming gathering of the project where she was taken out by leaving the line-up, and stays taken out where an organizer took her off by hand

#### Scenario: Decline keeps the line-up
- **WHEN** a member of the line-up declines a gathering of the project through the personal link
- **THEN** the member stays in the line-up

#### Scenario: No organizer session
- **WHEN** a request to read or add to the line-up of a project comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown project
- **WHEN** an organizer reads or adds to the line-up of a project id that no project has
- **THEN** Adunata answers with status 404 and changes nothing

### Requirement: Line-up stands at the gatherings
A member of the line-up SHALL stand at every gathering of the project that is neither past nor cancelled, unless the member is taken out there. Standing at a gathering SHALL mean having an invitation there that is not taken out. A member who joins the line-up SHALL get an invitation at each such gathering where the member has none, not notified yet. A member who joins again SHALL stand again, not notified yet, at each such gathering where the member was taken out by leaving the line-up. A past or cancelled gathering SHALL gain nobody. A gathering in two projects SHALL hold every member of both line-ups, with one invitation and one response per member.

#### Scenario: Adding creates invitations at open gatherings only
- **WHEN** a project has an upcoming gathering, a running gathering, a past gathering and a cancelled gathering and an organizer adds a member to its line-up
- **THEN** the member has an invitation, not notified yet, at the upcoming and at the running gathering, none at the past and none at the cancelled gathering, and the outbox of mails holds no new mail

#### Scenario: Member in two line-ups
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and an organizer adds a member to both line-ups
- **THEN** the member has one invitation at that gathering

#### Scenario: Existing response stays
- **WHEN** a member accepted a gathering of the project Passion and an organizer adds the member to the line-up of Weihnachtsoratorium, in which that gathering lies too
- **THEN** the member keeps the one invitation with the acceptance

#### Scenario: Joining again
- **WHEN** an organizer took Clara out of the line-up of Weihnachtsoratorium and later adds her again
- **THEN** Clara stands again at every upcoming gathering of the project, not notified yet, without a response and without a link

#### Scenario: Taken off by hand stays taken out
- **WHEN** an organizer took Clara off the gathering "Stimmprobe", then took her out of the line-up and later adds her again
- **THEN** Clara stands at the other upcoming gatherings of the project and stays taken out at "Stimmprobe"

### Requirement: Members in the section "Line-up"
The section SHALL list the members in groups by section, in the order of the sections, with "No section ({count})", in German "Ohne Register ({count})", last. Each group SHALL have an `h3` with name and count, such as "Alto (6)", in German "Alt (6)", followed by the names as a `ul`, alphabetical by last name. Each name SHALL be a link to the page of that member in the project. Each name SHALL be followed by its counts as "Counts behind each name" describes. An inactive member SHALL show "Inactive", in German "Inaktiv", after the name and its counts as text. Without any section in the ensemble the names SHALL stand as one list without groups. In a narrow container the groups SHALL fold as "Folded groups of the section "Line-up"" describes.

#### Scenario: Groups by section
- **WHEN** the line-up holds 4 members of the section "Soprano", 6 of the section "Alto" and 2 without a section, and "Soprano" comes before "Alto" in the order of the sections
- **THEN** the section shows "Soprano (4)", "Alto (6)" and "No section (2)" as `h3` in this order, each followed by its names sorted by last name

#### Scenario: Name opens the page of the member
- **WHEN** an organizer chooses the name "Clara Grün" in the section "Line-up" of the project Weihnachtsoratorium
- **THEN** the page "Clara Grün in Weihnachtsoratorium" opens

#### Scenario: Inactive member in a group
- **WHEN** the inactive member Ben Adler is in the line-up and stands at no gathering that is neither cancelled nor ended
- **THEN** his entry reads "Ben Adler" as a link followed by "Inactive" as text

#### Scenario: Inactive member with counts
- **WHEN** the inactive member Ben Adler is in the line-up and counts 1 yes and 2 pending
- **THEN** his entry reads "Ben Adler" as a link, then "1 yes, 2 pending" and then "Inactive"

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 5 members
- **THEN** the section shows the 5 names as one list without `h3`

#### Scenario: Empty line-up
- **WHEN** an organizer opens the page of a project without members in the line-up
- **THEN** the section reads "Line-up (0)", "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", and offers "Edit line-up"

### Requirement: Page "Edit line-up"
The page SHALL live at `/projects/<id>/line-up` in reading width. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende von {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the gathering list opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Rows of the page "Edit line-up"
The page SHALL list every active member and every inactive member of the line-up, alphabetical by last name. Every row SHALL have a checkbox whose `label` holds the name in the weight 400 and, muted, the section. A member of the line-up SHALL be ticked when the page opens, and every other member SHALL not. A member who is not in the line-up SHALL show, to the right and muted, "joins", in German "kommt dazu", once ticked.

#### Scenario: Rows of members in and outside the line-up
- **WHEN** an organizer opens the page of a project whose line-up holds Clara, while Ben is active and outside the line-up and Dora is inactive and outside the line-up
- **THEN** the row of Clara has a ticked checkbox and reads "in the line-up", the row of Ben has an unticked checkbox and Dora has no row

#### Scenario: Ticked row
- **WHEN** an organizer ticks Ben
- **THEN** his row shows "joins"

### Requirement: Rows of the line-up on the page "Edit line-up"
The row of a member in the line-up SHALL show, to the right and muted, "in the line-up", in German "wirkt mit", and "Inactive" when the member is inactive, while its checkbox is ticked. Once its tick is cleared, it SHALL show "is removed", in German "wird herausgenommen", or with acceptances that lapse "is removed, 3 acceptances lapse", in German "wird herausgenommen, 3 Zusagen verfallen", or "is removed, one acceptance lapses", in German "wird herausgenommen, eine Zusage verfällt". The acceptances SHALL count as on the page of one member in a project. The view "Line-up" of the choice "Show" SHALL list the members of the line-up and the members ticked when the view was chosen.

#### Scenario: Inactive member of the line-up
- **WHEN** the inactive member Erik is in the line-up
- **THEN** his row has a ticked checkbox and shows "in the line-up" and "Inactive"

#### Scenario: Cleared tick with acceptances
- **WHEN** Clara accepted three gatherings of the project that are neither cancelled nor ended and an organizer clears her tick
- **THEN** her row shows "is removed, 3 acceptances lapse"

#### Scenario: Cleared tick without acceptances
- **WHEN** an organizer clears the tick of Erik, who has no accepted or tentative response at a gathering of the project that is neither cancelled nor ended
- **THEN** his row shows "is removed"

#### Scenario: View "Line-up"
- **WHEN** an organizer ticks Ben and chooses "Line-up" under "Show"
- **THEN** the rows show the members of the line-up and Ben

### Requirement: Status line of the page "Edit line-up"
The status line SHALL name the members in the line-up, the members listed, the members ticked to join and the members whose tick was cleared, such as "25 of 58 in the line-up, 2 join, one is removed", in German "25 von 58 wirken mit, 2 kommen dazu, einer wird herausgenommen", with "one joins", in German "einer kommt dazu", and "3 are removed", in German "3 werden herausgenommen". While a removal makes acceptances lapse, it SHALL go on with "3 acceptances lapse", in German "3 Zusagen verfallen", or "one acceptance lapses", in German "eine Zusage verfällt". A part with 0 SHALL be left out. The visible line SHALL change at once, and a separate region with `role="status"` SHALL speak it once it has not changed for 500 ms.

#### Scenario: Two ticks
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows
- **THEN** the status line reads "25 of 58 in the line-up, 2 join"

#### Scenario: One tick
- **WHEN** an organizer ticks one row
- **THEN** the status line ends with "one joins"

#### Scenario: Joins and removals
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows and clears the tick of one member without acceptances
- **THEN** the status line reads "25 of 58 in the line-up, 2 join, one is removed"

#### Scenario: Removals with acceptances
- **WHEN** an organizer clears the ticks of three members of the line-up who hold 4 acceptances at gatherings of the project that are neither cancelled nor ended
- **THEN** the status line reads "25 of 58 in the line-up, 3 are removed, 4 acceptances lapse"

#### Scenario: Delayed announcement
- **WHEN** an organizer ticks three rows within 300 ms
- **THEN** the region with `role="status"` speaks only the line with three ticks, 500 ms after the last tick

### Requirement: Saving the line-up
"Save" without a change SHALL return without a notice. "Save" with a change SHALL add every ticked member outside the line-up and take out every member of the line-up whose tick was cleared, in one step, and SHALL return with a success alert that takes the focus. The alert SHALL read "Line-up saved. 2 joined and are not notified yet.", in German "Mitwirkende gespeichert. 2 kommen dazu und sind noch nicht benachrichtigt.", where the count is the added members who gained an invitation, or "Line-up saved.", in German "Mitwirkende gespeichert.", without such a member. With removals it SHALL go on with "3 were removed.", in German "3 sind herausgenommen.", or "One was removed.", in German "Einer ist herausgenommen.".

#### Scenario: Save from the page of the project
- **WHEN** an organizer opened the page from the page of a project with an upcoming gathering, ticks two members and chooses "Save"
- **THEN** both members are in the line-up and at the gathering, not notified yet, and the page of the project opens with the focus on "Line-up saved. 2 joined and are not notified yet."

#### Scenario: Save from the overview of a gathering
- **WHEN** an organizer opened the page from the overview of a gathering, ticks two members and chooses "Save"
- **THEN** the overview of that gathering opens with the focus on "Line-up saved. 2 joined and are not notified yet.", lists both members with "not notified yet" and offers "Notify 2 members"

#### Scenario: Save without a gathering that gains a member
- **WHEN** an organizer adds a member to the line-up of a project without gatherings
- **THEN** the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save with removals
- **WHEN** an organizer ticks two members, clears the ticks of three members of the line-up and chooses "Save"
- **THEN** the three members are out of the line-up and taken out at every gathering of the project that has not ended, and the page it was opened from opens with the focus on "Line-up saved. 2 joined and are not notified yet. 3 were removed."

#### Scenario: Save with only a removal
- **WHEN** an organizer clears the tick of one member of the line-up and chooses "Save"
- **THEN** the page it was opened from opens with the focus on "Line-up saved. One was removed."

#### Scenario: Save without a change
- **WHEN** an organizer chooses "Save" without a change of a tick, or after ticking a row and clearing it again
- **THEN** the page it was opened from opens without an alert about the line-up
