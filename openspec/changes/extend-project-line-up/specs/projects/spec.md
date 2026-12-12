## ADDED Requirements

### Requirement: Standing of a member of the line-up
Adunata SHALL count for each member of the line-up the answers at the gatherings of the project that are neither cancelled nor ended and where the member has an invitation, by "yes", "maybe", "no" and "pending". An invitation without a response, also a not notified one, SHALL count as pending. The line-up API SHALL deliver the counts only with a valid organizer session.

#### Scenario: Past and cancelled gatherings are skipped
- **WHEN** a member of the line-up accepted an upcoming gathering, declined a running gathering, accepted a past gathering and accepted a cancelled gathering of the project
- **THEN** the entry of the member in the answer of `GET /api/projects/{id}/line-up` counts 1 accepted, 1 declined, 0 tentative and 0 pending

#### Scenario: Not notified invitation counts as pending
- **WHEN** a member of the line-up stands at two upcoming gatherings of the project, not notified yet
- **THEN** the entry of the member in the answer of `GET /api/projects/{id}/line-up` counts 2 pending and 0 of every other status

#### Scenario: Gathering of another project
- **WHEN** a member of the line-up of Weihnachtsoratorium declined an upcoming gathering that lies only in the project Passion
- **THEN** the entry of the member in the answer of `GET /api/projects/{id}/line-up` for Weihnachtsoratorium counts 0 of every status

#### Scenario: No organizer session
- **WHEN** a request to read the line-up of a project comes without a valid organizer session
- **THEN** Adunata answers with status 401 and reveals no counts

### Requirement: Counts behind each name
Behind each name in the section "Line-up" SHALL stand, muted and as text in the same `li`, the counts of the member in the words of the counts of the gathering list and in the order yes, maybe, no, pending, such as "3 yes, 1 no", in German "3 Ja, 1 Nein". A part with 0 SHALL be left out. A member without such a gathering SHALL show nothing behind the name.

#### Scenario: Parts with 0 are left out
- **WHEN** a member of the line-up counts 3 yes, 0 maybe, 1 no and 0 pending
- **THEN** the entry of the member reads the name followed by "3 yes, 1 no"

#### Scenario: Every part
- **WHEN** a member counts 1 yes, 2 maybe, 1 no and 4 pending
- **THEN** the entry reads the name followed by "1 yes, 2 maybe, 1 no, 4 pending", in German "1 Ja, 2 vielleicht, 1 Nein, 4 offen"

#### Scenario: Member at no such gathering
- **WHEN** a member of the line-up of a project without gatherings is listed
- **THEN** the entry of the member holds only the name

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and a member of the line-up counts 2 yes
- **THEN** the entry of the member in the list without groups reads the name followed by "2 yes"

### Requirement: Folded groups of the section "Line-up"
In a narrow container each group of the section "Line-up" SHALL fold behind a trigger once the line-up has 24 members or more, folded at first. A container SHALL be narrow while the groups stand below each other. Below 24 members, in a wide container and without sections the groups SHALL not fold and SHALL show no trigger. The heading `h2` SHALL name the count in every case. The fold SHALL follow the width of the container while the page is open.

#### Scenario: Narrow container from 24 members on
- **WHEN** the page of a project whose line-up holds 24 members in the sections "Soprano" and "Alto" is shown at 390 px without a remembered choice
- **THEN** the section reads "Line-up (24)" and each group shows only its trigger, folded, without names

#### Scenario: Below 24 members
- **WHEN** the page of a project whose line-up holds 23 members in two sections is shown at 390 px
- **THEN** every group shows its `h3` with name and count and its names, without a trigger

#### Scenario: Wide container
- **WHEN** the page of a project whose line-up holds 60 members in three sections is shown at 1280 px
- **THEN** the groups stand side by side with their names and without a trigger

