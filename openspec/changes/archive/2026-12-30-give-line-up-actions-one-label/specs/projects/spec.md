## ADDED Requirements

### Requirement: Link and asked state of a member taken out of the line-up
In the same transaction the member SHALL stop being asked and the link of the member to the project SHALL stop working, so adding the member again later does not make the old link work.

#### Scenario: Link stops working on the page of the member
- **WHEN** Clara joined the line-up through her link to the project and an organizer takes her out on her page
- **THEN** her link opens the page of an invalid link and the outbox of mails holds no new mail

#### Scenario: Link stops working through "Set line-up"
- **WHEN** Clara joined the line-up through her link, an organizer takes her out through "Set line-up" and later adds her again by hand
- **THEN** her old link opens the page of an invalid link and Clara is not asked

## RENAMED Requirements

- FROM: `### Requirement: Page "Edit line-up"`
- TO: `### Requirement: Page "Set line-up"`

- FROM: `### Requirement: Parts of the page "Edit line-up"`
- TO: `### Requirement: Parts of the page "Set line-up"`

- FROM: `### Requirement: Rows of the page "Edit line-up"`
- TO: `### Requirement: Rows of the page "Set line-up"`

- FROM: `### Requirement: Rows of the line-up on the page "Edit line-up"`
- TO: `### Requirement: Rows of the line-up on the page "Set line-up"`

- FROM: `### Requirement: Count of lapsing acceptances on the page "Edit line-up"`
- TO: `### Requirement: Count of lapsing acceptances on the page "Set line-up"`

- FROM: `### Requirement: View "Line-up" on the page "Edit line-up"`
- TO: `### Requirement: View "Line-up" on the page "Set line-up"`

- FROM: `### Requirement: Status line of the page "Edit line-up"`
- TO: `### Requirement: Status line of the page "Set line-up"`

- FROM: `### Requirement: Lapsing acceptances in the status line of the page "Edit line-up"`
- TO: `### Requirement: Lapsing acceptances in the status line of the page "Set line-up"`

- FROM: `### Requirement: Announcement of the status line of the page "Edit line-up"`
- TO: `### Requirement: Announcement of the status line of the page "Set line-up"`

- FROM: `### Requirement: Search on the page "Edit line-up"`
- TO: `### Requirement: Search on the page "Set line-up"`

- FROM: `### Requirement: Bar of the page "Edit line-up"`
- TO: `### Requirement: Bar of the page "Set line-up"`

- FROM: `### Requirement: Origin of the page "Edit line-up"`
- TO: `### Requirement: Origin of the page "Set line-up"`

- FROM: `### Requirement: Narrow page "Edit line-up"`
- TO: `### Requirement: Narrow page "Set line-up"`

- FROM: `### Requirement: Ending links in the status line of the page "Edit line-up"`
- TO: `### Requirement: Ending links in the status line of the page "Set line-up"`

## MODIFIED Requirements

### Requirement: Section "Line-up" on the page of a project
Below the section "Gatherings" the page of a project SHALL show the section "Line-up". Its heading SHALL be an `h2` with the count, "Line-up (25)", in German "Mitwirkende (25)", counting inactive members. Below the heading, muted and only while the line-up has an inactive member, the section SHALL read "one of them inactive", in German "davon eines inaktiv", or "2 of them inactive", in German "davon 2 inaktiv".

#### Scenario: Count with inactive members
- **WHEN** an organizer opens the page of a project whose line-up holds 25 members, 2 of them inactive
- **THEN** the section reads "Line-up (25)" as `h2`, "2 of them inactive" muted below it and offers "Invite members" and then "Set line-up"

#### Scenario: One inactive member
- **WHEN** the line-up holds 5 members and one of them is inactive
- **THEN** the line below the heading reads "one of them inactive"

#### Scenario: No inactive member
- **WHEN** every member of the line-up is active
- **THEN** the section shows no line about inactive members

### Requirement: Actions of the section "Line-up"
After its heading and the line about inactive members the section "Line-up" SHALL show its actions. First SHALL stand "Invite members", in German "Mitglieder einladen", with the primary variant as "Action "Invite members" in the section "Line-up"" describes. Last SHALL stand "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, which opens the page "Set line-up".

#### Scenario: Order of the actions
- **WHEN** an organizer opens the page of a project without a recipient of the reminder
- **THEN** the section "Line-up" offers "Invite members" with the primary variant and then "Set line-up" with the variant `outline`, which opens the page "Set line-up"

### Requirement: Place of "Remind line-up" among the actions of the section "Line-up"
While the project has a recipient of the reminder, "Remind line-up ({count})" SHALL stand between "Invite members" and "Set line-up" with the variant `outline`, as "Action "Remind line-up" in the section "Line-up"" describes.

