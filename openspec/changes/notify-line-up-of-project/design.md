# Design

## Context

See `proposal.md` for the motivation. The parts exist already in `server/participation/`:

- `remind` in `application/src/projects.rs` locks members, project and gatherings, picks recipients with `LineUp::to_remind` of the domain and hands letters to `send`. `send` stores the new links, notifies the invitations at the named gatherings, withdraws replaced mails and queues the new ones.
- `Letters::project` in `adapters/src/project_letter.rs` writes every mail of a project from a `ProjectMailKind`.
- `line_up_of_project` and `member_of_project` compute `remindable` for the client with the same rule as `remind`.
- `send_new_links` in `application/src/old_address.rs` calls `remind` for a member of the line-up whose mail address changed.

In the client `RemindLineUp.tsx` and `NotifyMembers.tsx` hold nearly the same dialog, and `ProjectLinkSection.tsx` holds "Resend".

## Goals / Non-Goals

**Goals:**

- One rule in the domain separates notification and reminder, and reads and sends both use it.
- The new mail adds no text of its own to the catalogs.

**Non-Goals:**

- A mail about a gathering that joins the project after the first mail. Its members are not notified yet there, and "Notify line-up" on the page of that gathering covers them.
- One mail for several changed gatherings, and the labels of the actions that set the line-up.
- One dialog component for the pages of projects and of gatherings.

## Decisions

### Decisions of the issue

The issue fixes the label and its place of the number, the recipients, the missing button without a recipient, that the mail notifies at every gathering it names, that the reminder leaves these recipients out, that the page of a gathering takes the same label and that the question names the project or the gathering. The specs take them over as they are.

### "Notified in a project" reads the invitations

A member is notified in a project while one invitation at a gathering of the project has the flag `notified`, also at a cancelled or ended gathering and where the member is taken out. The issue says "not notified of any gathering", and such a member did get a mail. The flag is also what the pages show as "not notified yet".

The alternative was the record of the gatherings that a mail of the project named. It misses the invitation mail of a single gathering, so the flag would be needed anyway. With the flag alone, a member whom an earlier mail asked and whose named gatherings were all cancelled before joining gets the invitation instead of the reminder. That mail is correct for this member too.

### The send looks at ended gatherings as well

`remind` loads only the gatherings that have not ended, while the reads load all of them. With the new rule the two would disagree about a member who is notified only at an ended gathering. So the send also reads the standings at the ended gatherings of the project, through `gatherings_of_project_by_first_day`, after it holds the locks. It locks and names only the gatherings that have not ended, as today.

### One domain rule, two recipient lists

`LineUp` gets `to_notify` next to `to_remind`, and both use one private predicate for "notified in this project". A member is therefore never in both lists. `to_notify` takes the gatherings that `takes_members()` accepts and where the member stands. `to_remind` keeps its rule and adds the predicate.

Notification and reminder share the body of `remind` in the application, with the kind as the difference. A second copy of the order of locks was rejected, because the two would drift apart.

### New route and new flag

`POST /api/projects/{id}/notifications` mirrors `POST /api/gatherings/{id}/notifications` and takes the body of the reminder route, so "Resend" can name one member. Both routes share one request type. A parameter on the route of the reminder was rejected, because a stale page could then send a different mail than its button says. With two routes such a request reaches nobody and answers 0.

The reads carry `notifiable` next to `remindable`. The client cannot derive it, because the read of the line-up holds only counts.

### New link after a change of the mail address

`send_new_links` sends one mail per project. Without a change here a member of the line-up who holds a mailed link and is notified nowhere would lose the link and get nothing, because the reminder now leaves this member out. It sends the notification or the reminder, whichever has the member as a recipient. The choice falls before the send, because the notification makes its member a recipient of the reminder, and two calls in a row could queue two mails. It falls for all projects before the first mail goes out, because the mail of one project also notifies the member at a gathering that another project shares.

### Mail from existing texts

`ProjectMailKind` gets a kind for the notification. It takes `project-mail-subject` and the line of the span from the invitation to a project, and `project-mail-reminder-preheader`, `project-mail-reminder-request` and the reply sentences `reminder-mail-reply-*` from the reminder. The subject says "Invitation", because this is the first mail about the project. The request of the reminder already says that the member is in the line-up and says nothing about an earlier mail. New texts were rejected, because they would say the same in other words.

The mail names gatherings without an open answer too, such as a begun one or one with a response that an organizer saved, as every invitation to a project does. The page behind the link shows what can still be answered.

### Place, variant and state of the button

The button stands between "Invite members" and "Remind line-up", because the first mail comes before the reminder. It has the variant `outline`, since "Invite members" is the one primary action of the section. It follows only its recipients, so it is never disabled. A begun gathering counts, as for the same action on the page of a gathering.

### Texts

Both pages share the label `notify-members`, the title `notify-title`, the button `notify-send` and the notice `notify-sent`. Only the sentence of the question differs, because it names the object. The sentence of the project says "one invitation to the whole project", which tells its reach apart from the one of a gathering. It does not mention an old link, because most recipients have none.

### One dialog for both actions of a project

`RemindLineUp.tsx` becomes one component for both actions of the section "Line-up", which takes texts, recipients and the request. A third copy of the dialog was rejected. `NotifyMembers.tsx` stays in its route and changes only through the catalogs. It places the focus differently after a send, and a shared component of both routes would be a rebuild that the issue does not ask for. The sentence of the question breaks long names with `wrap-anywhere`.

### Requirement replaced in `user-interface`

"Overlays within the Content Security Policy" has a scenario whose name quotes the old label. OpenSpec refuses to rename a scenario inside a modified requirement, so "Overlays under the Content Security Policy" replaces it with the same behavior.

The delta of `projects` builds on the texts of the change `give-line-up-actions-one-label`, which is merged and waits for its archive. It has to be archived before this one.

### Architecture documentation and records

- Section 5, "Participation": the interface names use cases to notify.
- Section 8, "Personal links": the paragraph about links to a project names the notification next to the reminder, with what it does to the link.
- Section 12: "Reminder" says that the reminder of a project goes to notified members, "Asked member" says that the first mail makes only a member outside the line-up asked, and a new entry "Notification of a project" explains the mail.

No decision needs a record. The recipients, the route and the mail are behavior of the specs, and the order of locks and the rule about links in section 8 stay as they are.

## Risks / Trade-offs

- [Many existing tests of the reminder use members who were never notified] → They get a notified member first. A test about the behavior of the reminder keeps its assertions.
- [Right after a notification "Remind line-up" offers the same members] → This follows from the rule that a member without a response is a recipient. The dialog asks before a second mail goes out.
- [A member who left the line-up and joined again counts as notified through a cancelled or ended gathering] → Such a member gets the reminder, which names the open gatherings and carries a new link.
- [Two projects share a gathering and only one of them notified its line-up] → A member of both line-ups counts as notified in the other project too, because the issue counts every gathering of the project. "Notify line-up" of the other project leaves this member out, and its reminder with a link to that project goes to the member only while a gathering there waits for a response. The gatherings that lie only in the other project still read "not notified yet", and "Notify line-up" on their pages covers them.
- [Two organizers send at the same time] → The second send waits for the lock on the project, reads the invitations after it and finds nobody.