#### Scenario: Width changes while the page is open
- **WHEN** the page of a project with 60 members in the line-up is shown at 1280 px and the window narrows to 390 px
- **THEN** the groups fold behind their triggers without a reload

#### Scenario: Group without a section
- **WHEN** the line-up holds 30 members, 2 of them without a section, and is shown at 390 px
- **THEN** the group without a section folds like the other groups

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 60 members shown at 390 px
- **THEN** the names stand as one list without a trigger

### Requirement: Trigger of a folded group
The trigger SHALL be a button inside the `h3` of the group with `aria-expanded`. Its text SHALL name section and count, such as "Alto, 6 in the line-up", in German "Alt, 6 Mitwirkende", and "No section, 2 in the line-up", in German "Ohne Register, 2 Mitwirkende", for the group without a section. Pressing it SHALL open or fold the names of its group only.

#### Scenario: Open one group
- **WHEN** an organizer presses the trigger "Alto, 6 in the line-up" in a folded section
- **THEN** the trigger reports `aria-expanded` true, the 6 names of the group show and every other group stays folded

### Requirement: Remembered fold of a group
The device SHALL remember the choice of each group by its section across projects, and only a press on a trigger SHALL store a choice. A remembered choice SHALL win over the rule of 24 members in a narrow container. A blocked or unreadable storage SHALL leave every group folded at first. A storage that refuses to store a choice SHALL leave the choice in force until the page reloads, also on the page of another project. A storage that can no longer be read after a choice was stored SHALL leave that choice in force until the page reloads.

#### Scenario: Remembered choice after a reload
- **WHEN** an organizer opens the group "Alto" in a narrow container and reloads the page
- **THEN** "Alto" stands open and every other group stays folded

#### Scenario: Choice in another project
- **WHEN** an organizer opened the group "Alto" on the page of one project and opens the page of another project with 30 members in the line-up in a narrow container
- **THEN** "Alto" stands open there

#### Scenario: Remembered choice in a wide container
- **WHEN** an organizer folded the group "Alto" in a narrow container and the container turns wide
- **THEN** every group shows its names without a trigger

#### Scenario: Blocked storage
- **WHEN** the browser blocks the storage of the device and an organizer opens a group in a narrow container
- **THEN** the group opens and the page shows no error

#### Scenario: Storage that can no longer be read
- **WHEN** an organizer opens the group "Alto" in a narrow container, the browser then refuses to read the storage of the device and the organizer opens the page of another project with 30 members in the line-up
- **THEN** "Alto" stands open there

#### Scenario: Blocked storage on another project
- **WHEN** the browser blocks the storage of the device, an organizer opens the group "Alto" in a narrow container and then opens the page of another project with 30 members in the line-up
- **THEN** "Alto" stands open there

### Requirement: Preview of joining below the field "Projects"
For a new gathering, and for a gathering without invited members that is not cancelled, a preview SHALL stand below the field "Projects" while at least one active member of a ticked line-up stands at the gathering after saving. It SHALL count each active member of the ticked line-ups once and SHALL be left out while the last day lies before today or a line-up loads or failed to load.

#### Scenario: One ticked project
- **WHEN** an organizer ticks Weihnachtsoratorium, whose line-up holds 25 active members, in the form of a new gathering
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving, not notified yet.", in German "25 Mitwirkende von Weihnachtsoratorium stehen nach dem Speichern an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: One member
- **WHEN** the line-up of the only ticked project holds one active member
- **THEN** the preview reads "One member of the line-up of Weihnachtsoratorium stands at this gathering after saving, not notified yet.", in German "Einer der Mitwirkenden von Weihnachtsoratorium steht nach dem Speichern an diesem Treffen, noch nicht benachrichtigt."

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
- **THEN** the preview reads "40 members of the line-up of Weihnachtsoratorium and Passion stand at this gathering after saving, not notified yet."