#### Scenario: Order with a recipient of the reminder
- **WHEN** an organizer opens the page of a project with 3 recipients of the reminder
- **THEN** the section "Line-up" offers "Invite members", "Remind line-up (3)" and "Set line-up" in this order

### Requirement: Members in the section "Line-up"
The section SHALL list the members in groups by section, in the order of the sections, with "No section ({count})", in German "Ohne Register ({count})", last. Each group SHALL have an `h3` with name and count, such as "Alto (6)", in German "Alt (6)", followed by the names as a `ul`, alphabetical by last name. Without any section in the ensemble the names SHALL stand as one list without groups.

#### Scenario: Groups by section
- **WHEN** the line-up holds 4 members of the section "Soprano", 6 of the section "Alto" and 2 without a section, and "Soprano" comes before "Alto" in the order of the sections
- **THEN** the section shows "Soprano (4)", "Alto (6)" and "No section (2)" as `h3` in this order, each followed by its names sorted by last name

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 5 members
- **THEN** the section shows the 5 names as one list without `h3`

#### Scenario: Empty line-up
- **WHEN** an organizer opens the page of a project without members in the line-up
- **THEN** the section reads "Line-up (0)", "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", and offers "Set line-up"

### Requirement: Page "Set line-up"
The page SHALL live at `/projects/<id>/line-up` in the whole frame. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende von {name}". A deleted or unknown project SHALL redirect to the gathering list, and a failed load SHALL show the error of the route.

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

### Requirement: Parts of the page "Set line-up"
From top the page SHALL show a `fieldset` with the `legend` "Line-up", in German "Mitwirkende", the search field with the accessible name "Search members by name", in German "Mitglieder nach Namen suchen", and the placeholder "Search name", in German "Name suchen", the choice group "Show", in German "Anzeigen", with "All", in German "Alle", and "Line-up", in German "Mitwirkende", the status line, the rows and the bar with "Save" and "Cancel".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page "Set line-up"
- **THEN** the `legend` "Line-up", the search field "Search members by name" with the placeholder "Search name", the choice group "Show", the status line, the rows and the bar follow each other in this order

### Requirement: Rows of the page "Set line-up"
The page SHALL list every active member and every inactive member of the line-up, alphabetical by last name. Every row SHALL have a checkbox whose `label` holds the name in the weight 500 and, muted, the section. A member of the line-up SHALL be ticked when the page opens, and every other member SHALL not. A member who is not in the line-up SHALL show, to the right and muted, "joins", in German "kommt dazu", once ticked.

#### Scenario: Rows of members in and outside the line-up
- **WHEN** an organizer opens the page of a project whose line-up holds Clara, while Ben is active and outside the line-up and Dora is inactive and outside the line-up
- **THEN** the row of Clara has a ticked checkbox and reads "in the line-up", the row of Ben has an unticked checkbox and Dora has no row

#### Scenario: Ticked row
- **WHEN** an organizer ticks Ben
- **THEN** his row shows "joins"

#### Scenario: Weight of the names
- **WHEN** an organizer opens the page "Set line-up"
- **THEN** the name in each row has the weight 500

### Requirement: Rows of the line-up on the page "Set line-up"
The row of a member in the line-up SHALL show, to the right and muted, "in the line-up", in German "wirkt mit", and "Inactive" when the member is inactive, while its checkbox is ticked. Once its tick is cleared, it SHALL show "is removed", in German "wird herausgenommen", or with acceptances that lapse "is removed, 3 acceptances lapse", in German "wird herausgenommen, 3 Zusagen verfallen", or "is removed, one acceptance lapses", in German "wird herausgenommen, eine Zusage verfällt".

#### Scenario: Inactive member of the line-up
- **WHEN** the inactive member Erik is in the line-up
- **THEN** his row has a ticked checkbox and shows "in the line-up" and "Inactive"

#### Scenario: Cleared tick without acceptances
- **WHEN** an organizer clears the tick of Erik, who has no accepted or tentative response at a gathering of the project that is neither cancelled nor ended
- **THEN** his row shows "is removed"

### Requirement: Count of lapsing acceptances on the page "Set line-up"
The acceptances SHALL count as on the page of one member in a project.

#### Scenario: Cleared tick with acceptances
- **WHEN** Clara accepted three gatherings of the project that are neither cancelled nor ended and an organizer clears her tick
- **THEN** her row shows "is removed, 3 acceptances lapse"

### Requirement: View "Line-up" on the page "Set line-up"
The view "Line-up" of the choice "Show" SHALL list the members of the line-up and the members ticked when the view was chosen.

