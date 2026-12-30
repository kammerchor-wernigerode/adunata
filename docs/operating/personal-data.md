# Personal data

This guide says which personal data Adunata stores, how long the data stays, who receives it and how to answer a request for access or deletion. An operator can write the privacy notice of an instance from it. The setting [`legal.privacy-url`](configuration.md#settings) links that notice on every page and in every mail.

The guide states facts about the software. It is no legal advice and holds no template for a privacy notice.

## Stored data

Adunata stores all of this data in its PostgreSQL database, unless this section names another place. Invitations, links to projects, sign-in links and sessions keep only a hash of their secret. A waiting mail holds the whole link in plain text until it is sent or fails for good, so a [backup](backup.md) of the database taken in that time contains links that can still work.

### Every member

|Kind|Data|
|-|-|
|Member record|First name, last name, mail address, language of mail, whether the member is active, the section if the member has one and the time of creation|
|Invitation to a gathering|The member and the gathering, the time of creation, the hash of the personal link, whether the member was notified and whether the member was taken out of the gathering|
|Response to an invitation|The answer, arrival and departure, beds needed or offered with their number, whether the member comes by car, free seats, whether the member needs a ride, a comment, the time of the last change and whether the member or an organizer made it. Adunata does not store which organizer it was. A new response replaces the old one.|
|Part in a project|Whether the member is shortlisted, asked to join or in the line-up, the hash of the link to the project and its time of creation|
|Stored decline of an asked member|The gathering, a comment and the time of the last change|
|Records behind a link to a project|The gatherings that mails of the project named to the member and the hashes of old links to gatherings that joined the project|
|Change of a gathering that a member has yet to hear|The member, the gathering and the days, times and places of the gathering that the last mail told the member, whether that mail named the days or the places as not fixed yet, and whether a mail about the change waits|
|Waiting mail|Name and address of the recipient, subject, content and the calendar file. The content holds the personal link or the sign-in link.|
|Delivery record of a mail that was sent or failed for good|The member, the invitation or the project if the mail belongs to one, the number of attempts and the times of queueing, of the last planned attempt and of delivery or failure. The record of a sign-in mail also holds the time at which its link expires.|

The comment is free text, so a member can write anything into it. Organizers can also name people in the titles, places and descriptions of gatherings, in the names and descriptions of projects and in the names of sections.

### Organizers in addition

An organizer is a member with more data on top.

|Kind|Data|
|-|-|
|Role|That the member is an organizer|
|Sign-in link|The hash of the link and the times of creation, expiry and use|
|Session|The hash of the session secret and the time of expiry|

The settings `organizer-mail`, `organizer-first-name` and `organizer-last-name` in the table [`bootstrap`](configuration.md#settings) name the first organizer. They live in the configuration of the instance and not in the database.

### Browser

|Place|Data|
|-|-|
|Cookie `__Host-adunata_session`|The secret of the session of an organizer. Members who open a personal link get no cookie. When the public URL starts with `http://`, the cookie is called `adunata_session_` plus the port, such as `adunata_session_8080`.|
|Local storage|The chosen language and, for organizers, view preferences such as the order of the gatherings and which groups are open. When a session has ended or a page needs a sign-in, also the address of the page that opens after the next sign-in. It can hold the number of a member, a section, a gathering, a project or an invitation, but no name.|
|Session storage|For organizers, a marker for each set of invitations to a project that they already sent and, for each selection of members to invite, the identifiers of the ticked members, the text of the search, which can be a name, and the view|
|State of the entries in the browser history|For organizers, the same data of a selection of members to invite, as a step of the invitation started with it. When the browser refuses to write to the session storage, later changes go here too.|
|History of visited pages|For organizers, titles and addresses of pages. The title of the page of a member, of an invitation and of a member in a project holds the name, and the address holds an identifier.|

### Logs

The log of Adunata holds names of actions, their outcomes, technical identifiers and the [numbers of deleted rows](#log-entry-of-a-deletion), but no personal data and no secrets, as the concept of [logging](../arc42/08-cross-cutting-concepts.md#logging) describes. Only [local mode](installation.md#local-mode) writes sign-in links to the log. It is not meant for an instance that people use. The reverse proxy, the mail server and the host keep logs of their own, which can hold network and mail addresses. Adunata does not control them.

## Periods

Once per hour Adunata deletes what has expired. Two settings decide how long data about gatherings and projects stays, [`retention.comment-days`](configuration.md#settings) and [`retention.response-days`](configuration.md#settings). The configuration reference holds their defaults. Both count the days after the last day of a gathering in the time zone of the instance, also when the gathering is cancelled.

|Data|Stays|
|-|-|
|Comments of responses and of stored declines|The days in `retention.comment-days` after the last day of the gathering|
|Invitations, responses and stored declines, the gatherings that mails of a project named, hashes of old links and mails that belong to an invitation, with their delivery records|The days in `retention.response-days` after the last day of the gathering|
|Change of a gathering that a member has yet to hear|Until a mail tells the member the current state or somebody cancels the gathering, and at most as long as the invitations. When the gathering gets the state back that the member heard, the data goes at once, or, while mails about a change of the gathering wait, when that wait ends.|
|Line-up, asked members, shortlist and links of a project and mails that belong to the project, with their delivery records|The days in `retention.response-days` after the last day of the last gathering of the project|
|Name, address, subject, content and calendar file of a mail|Until the mail is sent or fails for good. After a failure Adunata tries again with growing pauses, until the hours in [`mail.retry-hours`](configuration.md#failed-deliveries) have passed since it queued the mail. A sign-in mail fails for good earlier, when its link expires, unless an earlier release queued it [without an expiry](configuration.md#failed-deliveries). Adunata deletes a waiting sign-in mail as soon as the organizer loses the role, becomes inactive or gets a new mail address. A sign-in mail that an earlier release queued without the reference `sign-in/<id>` stays and can still arrive with a link that no longer works. If older mail is due first or Adunata does not run at the end of the wait, all of it stays until Adunata reaches the mail.|
|Sign-in link|It works once within one hour. The hourly run deletes it once it is used or expired.|
|Session and its cookie|14 days after sign-in at most. Signing out ends both. Losing the role or being deactivated ends the session.|
|Address of the page that opens after the next sign-in, in the local storage of the browser|Until the next sign-in in that browser opens the page or the organizer signs out. After a sign-out, another tab that is still open stores the address of its page again once it learns that the session has ended, and so does going back to a page that needs a sign-in. The next person who signs in in that browser then lands on that page. When nobody signs in again, it stays until the person clears the local storage.|
|Everything else in the local storage of the browser|Until the person clears it|
|Selections of members to invite in the session storage of the browser|Until the organizer signs out in the same tab, a page in that tab learns that the session has ended or the tab closes. Signing out in one tab leaves the selections in other open tabs. They stay there until a page in that tab learns that the session has ended. If somebody signs in again before that, they stay until the end of the new session. A browser that restores closed tabs or its last session can bring back a selection that was still stored.|
|Markers for sent invitations in the session storage of the browser and state of the entries in its history|Until the tab closes. A browser that restores closed tabs or its last session can bring both back.|
|History of visited pages in the browser|Until the person clears it or the browser removes it|

A change of the mail address of a member ends the links to gatherings and projects that went to the old address and every unused sign-in link. A link to a gathering or a project whose own mail still waits stays, because that mail goes to the new address. There is one exception for a project. If an old link to one of its gatherings ends and the organizer chooses to send new links, a new mail of the project replaces the waiting one and its link, as long as Adunata can still send such a mail. An unused sign-in link ends even if its mail still waits, and Adunata deletes that mail with it, unless an earlier release queued it. The sessions of an organizer stay.

"Stop asking" and "Remove from the line-up" end the link of a member to a project. A record that ties the member to the project stays without a working link until the period of the project ends or somebody deletes the project or the member.

### Effect of `never`

With `comment-days` set to `never`, a comment stays as long as its response or stored decline and goes with it after `response-days`. With `response-days` set to `never`, no period ends the data in the second, third and fourth row of the table. It then stays at the longest until somebody deletes what it belongs to:

- Invitations and responses and the mails that belong to an invitation go with the gathering or the member. Deleting a project keeps them.
- Stored declines, the gatherings that mails of a project named and hashes of old links go with the gathering, the project or the member.
- A change that a member has yet to hear goes with the gathering or the member, or earlier, once a mail told it or the gathering is cancelled. When the gathering has the state back that the member heard, it goes too, at the latest when no mail about a change of the gathering waits any more.
- The line-up, the asked members, the shortlist, the links of a project and the mails that belong to the project go with the project or the member. Deleting a gathering keeps them.

Comments still go after `comment-days` then.

### Log entry of a deletion

After each run that deleted something, Adunata writes one entry with the message `expired data deleted` to its log. Its fields hold the number of rows that the run deleted or cleared:

|Field|Counts|
|-|-|
|`sessions`|Ended sessions|
|`sign_in_links`|Used or expired sign-in links|
|`comments`|Comments that the run cleared from responses and stored declines that stay|
|`invitations_and_responses`|Invitations, responses, stored declines, gatherings that mails of a project named and hashes of old links|
|`pending_changes`|Changes that a member has yet to hear, and one more for each gathering with a mail about a change that still waited|
|`line_ups_and_links`|Members in line-ups, members on shortlists and links of members to a project, also of asked members, with the records that still belonged to such a link|
|`mails`|Mails that belong to an invitation or a project, waiting or with only their delivery record|

The numbers count rows and not members. An invitation with a response counts as 2. A comment that goes together with its response does not count on its own.

A run that found nothing to delete leaves no entry. If a part of the run fails, the log holds an error, and the entry leaves out the fields of that part. The fields `sessions` and `sign_in_links` form one part and the other five form the other. If nothing was deleted in the part that succeeded, there is no entry either.

### After a return to an older release

A newer release can store data that the older one does not know. If you [return to the older release](installation.md#return-to-an-older-release), it deletes this data together with the member, the gathering or the project that the data belongs to. Two exceptions apply. If the newer release refuses the deletion because of the data, the older one refuses it too. A waiting mail of a kind that the older release does not know stays and is still sent. It does not delete the data when its period ends. The data then stays until the newer release starts again, which deletes it in its next hourly run.

An older release that does not know the expiry of a sign-in mail keeps the content of that mail [as long as that of any other mail](configuration.md#failed-deliveries).

### Data that a newer release no longer uses

When a release stops using a kind of data, the data stays in the database until the next minor release removes it, so that you can return to the older release. It goes earlier with the member, the gathering or the project that it belongs to. It does not expire meanwhile. To remove it, update to the next minor release. A release can also delete such data during the update, if it must not stay that long. The older release then finds none after a return.

### Data that never expires by itself

This data stays until somebody deletes it, whatever the settings say:

- the member record, also of an inactive member
- the role of an organizer
- gatherings, projects and sections with their free text
- the line-up, the asked members, the shortlist, the links and the mails of a project without a gathering, with their delivery records
- delivery records that belong to neither an invitation nor a project, which go only with the member. These are the records of sign-in mails, of cancellation mails for a deleted gathering, of mails about a changed gathering that carry no personal link and of cancellation mails to members who knew the gathering only from a mail of a project.

The concept of [retention](../arc42/08-cross-cutting-concepts.md#retention-of-personal-data) describes how the periods work inside Adunata.

## Recipients

|Recipient|Data|
|-|-|
|The configured mail server and through it the mail provider of the recipient|Name and address of the recipient, subject, content with the personal link or the sign-in link and the calendar file of each mail|
|Whoever runs the host, the database, the reverse proxy or the backups|Possibly all stored data and all traffic, depending on their access|
|Organizers|The records of all members and all invitations, responses, comments, line-ups, shortlists and stored declines. They can download the responses to a gathering as a CSV file with name, section, status, arrival, departure, beds, seats and comment and the data of one member as a JSON file.|
|Members with a personal link to a gathering|The names of those who answered yes or maybe and only the number of those who declined or have not answered, until the gathering ends or is cancelled|
|Members in the line-up of a project|The same for each gathering that the link to the project shows them|
|Asked members of a project|No names of other members and no numbers|
|Anyone with a link to the instance|The address in [`contact.mail`](configuration.md#settings) if it is set, because the page of an invalid link shows it|

When the public URL starts with `http://`, whoever is on the way between browser and Adunata can read all traffic. [HTTPS](installation.md#http-instead-of-https) prevents that. Whether an instance uses it is part of the decision of the operator about the protection of the data.

No member without the role of an organizer sees the mail address, section, arrival, departure, beds, car, ride or comment of another member. A personal link works without a password, so whoever has it sees and changes what the member can.

Adunata sends data to no other party. The server connects only to the database and the mail server. The pages load fonts and all other files from the instance itself. With [mail confinement](installation.md#mail-confinement) on a test instance, every mail goes to one mailbox instead of its recipient.

## Answer a request for access

An organizer downloads the data that Adunata stores about a member as one JSON file.

1. Open "Members" and search by name or mail address. Open the member.
2. Choose "Download JSON" under "Export data". This also works for an inactive member.
3. Read the file before you hand it out. Its free text can name other people. This text is the comments of the person, the titles of gatherings, the names of projects, the name of the section, the places in `changesToHear` and the subject and the calendar file of each waiting mail. The calendar file holds the places and the description of the gathering.
4. Search the free text that the file does not hold, as [below](#search-the-free-text), and add what you find about the person.
5. Check the places that the export does not reach.

Times of arrival and departure in the file are the times on the wall at the place of the gathering, without a time zone. The start and the end in `changesToHear` are times on the wall in the time zone next to them. All other times are in UTC.

The file leaves out this data:

- hashes of links and sessions. The file only says that a link or a session is stored and holds the times that Adunata keeps about it.
- the content of a waiting mail, because it can hold a link that still works. The file holds the recipient, the subject and the calendar file of that mail.
- free text outside the data of the member that names the person. The file says nothing about it.

The export does not reach these places, so check them yourself:

- the settings in the table [`bootstrap`](configuration.md#settings) and the settings [`contact.mail`](configuration.md#settings) and [`mail.sender`](configuration.md#settings), which can name the person
- the [browsers](#browser) of the organizers, which can keep the name as a search text, the identifier of the person in a selection of members to invite and both in the titles and addresses of visited pages, and the browser of the person, who can look there
- the [logs](#logs) of the reverse proxy, the mail server and the host
- [backups](backup.md) of the database
- files that organizers downloaded and mail that was already delivered

Article 15 of the GDPR also asks for the purposes, the recipients and the periods. The sections [Recipients](#recipients) and [Periods](#periods) hold the last two. The ensemble names the purposes itself.

An operator without the role asks an organizer or gets the role with the [command `grant-organizer`](installation.md#recover-organizer-access).

The command has a lasting effect. It makes the member with the given address an active organizer who can read the data of all members, and it creates a member record with the given name and address if no member has the address. Nothing takes the role back by itself. Undo this once the request is answered. Open the member under "Members" and untick "Organizer", and also "Active" if the member was inactive before. If the command created the member, choose "Delete member" instead. Adunata refuses each of these steps for the only active organizer.

### Search the free text

No search of Adunata finds a name in free text, so look at each page:

1. Open "Gatherings" and then each gathering, also the past ones. Read the title, the places, the description and the comments of the other members.
2. Choose the order "By project" under "Gatherings", because only this order links the projects. Open each project, also the past ones. Read the name and the description. Open each member under "Asked" and read the comments of the stored declines.
3. Open "Sections" under "Settings" and read the names.

## Answer a request for deletion

1. Open "Members", search for the person and open the member.
2. Choose "Delete member" and confirm. This cannot be undone.

Adunata then deletes the member record with the role, the sessions and the sign-in links, all invitations and responses, the places in line-ups and on shortlists, the state as an asked member with the stored declines, the links to projects, the changes of gatherings that the member has yet to hear, waiting mail and all delivery records.

Adunata refuses to delete the only active organizer. Give another active member the role first.

Deactivating is no deletion. For an organizer, untick "Organizer" together with "Active". Adunata then keeps all data of the member and ends only the role of an organizer with its sessions, its sign-in links and the sign-in mail that still waits, unless an earlier release queued that mail.

This data stays after a deletion, so check each place yourself:

- free text that names the person in gatherings, projects, sections and comments of other members, which you [search by hand](#search-the-free-text)
- CSV files and exported JSON files that organizers downloaded
- the [browsers](#browser) of the organizers. The history of visited pages can keep the name in titles and the identifier of the member in addresses. The session storage and the state of the entries in the history can keep the name as a search text and the identifier in a selection of members to invite. The section [Periods](#periods) says how long each of them stays, so clear the history and close the tab.
- mail that was already delivered
- [backups](backup.md) of the database, which bring the member back when you restore one
- the [old database](backup.md#5-finish-the-restore) that a restore keeps under another name until you delete it
- logs of the reverse proxy, the mail server and the host
- the settings in the table [`bootstrap`](configuration.md#settings) if they name the person. If the instance has no active organizer at start-up, Adunata creates the member again from them.
- the settings [`contact.mail`](configuration.md#settings) and [`mail.sender`](configuration.md#settings) if they name the person. An organizer changes `contact.mail` on the page "Settings", unless the environment or the configuration file sets it. The page of an invalid link keeps showing the first and every mail keeps carrying the second until you change them.