#### Scenario: Three ticked projects
- **WHEN** an organizer ticks three projects whose line-ups hold 70 active members, 8 of them in more than one
- **THEN** the preview reads "70 members of the line-up of Weihnachtsoratorium, Passion, and Sommer stand at this gathering after saving, 8 of them are in more than one.", in German "70 Mitwirkende von Weihnachtsoratorium, Passion und Sommer stehen nach dem Speichern an diesem Treffen, 8 davon wirken in mehreren mit."

#### Scenario: Ticked project without a line-up
- **WHEN** an organizer ticks only a project whose line-up holds no active member
- **THEN** the form shows no preview

#### Scenario: One project with and one without a line-up
- **WHEN** an organizer ticks Weihnachtsoratorium with 25 active members and Sommer without a line-up
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving, not notified yet."

#### Scenario: Inactive member in a ticked line-up
- **WHEN** the line-up of the ticked project Weihnachtsoratorium holds 25 active members and one inactive member
- **THEN** the preview reads "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving, not notified yet. One inactive member does not join.", whose second sentence reads in German "Ein inaktives Mitglied kommt nicht dazu."

#### Scenario: Two inactive members in ticked line-ups
- **WHEN** the line-ups of the ticked projects Weihnachtsoratorium and Passion hold 40 active members, none in both, and two inactive members
- **THEN** the preview ends with "2 inactive members do not join.", in German "2 inaktive Mitglieder kommen nicht dazu."

#### Scenario: Past last day
- **WHEN** an organizer ticks Weihnachtsoratorium with 25 active members in the form of a new gathering whose last day was yesterday
- **THEN** the form shows no preview

#### Scenario: Preview matches the notice after saving
- **WHEN** an organizer chooses "Create gathering" on the page of a project whose line-up holds 3 active members, reads the preview and saves the gathering
- **THEN** the preview read "3 members of the line-up of Weihnachtsoratorium stand at this gathering after saving, not notified yet." and the notice on the page of the project says "3 members of the line-up stand at it, not notified yet."

### Requirement: Preview of leaving below the field "Projects"
When an organizer removes the tick of a project the gathering lies in while members are invited to it, the preview SHALL read "All 25 stay at this gathering.", in German "Alle 25 bleiben an diesem Treffen.", counting every invitation of the gathering. Without an invitation leaving SHALL show no preview.

#### Scenario: Leave with invitations
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with 25 invitations
- **THEN** the preview reads "All 25 stay at this gathering."

#### Scenario: Leave with one invitation
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with one invitation
- **THEN** the preview reads "One member stays at this gathering.", in German "Ein Mitglied bleibt an diesem Treffen."

#### Scenario: Leave without invitations
- **WHEN** an organizer removes the tick of a project in the form of a gathering without invitations
- **THEN** the form shows no preview

#### Scenario: Tick set again
- **WHEN** an organizer removes the tick of Weihnachtsoratorium and sets it again
- **THEN** the form shows no preview

### Requirement: Look and announcement of the preview
The preview SHALL be a surface with an edge in the text colour and no alert colour, and it SHALL be no live region. A visually hidden region with `role="status"` SHALL hold only the first sentence of the preview after each change of a tick and SHALL stay empty until the first change. The preview SHALL ask nothing, and saving SHALL stay as it is and send no mail.

#### Scenario: Only the first sentence is spoken
- **WHEN** an organizer ticks a project whose line-up holds 25 active members and one inactive member
- **THEN** the region with `role="status"` holds "25 members of the line-up of Weihnachtsoratorium stand at this gathering after saving, not notified yet." without the sentence about the inactive member, and the preview itself has no `role` and no `aria-live`

#### Scenario: Form opened with a ticked project
- **WHEN** an organizer chooses "Create gathering" on the page of a project with a line-up
- **THEN** the preview shows and the region with `role="status"` is empty

#### Scenario: Preview vanishes
- **WHEN** an organizer removes the only tick that caused a preview
- **THEN** the preview and the region with `role="status"` are empty

