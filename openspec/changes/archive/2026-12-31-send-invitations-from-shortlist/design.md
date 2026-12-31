# Design

## Context

See `proposal.md` for the motivation and the specs for the behavior. These facts of the code shape the approach:

- `ask` in `server/participation/application/src/projects.rs` holds the named members and then the project, reads the line-up under that lock, skips members who are inactive, in the line-up or taken off every gathering by hand, and queues the mails in the same transaction. `LineUp::ask` takes a member off the shortlist.
- `shortlisted_members` in the same file reads only the members. It knows neither gatherings nor standings.
- `MailLineUp.tsx` renders the button and the dialog of "Notify line-up" and "Remind line-up" as one component. The dialog outlives its button. After a failed send its names follow the new read of the line-up, and without a recipient it offers only "Back".
- `ProjectShortlist.tsx` shows its box only while a member is shortlisted.
- `showSent` in the page of a project marks the queries stale, waits for the line-up and then shows the notice with the focus.
- `MailQuestion.tsx` and `ProjectLinkSection.tsx` already keep a question open while the page behind it reads its data again.

## Goals / Non-Goals

**Goals:**

- The server alone decides who still gets a mail, so that neither an old page nor a second press mails somebody twice.
- One rule says for whom a mail names no gathering, for the send and for the read.

**Non-Goals:**

- The behavior of "Notify line-up" and "Remind line-up". The change `correct-edge-cases-of-line-up-mails` describes it, also after a lost answer.
- A key that makes requests idempotent. The state "Shortlisted" already ends with the first send.

## Decisions

### Decisions of the issue

These are settled and the specs carry them: a dialog before each send, at most the members it named, a count of only those who get a mail, the mark of a member without a gathering left, no button without a recipient, a failed send that changes nothing and keeps the dialog open, a new read after a lost answer, the mail of "Invite members" and the unchanged "Invite members" and "Invite again".

### A route of its own

`POST /api/projects/{id}/shortlist/invitations` takes the body and gives the answer of `POST /api/projects/{id}/invitations`. Its use case calls the existing `ask` with one more condition for the candidates, that the line-up read under the lock of the project still shortlists them. The locks and their order stay.

A flag in the body of the existing route was rejected. A server that does not know the flag, or a client that forgets it, would mail members who are no longer shortlisted, and a mail cannot be called back. A check in the client was rejected, because its data can be old.

Place: level 3 of the building block view, beside the rule of one state per member. No record, because that section holds the subject.

### The read names members who are taken off everywhere

`GET /api/projects/{id}/shortlist` gets `takenOffEverywhere` for each member. The rule that finds the gatherings a mail would name to a member moves out of the loop of `ask` into one function that both use cases call. So the count in the button and the send follow the same rule.

A value "gets a mail" was rejected, because the page has to tell an inactive member from one who is taken off. Reading the standings in the client was rejected, because it would need the overview of every gathering and a second copy of the rule.

No section and no record, because the description of the API is generated from the code.

### The count while the button is disabled

One rule counts in every state: active and not taken off every gathering. Without a gathering nobody is taken off, so the button counts every active shortlisted member, as the wireframe shows. When the only gathering has begun, or its deadline has passed, a member who is taken off it carries the mark and does not count. Counting that member would contradict the mark beside the name.

### Number of gatherings in the dialog

The dialog counts the upcoming gatherings of the project, as the step "Check" of "Invite members" does. A member who is taken off some of them gets a mail that names fewer. The sentence speaks of the project, so it stays true. A range or a list per member was rejected, because the issue gives one number.

### One dialog that outlives its button

The dialog of `MailLineUp.tsx` serves the new send too, instead of a copy. The part with title, text, names, error and buttons is separated from the button, so that `ProjectShortlist.tsx` can render it outside the box. The two existing sends keep their behavior.

The dialog of the shortlist keeps the recipients and the text from the moment it opened. So the request names whom the organizer read, and a new read of the page neither changes the names under the eyes of the organizer nor closes the dialog. Following the new read, as the dialogs of the line-up do, was rejected. After a lost answer nobody would be left, and the organizer could not press again to learn that everybody was invited. A second press is safe, because the server skips everybody who is no longer shortlisted.

When the dialog closes and the button is gone, the focus goes to the main heading, as `user-interface` asks for a question before a mail to one member.

The new read can also end after the dialog closed. The focus is then back on the button, and removing the button would drop it to the body of the page. So the button hands its focus on when it goes, to the disabled button that takes its place or else to the main heading.

### New read after a failure

The page reads its data again after every failed send but two, not only after a lost answer. A refusal such as `noOpenGathering` also means that the page is old. After status 404 a new read would replace the page and the error with the page for a missing record, and after status 401 the sign-in page opens. `ProjectLinkSection.tsx` makes the same exception for a missing project.

The error shows without waiting for the new read. Otherwise the dialog would stay locked for as long as the server does not answer.

After a success the notice waits for the shortlist and the asked members, as `showSent` does for the line-up, so that it never stands beside the old state.

### Place of the button

The button stands below "Not invited yet" on every page whose sections run edge to edge, as the issue asks for a narrow screen. Wrapping only where both do not fit was rejected, because the place would then change with the language and the count, and the short English texts fit side by side even at 390 px.

### Button while the gatherings load

The button is missing until the gatherings of the project have loaded, as "Invite again" in the section "Asked". The dialog could not name their number before. When they cannot load, the section "Gatherings" shows the failure and offers "Try again".

### Affected sections of arc42

- `docs/arc42/05-building-block-view.md`, level 3 of Participation: a send from the shortlist asks only members who are still shortlisted under the lock of the project, and has a use case of its own beside the one that asks any member. The rejected flag stands there with its reason.
- `docs/arc42/12-glossary.md`, "Shortlist": organizers can send the invitations from it, and the members who get one become asked.

No decision of this change needs a record. The route has its section, and the others are details of the interface that the specs hold.

## Risks / Trade-offs

- [An organizer reads the error after a lost answer and presses again] → The server mails nobody twice, and the notice says "Nobody new to invite." beside the asked members.
- [The server is still working when the page reads again after a lost answer] → The page can show the old shortlist for a while. A second press waits for the lock of the project and then finds nobody left.
- [Separating the dialog from its button can break "Notify line-up" and "Remind line-up"] → Do it in a commit of its own without a change of behavior. Their existing tests stay as they are.
- [The dialogs of the line-up follow a new read and the dialog of the shortlist does not] → The shared dialog gets its recipients from outside. `MailLineUp.tsx` hands over the newest ones and says when nobody is left, and `ProjectShortlist.tsx` hands over those from the moment it opened.
