# Design

## Context

See proposal.md for the motivation. The facts that shape the approach:

- `send` in `server/participation/application/src/projects.rs` stores the line-up, locks and stores the invitations, withdraws every waiting mail of the project to each member and queues the new ones. The invitation to a project and the notification name every gathering of the project that takes members and where the member stands, so only a reminder can drop a gathering.
- `ProjectLink::named`, stored in `participation.project_mail_gatherings`, holds every gathering that any mail of the project ever named. It does not say which mail named it. The outbox holds only finished text, and Delivery knows nothing about its content.
- `write_to_line_up` renews the link and extends `named` before `send` runs. The change of a mail address uses the same two functions, so a fix in them covers it.
- `MailLineUp` is rendered only while it has recipients. A read that leaves none would therefore remove the open dialog together with its error.

## Goals / Non-Goals

**Goals:**

- One rule in the shared path of the server for "Remind line-up", "Send reminder" and the new link after a change of the mail address.
- No text or field that only repeats what the client already knows.

**Non-Goals:**

- Reminders of a single gathering, the dialog of the overview of a gathering and the invitation to a project stay as they are.
- A sent mail is never repeated.
- The recipients and the count of the reminder stay as they are.
- A gathering that left the project is not repeated. "Gatherings a mail of the project names" limits every mail of a project to the gatherings of that project, and the link of the mail opens a page that no longer shows the gathering.

## Decisions

### The member gets the notification again instead of a longer reminder

When the reminder would drop a gathering, the new mail is of the kind `Notification` and names the repeated gatherings and the open ones. The texts of a reminder count "open" gatherings and would be wrong for a begun one, while the notification already has the line "The gathering has begun.". The member has not received the earlier mail, so an invitation is also what the member expects. A reminder with further texts was rejected, because it needs a second set of subject, line and preheader. Leaving the waiting mail in the outbox and sending nothing was rejected, because a gathering that joined the project since would be missing from it, and because the organizer would get a count without a mail.

### The line-up records what the newest mail named

`ProjectLink` gets a second set, the gatherings that the newest mail named, and `participation.project_mail_gatherings` gets `in_newest_mail BOOLEAN NOT NULL` with the default `false`. Each mail of the project replaces this set, repeated gatherings included, so a chain of reminders loses nothing. The migration sets the column to `true` for the rows that exist, because no record says which mail named them. `named` alone was rejected, because it also holds what an older, delivered mail said. Reading the gatherings from the calendar file in the outbox was rejected, because Delivery and Participation would then depend on the text of a mail.

### A failed mail counts like a waiting one

The rule asks whether the newest mail was sent. A failed mail reached nobody either, and the reminder is the way an organizer answers "mail failed". The issue names only the waiting mail. The same comparison covers both, and the member would otherwise stay notified at a gathering that no mail told about.

### The state of the mail is read under its lock

Only the state read after a delivery in flight has ended says whether the mail arrived. `send` therefore locks the waiting messages of every recipient with `hold_waiting`, member by member in ascending order, before it calls `newest` and decides. It does so only when a reminder would drop a gathering for at least one of them, because otherwise nothing depends on that state and the withdrawal takes the same locks in the same order. Rows of line-ups and invitations are locked before that, as the order of locks in section 8 demands. So the invitations are loaded for the open gatherings and for the possible repeats together, and the line-up is stored before the messages are locked and a second time only if a gathering is repeated. The gatherings that the earlier mail named have to be kept before `LineUp::remind` replaces them.

### Texts for begun gatherings live in the letter

`project_letter.rs` decides from the phases of the named gatherings, as `Situation` in `invitation_letter.rs` does for one gathering. The button reuses `invitation-mail-button-begun`. The request, the preheader and the calendar sentence get catalog texts with a selector on the count. The preheader, the sentence before the button and the calendar sentence change along with the request, because each of them asks for an answer too. The button reads "View gathering" for several gatherings too, so there is one label for this case.

### "no link yet" comes from data the client has

The entry of a member already lists every gathering of the project with `notified`, cancelled, ended and taken out ones included. That is the definition of "Member notified in a project", so the client needs no new field. "no link yet", in German "noch kein Link", follows "link works", "link revoked" and "link expired". A text with "notified" was rejected, because the section is about the link and the rows of the gatherings show the rest.

### The dialog outlives its button

`MailLineUp` stays mounted while its dialog is open, also without recipients. It calls a second callback after a failure that is no 404 and does not wait for the read. Waiting was rejected, because a read that gets no answer would hide the error and keep the dialog locked. The names may change a moment after the error appears. The page shares the read with `showSent`, which marks the queries stale and reads the line-up. The send may throw, so it runs through `orFallback` with `noAnswer`. After a failure the dialog without a recipient offers only "Back", because a further send has nobody to reach. Without a failure, as when another organizer notified the line-up and the browser reads it again, the dialog keeps the question and the names of the last read that found a recipient. A send then ends with "Nobody left to notify." or a count of 0, as the capability already describes. Emptying or closing the dialog there was rejected, because neither gives a reason. The focus on the main heading follows "Focus after a question before a mail whose button is gone" of `user-interface`.

### Records and architecture documentation

No decision needs a record in `docs/decisions/`, because sections of `docs/arc42/` hold each subject and no record changes. The affected sections are:

- Section 5, building block view: the line-up also holds which gatherings its newest mail named.
- Section 8, "Concurrency": an action that sends newer mails locks the waiting messages of each member before it reads the state of the newest mail. "Mail delivery": what a reminder of a project repeats from a mail that has not arrived, and why.
- Section 12, glossary: the entries "Notification of a project" and "Reminder".

The texts and the client need no change there.

## Risks / Trade-offs

- [A reminder leaves the same members remindable, so a read after a lost answer cannot show that it went out, and a second send mails them again] → The organizer sees the current recipients. The server withdraws the first mail if it still waits. Telling the two states apart needs a time of the last mail in the line-up, which the issue does not ask for.
- [A mail that waits or failed before the update has no record of what it named, so the first reminder after the update can repeat a gathering that only an older, delivered mail named] → Accepted. The member then reads about a gathering twice instead of never, and the next mail of the project replaces the record.
- [An answered gathering that the waiting mail named is repeated too] → Accepted. The member has not received the mail about it, and an organizer may have saved the answer.

## Migration Plan

The migration only adds a column, `true` for existing rows and `false` as the default of new ones. An older release ignores it, so the migration does not raise the oldest schema version.
