## ADDED Requirements

### Requirement: Taking a member off one gathering
An organizer SHALL take a member off one gathering in a project when a line-up of a project of the gathering holds the member. The member SHALL be taken out at that gathering, whatever project the member stands there through, and SHALL stay in the line-up and at every other gathering. The response there SHALL be deleted, a mail about the invitation that waits in the outbox SHALL be dropped and no mail SHALL go out.

#### Scenario: Take off one gathering
- **WHEN** Clara of the line-up of Weihnachtsoratorium accepted the gatherings "Stimmprobe" and "Probe" and an organizer takes her off "Stimmprobe"
- **THEN** Clara is taken out at "Stimmprobe" without a response, still in the line-up, still at "Probe" with her acceptance, and the outbox of mails holds no new mail

#### Scenario: Gathering in two projects
- **WHEN** a gathering lies in Weihnachtsoratorium and Passion, Clara is in both line-ups, and an organizer takes her off the gathering
- **THEN** Clara is taken out at the gathering and still in both line-ups

#### Scenario: Member outside every line-up of the gathering
- **WHEN** an organizer asks to take off a member whom no line-up of a project of the gathering holds
- **THEN** Adunata changes nothing

### Requirement: Taken out stays taken out
A member taken out at a gathering SHALL stay taken out there through every later save of the gathering, change of a line-up and activation of the member, until an organizer takes the member back, except that a member taken out by leaving a line-up SHALL stand again once a line-up of a project of the gathering places the member, as "Line-up stands at the gatherings" of `projects` describes.

#### Scenario: Later changes do not place the member again
- **WHEN** an organizer took Clara off "Stimmprobe", then adds Ben to the line-up, saves "Stimmprobe" and deactivates and activates Clara
- **THEN** Clara is still taken out at "Stimmprobe"

### Requirement: Taking a member back
Taking back a member who is taken out at a gathering that is neither cancelled nor ended and whom a line-up of a project of the gathering holds SHALL make the member stand there again, not notified yet, without a response and without a link. The next notification SHALL give the member a new link. Taking back SHALL send no mail.

#### Scenario: Take back
- **WHEN** an organizer takes back Clara, who was taken off "Stimmprobe" after she had been notified
- **THEN** Clara stands at "Stimmprobe", pending and not notified yet, her old link opens the page of an invalid link and the outbox of mails holds no new mail

#### Scenario: Page of the invitation after taking back
- **WHEN** an organizer opens the page of Clara's invitation at "Stimmprobe" after taking her back
- **THEN** the section "Personal link" reads "not notified yet" without the state of her earlier mail

#### Scenario: Notify after taking back
- **WHEN** an organizer then notifies the members of "Stimmprobe"
- **THEN** Clara receives the invitation mail with a new link

### Requirement: Plain invitation of a taken out member
A gathering that no longer lies in a project SHALL offer a member taken out there to its plain invitation as a member who is not invited. Inviting the member SHALL make the member stand there again with a new link and queue the invitation mail.

#### Scenario: Gathering left its project
- **WHEN** Clara was taken off "Stimmprobe", the project of "Stimmprobe" was deleted afterwards and an organizer invites Clara through the choice of members
- **THEN** Clara stands at "Stimmprobe", notified with a new link, the invitation mail to her is queued and the count of invited members includes her

### Requirement: Routes of the line-up at a gathering
Every route that reads the line-up at a gathering, takes members off it or takes them back SHALL need an organizer session and SHALL answer with status 401 without one. For an unknown gathering it SHALL answer with status 404. Taking off or back at a cancelled or ended gathering SHALL answer with status 422 and the code `cancelled` or `ended` at the field `gathering` and change nothing. An invitation named both to take off and to take back SHALL stay as it is, while the other invitations of the request change.

#### Scenario: Invitation in both lists
- **WHEN** an organizer takes off Clara and Ben and takes back Ben in one request
- **THEN** Clara is taken out, Ben stays as he was and his response stays