#### Scenario: Saving sends no mail
- **WHEN** an organizer saves a new gathering while the preview names 25 members
- **THEN** the gathering has 25 invitations, not notified yet, and the outbox of mails holds no new mail

### Requirement: Sizes of the new parts of the line-up
The counts, the triggers of the groups and the preview SHALL hold at 320 px, at 390 px with text at 200 % and in a wide container, in the light and the dark colour scheme and while the operating system forces its own colours. A name of 100 characters SHALL break and never be cut. The page SHALL scroll only vertically. The edge of the preview SHALL stay visible while the operating system forces its own colours.

#### Scenario: Preview with a long name at enlarged text
- **WHEN** the form of a new gathering shows the preview for a ticked project with a name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Edge of the preview in forced colours
- **WHEN** the operating system forces its own colours and the form shows the preview
- **THEN** the preview has a visible solid edge of 1 px

#### Scenario: Folded groups at 320 px
- **WHEN** the page of a project with 60 members in the line-up, one of them with a last name of 100 characters without spaces, is shown at 320 px and an organizer opens the group of that member
- **THEN** the whole name and its counts are visible and the page has no horizontal scrollbar

## MODIFIED Requirements

### Requirement: Members in the section "Line-up"
The section SHALL list the members in groups by section, in the order of the sections, with "No section ({count})", in German "Ohne Register ({count})", last. Each group SHALL have an `h3` with name and count, such as "Alto (6)", in German "Alt (6)", followed by the names as a `ul`, alphabetical by last name, as plain text. Each name SHALL be followed by its counts as "Counts behind each name" describes. An inactive member SHALL show "Inactive", in German "Inaktiv", after the name and its counts as text. Without any section in the ensemble the names SHALL stand as one list without groups. In a narrow container the groups SHALL fold as "Folded groups of the section "Line-up"" describes.

#### Scenario: Groups by section
- **WHEN** the line-up holds 4 members of the section "Soprano", 6 of the section "Alto" and 2 without a section, and "Soprano" comes before "Alto" in the order of the sections
- **THEN** the section shows "Soprano (4)", "Alto (6)" and "No section (2)" as `h3` in this order, each followed by its names sorted by last name

#### Scenario: Inactive member in a group
- **WHEN** the inactive member Ben Adler is in the line-up and stands at no gathering that is neither cancelled nor ended
- **THEN** his entry reads "Ben Adler" followed by "Inactive"

#### Scenario: Inactive member with counts
- **WHEN** the inactive member Ben Adler is in the line-up and counts 1 yes and 2 pending
- **THEN** his entry reads "Ben Adler", then "1 yes, 2 pending" and then "Inactive"

#### Scenario: Ensemble without sections
- **WHEN** the ensemble has no section and the line-up holds 5 members
- **THEN** the section shows the 5 names as one list without `h3`

#### Scenario: Empty line-up
- **WHEN** an organizer opens the page of a project without members in the line-up
- **THEN** the section reads "Line-up (0)", "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", and offers "Edit line-up"

### Requirement: Size of the section "Line-up"
In a wide container the groups SHALL stand side by side in columns of at least 14 rem until the width ends, and in a narrow container below each other. Without sections the list SHALL stand in columns of at least 14 rem in a wide container and in two columns from 9 rem in a narrow one. A name of 100 characters SHALL break and never be cut. At 320 px and at 390 px with text at 200 % the page SHALL scroll only vertically.

#### Scenario: Sixty members on a narrow screen
- **WHEN** the page of a project with 60 members in the line-up, one of them with a last name of 100 characters without spaces, is shown at 390 px with text at 200 % and an organizer opens the group of that member
- **THEN** the whole name is visible and the page has no horizontal scrollbar

#### Scenario: Groups in a wide container
- **WHEN** the page of a project with three groups is shown at 1280 px
- **THEN** the groups stand side by side