#### Scenario: View "Line-up"
- **WHEN** an organizer ticks Ben and chooses "Line-up" under "Show"
- **THEN** the rows show the members of the line-up and Ben

### Requirement: Status line of the page "Set line-up"
The status line SHALL name the members in the line-up, the members listed, the members ticked to join and the members whose tick was cleared, such as "25 of 58 in the line-up, 2 join, one is removed", in German "25 von 58 wirken mit, 2 kommen dazu, einer wird herausgenommen", with "one joins", in German "einer kommt dazu", and "3 are removed", in German "3 werden herausgenommen". A part with 0 SHALL be left out.

#### Scenario: Two ticks
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows
- **THEN** the status line reads "25 of 58 in the line-up, 2 join"

#### Scenario: One tick
- **WHEN** an organizer ticks one row
- **THEN** the status line ends with "one joins"

#### Scenario: Joins and removals
- **WHEN** the line-up holds 25 of 58 listed members and an organizer ticks two rows and clears the tick of one member without acceptances
- **THEN** the status line reads "25 of 58 in the line-up, 2 join, one is removed"

### Requirement: Lapsing acceptances in the status line of the page "Set line-up"
While a removal makes acceptances lapse, the status line SHALL go on with "3 acceptances lapse", in German "3 Zusagen verfallen", or "one acceptance lapses", in German "eine Zusage verfällt".

#### Scenario: Removals with acceptances
- **WHEN** an organizer clears the ticks of three members of the line-up who hold 4 acceptances at gatherings of the project that are neither cancelled nor ended
- **THEN** the status line reads "25 of 58 in the line-up, 3 are removed, 4 acceptances lapse"

### Requirement: Announcement of the status line of the page "Set line-up"
The visible line SHALL change at once, and a separate region with `role="status"` SHALL speak it once it has not changed for 500 ms.

#### Scenario: Delayed announcement
- **WHEN** an organizer ticks three rows within 300 ms
- **THEN** the region with `role="status"` speaks only the line with three ticks, 500 ms after the last tick

### Requirement: Search on the page "Set line-up"
The search SHALL filter the rows by name. A search without a match SHALL show "No member matches the search.", in German "Kein Mitglied passt auf die Suche.", and "Reset search", in German "Suche zurücksetzen". "Reset search" SHALL empty the search and move the focus to the search field.

#### Scenario: Search finds a member
- **WHEN** an organizer enters "Grün" in the search
- **THEN** only the rows whose name contains "Grün" stand

#### Scenario: Search without a match
- **WHEN** an organizer enters a name that no listed member has and then chooses "Reset search"
- **THEN** the page first shows "No member matches the search." with "Reset search", then every row again with the focus on the search field

### Requirement: Bar of the page "Set line-up"
A bar at the bottom edge SHALL hold "Save", in German "Speichern", as `primary` and "Cancel", in German "Abbrechen", with a region with `role="alert"` above the buttons. The bar SHALL stick to the bottom of the window and SHALL not stick below a card width of 14 rem or in a window lower than 30rem. It SHALL never cover the focused checkbox, also with an error in it, because the bottom scroll padding of the page follows its height.

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row while the region of the bar shows an error
- **THEN** the checkbox stands fully above the bar

### Requirement: Origin of the page "Set line-up"
The page SHALL know whether it was opened from the page of the project or from the overview of a gathering of the project, and "Save" and "Cancel" SHALL return there. "Cancel" SHALL change nothing.

#### Scenario: Cancel returns to the page of the project
- **WHEN** an organizer opened the page from the page of the project, ticks a row and chooses "Cancel"
- **THEN** the page of the project opens and the line-up is unchanged

#### Scenario: Cancel returns to the overview
- **WHEN** an organizer opened the page from the overview of a gathering and chooses "Cancel"
- **THEN** the overview of that gathering opens and the line-up is unchanged

### Requirement: Sentence about the whole project
Opened from the overview of a gathering, the page "Set line-up" SHALL show below the `h1`, muted, "Whoever you add takes part in the whole project and stands at its 3 gatherings.", in German "Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinen 3 Treffen.", counting the gatherings of the project that are neither past nor cancelled. Opened from the page of the project, it SHALL show no such sentence.

#### Scenario: Sentence for several gatherings
- **WHEN** an organizer opens the page from the overview of a gathering of a project with 3 gatherings that are neither past nor cancelled and one past gathering
- **THEN** the page reads "Whoever you add takes part in the whole project and stands at its 3 gatherings." below the `h1`

#### Scenario: Sentence for one gathering
- **WHEN** an organizer opens the page from the overview of the only gathering of a project that is neither past nor cancelled
- **THEN** the page reads "Whoever you add takes part in the whole project and stands at its one gathering.", in German "Wer dazukommt, wirkt im ganzen Projekt mit und steht an seinem einen Treffen."