#### Scenario: No organizer session
- **WHEN** a request to read, take off or take back at a gathering comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown gathering
- **WHEN** an organizer takes a member off a gathering id that no gathering has
- **THEN** Adunata answers with status 404

#### Scenario: Ended gathering
- **WHEN** an organizer takes a member off a gathering that has ended
- **THEN** Adunata answers with status 422 and the code `ended` at the field `gathering`, and the member and the response stay

### Requirement: Taken out member counts nowhere
A member taken out at a gathering SHALL not stand there. Wherever a requirement speaks of the invitations of a gathering, its invited members or the members at it, the taken out member SHALL be left out. That covers the counts of the gathering list and of the page of a project, the counts behind each name in the section "Line-up" of a project, the rows, totals, filters, count and staffing block of the overview, the CSV file, the attendees and counts of the response page, "Notify members", the reminder and the mail and question of a cancellation.

#### Scenario: Counts of the gathering list
- **WHEN** a gathering has three accepted members and an organizer takes one of them off it
- **THEN** the gathering list and the page of the project count two accepted members for it

#### Scenario: Overview and CSV file
- **WHEN** an organizer opens the overview of a gathering at which Clara is taken out and downloads its CSV file
- **THEN** neither the rows, the totals, the filters and the staffing block nor the CSV file hold Clara

#### Scenario: Response page of others
- **WHEN** Clara accepted a gathering, an organizer takes her off it and Ben opens his personal link to that gathering
- **THEN** the attendees on Ben's page do not hold Clara and its counts do not count her

#### Scenario: Notify, remind and cancel
- **WHEN** an organizer notifies the members of a gathering at which Clara is taken out while not notified, reminds its pending members while Ben is taken out while pending, and then cancels it
- **THEN** neither Clara nor Ben receives a mail

### Requirement: Taken out invitation for organizers
For an invitation that is taken out, the routes that save a response on the member's behalf, resend and revoke SHALL answer with status 404 and change nothing. The page of one invitation for it SHALL redirect to the overview of the gathering.

#### Scenario: Save a response on the member's behalf
- **WHEN** an organizer saves a response for an invitation that is taken out
- **THEN** Adunata answers with status 404 and stores nothing

#### Scenario: Resend
- **WHEN** an organizer resends an invitation that is taken out
- **THEN** Adunata answers with status 404, the old link stays as it was and the outbox of mails holds no new mail

#### Scenario: Revoke
- **WHEN** an organizer revokes an invitation that is taken out
- **THEN** Adunata answers with status 404 and the old link still opens the page of a taken out link

#### Scenario: Page of the invitation
- **WHEN** an organizer opens the page of an invitation that is taken out
- **THEN** the overview of the gathering opens

### Requirement: Link of a taken out member
The old personal link of a member taken out at a gathering, whether taken off it or out of the line-up, SHALL still open its page in the state `takenOut`. It SHALL refuse a response with status 422 and the code `takenOut` at the field `gathering` and store nothing, and it SHALL refuse the calendar file with status 404. A link that never existed SHALL stay the page of an invalid link. A response through a link whose invitation is deleted while the response is on its way SHALL be answered with status 404.

#### Scenario: Invitation deleted meanwhile
- **WHEN** Clara sends a response through her link while her invitation is deleted
- **THEN** Adunata answers with status 404 and stores nothing

#### Scenario: Response refused
- **WHEN** Clara was taken off a gathering and sends a response through her old link
- **THEN** Adunata answers with status 422 and the code `takenOut` at the field `gathering` and stores nothing

#### Scenario: Calendar file refused
- **WHEN** Clara, taken out of the line-up after accepting, asks for the calendar file through her old link
- **THEN** Adunata answers with status 404

#### Scenario: Unknown link
- **WHEN** a member opens a link whose secret no invitation has
- **THEN** the page reads "This link is not valid"

