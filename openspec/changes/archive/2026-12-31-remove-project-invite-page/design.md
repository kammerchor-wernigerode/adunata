# Design

## Context

See `proposal.md` for the motivation and the specs for the behavior. These facts of the code shape the approach:

- `ProjectLineUp.tsx` holds the button "Invite members" with its disabled form. `ProjectAsked.tsx` links "Invite again" to the page and hands the ticks over in the state of the history.
- `MailDialog.tsx` serves "Notify line-up", "Remind line-up" and "Send invitations". It holds title, text, names, error, buttons, focus and the send. `ProjectShortlist.tsx` renders it outside the box, with the recipients from the moment it opened.
- `ProjectAsked.tsx` returns nothing without an asked member and another section after a failed load. A dialog inside its list would go with the list.
- `showSent` and `readAgain` in the page of a project already reload the data, wait for the named lists and show the notice with the focus.
- `POST /api/projects/{id}/invitations` takes `memberIds`, sends the mail "Invite again" to asked members and skips inactive members, members of the line-up and members who are taken off every gathering.
- `client/src/participation/invite/` also serves the page of a gathering and the page "Shortlist members".

## Goals / Non-Goals

**Goals:**

- The dialog reuses the parts that the other mails of the project use, so that focus, closing, error and notice behave alike.
- No code stays that only the removed page used.

**Non-Goals:**

- A change of the server.
- A rework of the page of a gathering. It keeps its behavior and loses only the switches for projects.

## Decisions

### Decisions of the issue

These are settled and the specs carry them: one way to invite, the old address leads to the page of the project, the choice of single members with all ticked at first, no send without a tick, a list that scrolls inside the dialog, a failed send that changes nothing and keeps the dialog with its ticks and its error, a new read after a lost answer, the existing notice, and the unchanged "Stop asking", "Invite again" for one member and page of a gathering.

No record. The specs hold these rules of the interface, and no section of the architecture depends on them.

### The dialog of the other mails with a list of checkboxes

`MailDialog.tsx` takes the list with checkboxes in place of the names and learns when its button to send is disabled. The other three uses keep their behavior. A dialog of its own was rejected, because it would copy the rules for focus, closing and errors.

The ticks live in the component of the section "Asked", which renders the dialog beside the section in every state, also when the section itself is missing. So a new read of the page neither closes the dialog nor changes its ticks.

### Members fixed when the dialog opens

The list stays the one the dialog opened with, as in "Send invitations?". The request then names whom the organizer saw. Following the new read was rejected, because rows would move under the pointer and a mail cannot be called back. Each opening starts with every tick, because the issue asks for all ticked at first and the dialog is no draft.

### The number while nobody is ticked

The text says "0 members receive", because the issue lets the number follow the ticks. A sentence of its own was rejected. The disabled button already says that nothing goes out.

### A notice of its own when nobody was invited

The server can skip every ticked member, for example when the only one joined the line-up meanwhile. `invitations-sent` then says "Nobody new to invite.", which fits new invitations and does not tell that no mail went out. So the dialog shows "No invitation went out." for the count 0. The shortlist keeps `invitations-sent`.

### Checkboxes locked during the send

The checkboxes are disabled while the send runs, so that the ticks beside an error are those of the failed request.

### One send per project at a time

The state of the send belongs to the project and not to the open page, as the removed page kept it. So "Invite again" in the section stays locked when an organizer leaves the page during the send and comes back. A second send would mail the same members again and end the links of the first mail.

### Room for the list

Only the list scrolls. It gives way first, and title, text and buttons keep their height. It keeps a small least height. When text and buttons then leave too little room, for example at 390 px with text at 200 %, the whole dialog scrolls as `DialogContent` does today. The list needs room at its edges, because a scrolling box cuts the focus mark and the enlarged press area of a checkbox.

### Old address as a redirect without a check

The route `/projects/$projectId/invite` stays as a redirect that drops the search and replaces its entry. It loads nothing itself. The page of the project then says whether the project exists. Dropping the route was rejected, because the issue asks for the redirect and stored addresses, such as the one that opens after the next sign-in, can name it.

The test in `Breadcrumbs.integration.test.tsx` that asks every page for its steps leaves this route out, because it shows no page.

### What goes from the shared code

`sentInvitations.ts`, the props `reinvitable` and `skipped` of `ChoiceStep.tsx`, `inviteFlow` in the state of the history, the notice `invited` that the page of a project took from the history and the union with the answer for a project in `useInvitationSend.ts` go. `MemberRow`, `ShownMembers`, `TextWithRoom`, `Preselection` and `usePreselection` stay, because the page "Shortlist members" uses them. `useInvitationSend.ts` stays apart from the page of a gathering, so that this change does not move code that it need not touch.

### Affected sections of arc42

- `docs/arc42/12-glossary.md`, "Shortlist": the shortlist is where organizers invite new members to a project.

The building block view already describes both routes, and both stay. No decision of this change needs a record.

## Risks / Trade-offs

- [After a lost answer a second press sends a second mail, and the link of the first one stops working] → Accepted. The route invites asked members again by design, and the error stays in view. The newest mail always holds the link that works.
- [An organizer who left the page during the send sees neither the notice nor the error after coming back] → Accepted, as for the other mails of the project. The page reads its data again.
- [Another organizer stops asking a member while the dialog is open, and the send asks the member anew] → Accepted, as on the removed page. The route cannot tell the two cases apart, and the issue keeps the route.
- [A tab that is open during the update can still hold markers of sent invitations in its session storage] → They hold no name and go with the tab.
- [Shared code loses switches that the page of a gathering might need] → Its tests stay, and those that ran for projects and gatherings go on for gatherings.
- [`docs/operating/` and `dev/comments-baseline.json` change] → The factory leaves the merge to a person.