#### Scenario: No sentence from the page of the project
- **WHEN** an organizer opens the page from the page of the project
- **THEN** the page shows no sentence below the `h1`

### Requirement: Alert after saving the line-up
The alert SHALL read "Line-up saved. 2 joined and are not notified yet.", in German "Mitwirkende gespeichert. 2 kommen dazu und sind noch nicht benachrichtigt.", where the count is the added members who gained an invitation that is not notified, at one gathering or more, or "Line-up saved.", in German "Mitwirkende gespeichert.", without such a member. A member whose new invitations a mail of a project all notified SHALL not count.

#### Scenario: Save from the page of the project
- **WHEN** an organizer opened the page from the page of a project with an upcoming gathering, ticks two members and chooses "Save"
- **THEN** both members are in the line-up and at the gathering, not notified yet, and the page of the project opens with the focus on "Line-up saved. 2 joined and are not notified yet."

#### Scenario: Save without a gathering that gains a member
- **WHEN** an organizer adds a member to the line-up of a project without gatherings
- **THEN** the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save of members whom a mail notified everywhere
- **WHEN** a mail of Weihnachtsoratorium named its gatherings "Probe" and "Konzert" to Mia and Ben, who are not in the line-up, and an organizer ticks both on the page "Set line-up" opened from the page of the project and chooses "Save"
- **THEN** both are notified at "Probe" and "Konzert", the answer of `POST /api/projects/{id}/line-up` holds the count 0 and the page of the project opens with the focus on "Line-up saved."

#### Scenario: Save of a member whom a mail notified at only some gatherings
- **WHEN** a mail of Weihnachtsoratorium named "Probe" to Mia, "Generalprobe" then joined the project, and an organizer adds Mia and Ben to the line-up
- **THEN** Mia is notified at "Probe" and not notified at "Generalprobe", and the page opens with the focus on "Line-up saved. 2 joined and are not notified yet."

### Requirement: Narrow page "Set line-up"
A name of 100 characters on the page "Set line-up" SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the page lists a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

### Requirement: Taking a member out of the line-up
When an organizer takes a member out of the line-up of a project, alone on the page of the member or through "Set line-up", the member SHALL leave the line-up and SHALL be taken out at every gathering of the project that has not ended, cancelled ones included, and the responses there SHALL be deleted. A gathering that has ended SHALL keep the member and the response.

#### Scenario: Gatherings that have not ended
- **WHEN** Clara accepted an upcoming gathering and a running gathering of the project Weihnachtsoratorium and an organizer takes her out of its line-up
- **THEN** Clara is no longer in the line-up, is taken out at both gatherings, both responses are deleted and the outbox of mails holds no new mail

#### Scenario: Ended gathering is a record
- **WHEN** Clara accepted a gathering of the project that has ended and an organizer takes her out of the line-up
- **THEN** Clara still stands at the ended gathering with her acceptance

#### Scenario: Member outside the line-up
- **WHEN** an organizer asks to take out a member who is not in the line-up of the project
- **THEN** Adunata changes nothing

### Requirement: Ending links in the status line of the page "Set line-up"
While members whose link to the project is `active` are ticked for removal, the status line SHALL end with "{count} links to the project stop working", in German "{count} Links zum Projekt gelten nicht mehr", or "one link to the project stops working", in German "ein Link zum Projekt gilt nicht mehr". Without such a member the part SHALL be left out.

#### Scenario: Removals with links and acceptances
- **WHEN** an organizer clears the ticks of three members of the line-up who hold 4 acceptances at gatherings of the project that are neither cancelled nor ended, and two of them have a working link to the project
- **THEN** the status line reads "25 of 58 in the line-up, 3 are removed, 4 acceptances lapse, 2 links to the project stop working"

#### Scenario: One link
- **WHEN** an organizer clears the tick of one member of the line-up without acceptances whose link to the project works
- **THEN** the status line reads "25 of 58 in the line-up, one is removed, one link to the project stops working"

#### Scenario: Revoked link does not count
- **WHEN** an organizer clears the tick of one member of the line-up without acceptances whose link to the project was revoked
- **THEN** the status line reads "25 of 58 in the line-up, one is removed"

#### Scenario: Announcement
- **WHEN** an organizer clears the tick of one member of the line-up whose link works and waits 500 ms
- **THEN** the region with `role="status"` speaks the line ending with "one link to the project stops working"

## REMOVED Requirements

### Requirement: Link and asking of a member taken out of the line-up
**Reason**: The name of one of its scenarios quotes the old label "Edit line-up", and a modified requirement keeps the names of its scenarios.
**Migration**: "Link and asked state of a member taken out of the line-up" holds the same behavior.