### Requirement: Page of a taken out link
The page of a taken out link SHALL show place, title and day strip and below them the heading "Nothing more to do for this gathering", in German "Für dieses Treffen ist nichts mehr zu tun", and "If you have questions, speak with the people who plan the gathering.", in German "Hast du Fragen, sprich mit den Leuten, die das Treffen planen.". It SHALL show no form, no response, no attendees and no calendar file. Its browser tab SHALL read the title.

#### Scenario: Taken off a gathering
- **WHEN** Clara, who accepted, was taken off an upcoming gathering and opens her old link
- **THEN** the page shows place, title and day strip, "Nothing more to do for this gathering" and "If you have questions, speak with the people who plan the gathering.", and no form, no "Your response", no attendees and no calendar button

#### Scenario: Taken out of the line-up
- **WHEN** Clara was taken out of the line-up of the project and opens her old link to an upcoming gathering of it
- **THEN** the page shows "Nothing more to do for this gathering" without a form

#### Scenario: Taken out and ended
- **WHEN** Clara was taken off a gathering that has ended since and opens her old link
- **THEN** the page shows "Nothing more to do for this gathering" and no "Your response"

### Requirement: Section "This gathering" on the page of one invitation
For a member whom a line-up of a project of the gathering holds, at a gathering that is neither cancelled nor ended, the page of one invitation SHALL show after "Personal link" the section "This gathering", in German "Dieses Treffen", with "The response lapses and the link to this gathering stops working. {name} stays in the line-up.", in German "Die Antwort verfällt und der Link zu diesem Treffen gilt nicht mehr. {name} wirkt weiter im Projekt mit."

#### Scenario: Gathering in a project
- **WHEN** an organizer opens the page of the invitation of Clara Grün, who is in the line-up, at an upcoming gathering of Weihnachtsoratorium
- **THEN** the section "This gathering" follows "Personal link" with "The response lapses and the link to this gathering stops working. Clara Grün stays in the line-up."

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the page of an invitation at a gathering in no project
- **THEN** the page shows no section "This gathering"

#### Scenario: Cancelled or ended gathering
- **WHEN** an organizer opens the page of an invitation at a cancelled or ended gathering in a project
- **THEN** the page shows no section "This gathering"

#### Scenario: Member outside the line-up
- **WHEN** an organizer opens the page of the invitation of a member whom no line-up of a project of the gathering holds
- **THEN** the page shows no section "This gathering"

### Requirement: Button "Take off this gathering"
The section "This gathering" SHALL hold the button "Take off this gathering", in German "Von diesem Treffen nehmen", with the variant `outline` and the accessible name "Take off this gathering: {name}", in German "{name} von diesem Treffen nehmen". Each accessible name SHALL contain the visible label, ignoring case.

#### Scenario: Accessible name
- **WHEN** an organizer opens the section "This gathering" for Clara Grün
- **THEN** it holds the button "Take off this gathering" with the variant `outline` and the accessible name "Take off this gathering: Clara Grün", in German "Clara Grün von diesem Treffen nehmen"

### Requirement: Withdraw period of taking off a gathering
"Take off this gathering" SHALL never ask. It SHALL turn into "Withdraw removal", in German "Herausnehmen widerrufen", with the seconds left for ten seconds, as "Withdraw instead of confirm" of `user-interface` describes. While the period runs a region with `role="status"` SHALL say that the member is taken off shortly, that the button withdraws it and that the overview of the gathering opens afterwards.

#### Scenario: Start the period
- **WHEN** an organizer presses "Take off this gathering" on the page of the invitation of Clara Grün
- **THEN** the button reads "Withdraw removal" with the seconds left behind `aria-hidden` and keeps the variant `outline` and the focus, "Pause the time" stands next to it, the region reads "Clara Grün will be taken off this gathering shortly. Press the button again to withdraw it. The overview of the gathering opens afterwards.", in German "Clara Grün wird gleich von diesem Treffen genommen. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Übersicht des Treffens.", and no request goes out

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw removal" within ten seconds at the gathering "Probe"
- **THEN** no request goes out and the region reads "Clara Grün stays at Probe.", in German "Clara Grün steht weiter an Probe."

### Requirement: Outcome of taking off a gathering
When the period ends, Adunata SHALL take the member off the gathering and open its overview with "{name} was taken off this gathering.", in German "{name} ist von diesem Treffen genommen.", as an `Alert` of the kind success with `data-arrival-focus`. A failed removal SHALL show the text of `error-unexpected` as an `Alert` of the kind error in a region of its own with `role="alert"`, and the member SHALL stay at the gathering.

#### Scenario: Period ends
- **WHEN** an organizer presses "Take off this gathering" for Clara Grün and waits ten seconds
- **THEN** the overview of the gathering opens with the focus on "Clara Grün was taken off this gathering." and lists Clara under "Taken out"

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the page stays, shows the text of `error-unexpected` in its region with `role="alert"` and Clara stays at the gathering

### Requirement: Action "Edit the line-up at this gathering"
While a gathering in a project is neither cancelled nor ended, its section "At this gathering" SHALL offer "Edit the line-up at this gathering", in German "Mitwirkende an diesem Treffen bearbeiten", with the variant `outline`, next to "Add member" as a link in the look of a button that opens the page "Line-up at this gathering".

#### Scenario: Open gathering in a project
- **WHEN** an organizer opens the overview of an upcoming gathering in a project
- **THEN** the section "At this gathering" offers "Edit the line-up at this gathering", which opens `/gatherings/<id>/line-up`

#### Scenario: Closed gathering
- **WHEN** an organizer opens the overview of a cancelled or ended gathering in a project
- **THEN** the section offers no "Edit the line-up at this gathering"

### Requirement: List "Taken out" on the overview
While a gathering in a project is neither cancelled nor ended and a member whom a line-up of its projects holds is taken out there, the section "At this gathering" SHALL show below its links the list "Taken out ({count})", in German "Herausgenommen ({count})", with an `h3` heading. Each row SHALL show the name, muted the section, and the button "Take back", in German "Wieder aufnehmen", with the variant `outline`.

#### Scenario: Two members taken out
- **WHEN** an organizer opens the overview of a gathering at which Clara Grün of "Soprano" and Ben Adler are taken out
- **THEN** the section shows "Taken out (2)" as `h3` with the rows of Ben and Clara, Clara's row shows "Soprano" muted and each row offers "Take back" with an accessible name such as "Take back Clara Grün", in German "Clara Grün wieder aufnehmen"

#### Scenario: Nobody taken out
- **WHEN** nobody is taken out at the gathering
- **THEN** the section shows no list "Taken out"

### Requirement: Taking back on the overview
After "Take back" the row SHALL disappear and, when the server took the member back, "{name} stands at this gathering again, not notified yet.", in German "{name} steht wieder an diesem Treffen, noch nicht benachrichtigt.", SHALL stand in a region with `role="status"`. When the server took nobody back, because no line-up of the gathering holds the member any more, the list SHALL reload without that notice. The focus SHALL move to the heading "Taken out" or, once the list is empty, to the heading of the section. A failed "Take back" SHALL keep the row and show the text of `error-unexpected` in a region with `role="alert"`.

#### Scenario: Take back one of two
- **WHEN** an organizer chooses "Take back" for Clara Grün while Ben is taken out too
- **THEN** Clara's row disappears, Clara stands in the rows of the overview with "not notified yet", the region reads "Clara Grün stands at this gathering again, not notified yet." and the focus is on "Taken out (1)"

#### Scenario: Take back the last one
- **WHEN** an organizer chooses "Take back" in the last row of the list
- **THEN** the list is gone and the focus is on the heading "At this gathering"

#### Scenario: Member left the line-up meanwhile
- **WHEN** an organizer chooses "Take back" for Ben, whom another organizer has taken out of the line-up meanwhile
- **THEN** the list reloads without Ben and no notice says that Ben stands at this gathering again

#### Scenario: Take back fails
- **WHEN** the server answers "Take back" with status 500
- **THEN** the row stays and the section shows the text of `error-unexpected` in its region with `role="alert"`

### Requirement: Everyone taken out
When every member at an open gathering in a project is taken out, the overview SHALL show the section "Nobody at this gathering yet" as for a gathering without members, and that section SHALL also offer "Edit the line-up at this gathering" and the list "Taken out".

#### Scenario: All taken out
- **WHEN** an organizer takes every member of the line-up off an upcoming gathering
- **THEN** the overview shows "Nobody at this gathering yet" without a summary, with "Edit the line-up at this gathering" and "Taken out" listing every member

### Requirement: Page "Line-up at this gathering"
The page SHALL live at `/gatherings/<id>/line-up` in listing width. Its heading `h1` and its browser tab SHALL read "Line-up at {title}", in German "Mitwirkende an {title}", with the days of the gathering muted below. A gathering in no project, a cancelled one and an ended one SHALL redirect to its overview. A failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Edit the line-up at this gathering" on the overview of "Stimmprobe"
- **THEN** the page "Line-up at Stimmprobe" opens with the browser tab of the same name and the days of the gathering below the heading

#### Scenario: Gathering in no project
- **WHEN** an organizer opens `/gatherings/<id>/line-up` for a gathering in no project, a cancelled one or an ended one
- **THEN** the overview of that gathering opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Parts of the page "Line-up at this gathering"
From top the page SHALL show a `fieldset` with the `legend` "Line-up at this gathering", in German "Mitwirkende an diesem Treffen", the search field with the accessible name "Search members by name", in German "Mitglieder nach Namen suchen", the choice group "Show", in German "Anzeigen", with "All", in German "Alle", "At this gathering", in German "An diesem Treffen", and "Taken out", in German "Herausgenommen", the status line, the rows and the bar with "Save" and "Cancel".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page "Line-up at this gathering"
- **THEN** the `legend`, the search field "Search members by name", the choice group "Show" with "All" chosen, the status line, the rows and the bar follow each other in this order

### Requirement: Rows of the page "Line-up at this gathering"
The page SHALL list one row per member whom a line-up of a project of the gathering holds and who stands or is taken out there, alphabetical by last name, once also for a member of two line-ups. A ticked checkbox SHALL mean the member stands there. The `label` SHALL hold the name, muted the section and, to the right and muted, the response at this gathering or the change.

#### Scenario: Rows when the page opens
- **WHEN** Clara accepted the gathering, Ben is pending and not notified and Dora is taken out
- **THEN** Clara's row is ticked and shows "Accepted", Ben's row is ticked and shows "Pending" and "not notified yet", and Dora's row is unticked and shows "taken out", in German "herausgenommen"

#### Scenario: Changes in the rows
- **WHEN** an organizer clears the ticks of Clara and Ben and ticks Dora
- **THEN** Clara's row shows "is taken out and the acceptance lapses", in German "wird herausgenommen, die Zusage verfällt", Ben's row shows "is taken out", in German "wird herausgenommen", and Dora's row shows "comes back, not notified yet", in German "kommt wieder dazu, noch nicht benachrichtigt"

### Requirement: Views of the page "Line-up at this gathering"
The view "At this gathering" SHALL list the rows ticked when the view was chosen and the view "Taken out" the rows unticked when it was chosen. A row SHALL stay in place when its tick changes, until the view changes. The page SHALL offer no shortcut by section.

#### Scenario: Row stays in place
- **WHEN** an organizer chooses "At this gathering" and clears the tick of Clara
- **THEN** Clara's row stays in the list until the organizer chooses another view

#### Scenario: View "Taken out"
- **WHEN** an organizer chooses "Taken out" while Dora is taken out
- **THEN** the rows show Dora and no member who stands at the gathering

### Requirement: Status line of the page "Line-up at this gathering"
The status line SHALL read such as "7 of 25 stand at this gathering, 18 are taken out, 11 acceptances lapse", in German "7 von 25 stehen an diesem Treffen, 18 werden herausgenommen, 11 Zusagen verfallen", counting ticked rows, all rows, the members whose tick was cleared and their accepted and tentative responses. A part with 0 SHALL be left out. The visible line SHALL change at once, and a separate region with `role="status"` SHALL speak it after 500 ms without change.

#### Scenario: Sectional rehearsal
- **WHEN** 25 members stand at a gathering, 11 of the 18 members who are not sopranos accepted or tentatively accepted, and an organizer chooses "Clear all ticks" and ticks the seven sopranos
- **THEN** the status line reads "7 of 25 stand at this gathering, 18 are taken out, 11 acceptances lapse"

#### Scenario: Singular parts
- **WHEN** 25 members stand at the gathering and an organizer clears one tick of a member who accepted
- **THEN** the status line reads "24 of 25 stand at this gathering, one is taken out, one acceptance lapses", in German "24 von 25 stehen an diesem Treffen, einer wird herausgenommen, eine Zusage verfällt"

#### Scenario: Member ticked back
- **WHEN** 24 of 25 members stand at the gathering and an organizer ticks the one who is taken out
- **THEN** the status line reads "25 of 25 stand at this gathering" and the row shows "comes back, not notified yet"

#### Scenario: No change
- **WHEN** 25 members stand at the gathering and nobody is taken out
- **THEN** the status line reads "25 of 25 stand at this gathering"

### Requirement: "Clear all ticks"
While a tick is set, the status line SHALL be followed by "Clear all ticks", in German "Alle Häkchen entfernen", as a button with the variant `outline`. It SHALL clear every tick and move the focus to the status line, which takes the focus by script only.

#### Scenario: Clear all ticks
- **WHEN** an organizer chooses "Clear all ticks"
- **THEN** every row is unticked, the button is gone and the focus is on the status line

### Requirement: Search on the page "Line-up at this gathering"
The search SHALL filter the rows by name. A search without a match SHALL show "No member matches the search.", in German "Kein Mitglied passt auf die Suche.", and "Reset search", in German "Suche zurücksetzen", which SHALL empty the search and move the focus to the search field.

#### Scenario: Search without a match
- **WHEN** an organizer enters a name that no row has and then chooses "Reset search"
- **THEN** the page first shows "No member matches the search." with "Reset search", then every row again with the focus on the search field

### Requirement: Saving the line-up at a gathering
"Save" and "Cancel" SHALL stand in the bar of the page "Edit line-up" with its region with `role="alert"`. "Save" SHALL take off every member whose tick was cleared and take back every member who was ticked, in one step, and open the overview with "{count} members of the line-up taken out.", in German "{count} Mitwirkende herausgenommen.", as an `Alert` of the kind success with `data-arrival-focus`. "Save" without a change and "Cancel" SHALL open the overview without a notice and change nothing.

#### Scenario: Sectional rehearsal of 18 out of 25
- **WHEN** an organizer clears all ticks, ticks the seven sopranos and chooses "Save"
- **THEN** 18 members are taken out at the gathering, their responses are deleted, no mail is queued and the overview opens with the focus on "18 members of the line-up taken out." and lists 7 rows

#### Scenario: One member
- **WHEN** an organizer clears one tick and chooses "Save"
- **THEN** the overview opens with "One member of the line-up taken out.", in German "Ein Mitwirkender herausgenommen."

#### Scenario: Members taken back
- **WHEN** an organizer clears two ticks, ticks two members who are taken out and chooses "Save"
- **THEN** the overview opens with "2 members of the line-up taken out. 2 are back at this gathering, not notified yet.", in German "2 Mitwirkende herausgenommen. 2 stehen wieder an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: Only taken back
- **WHEN** an organizer ticks one member who is taken out and chooses "Save"
- **THEN** the overview opens with "One is back at this gathering, not notified yet.", in German "Einer steht wieder an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: Save without a change
- **WHEN** an organizer chooses "Save" without a change of a tick
- **THEN** the overview opens without an alert about the line-up

#### Scenario: Cancel
- **WHEN** an organizer clears ticks and chooses "Cancel"
- **THEN** the overview opens and nobody is taken out

### Requirement: Failed save of the line-up at a gathering
A failed save SHALL show the text of `error-unexpected` in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows the text of `error-unexpected`, every tick stays, and ticking a row hides the error

### Requirement: Narrow parts of taking out at a gathering
The section "This gathering", the list "Taken out" and the page "Line-up at this gathering" SHALL hold at 320 px, at 390 px with text at 200 % and in a wide container, in light and dark and with forced colours. A name or title of 100 characters SHALL break and never be cut, and the page SHALL scroll only vertically. The bar SHALL never cover the focused checkbox.

#### Scenario: Long name at enlarged text
- **WHEN** the page "Line-up at this gathering" lists a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible, "Clear all ticks" wraps inside the page and the page has no horizontal scrollbar

#### Scenario: Long name in the list "Taken out"
- **WHEN** the list "Taken out" on the overview holds that member at 320 px
- **THEN** the whole name and "Take back" stay inside the section

## MODIFIED Requirements

### Requirement: Precedence of the link states
The states of the personal link SHALL take precedence in this order: cancelled, `takenOut`, ended, begun, `deadlinePassed`, open.

#### Scenario: Several states apply
- **WHEN** more than one state of the personal link applies
- **THEN** the state that comes first in the order cancelled, `takenOut`, ended, begun, `deadlinePassed`, open takes precedence

#### Scenario: Cancelled after taking out
- **WHEN** Clara was taken off a gathering that is cancelled afterwards and she opens her old link
- **THEN** the page reads "This gathering is cancelled"

### Requirement: Closed link
A link that accepts no response SHALL show a heading and a sentence for its state in the section below the gathering. Cancelled SHALL read "This gathering is cancelled", in German "Dieses Treffen ist abgesagt", and "You need to do nothing more.", in German "Du musst nichts weiter tun.", and name the browser tab "Cancelled: ", in German "Abgesagt: ", with the title. Taken out SHALL read "Nothing more to do for this gathering", in German "Für dieses Treffen ist nichts mehr zu tun", and "If you have questions, speak with the people who plan the gathering.", in German "Hast du Fragen, sprich mit den Leuten, die das Treffen planen.", without a response. Begun and ended SHALL each read their own heading, a sentence and the member's own response, if one is stored.

#### Scenario: Cancelled
- **WHEN** a member opens the link of a cancelled gathering
- **THEN** the section reads "This gathering is cancelled", in German "Dieses Treffen ist abgesagt", and "You need to do nothing more.", in German "Du musst nichts weiter tun.", holds no empty paragraph and the browser tab starts with "Cancelled: ", in German "Abgesagt: "

#### Scenario: Taken out
- **WHEN** a member who was taken off a gathering opens the old link
- **THEN** the section reads "Nothing more to do for this gathering" and "If you have questions, speak with the people who plan the gathering.", holds no response and the browser tab reads the title

#### Scenario: Ended
- **WHEN** a member who accepted without a car opens the link after the last day
- **THEN** the section reads "The gathering is over", in German "Das Treffen ist vorbei", "Your response can no longer change.", in German "Deine Antwort lässt sich nicht mehr ändern.", and "Your response: Yes, without a car", in German "Deine Antwort: Ja, ohne Auto"

#### Scenario: Begun
- **WHEN** a member opens the link on the first day
- **THEN** the section reads "The gathering has begun", in German "Das Treffen hat begonnen", and says to speak with the people who plan the gathering
