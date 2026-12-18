## Context

`client/src/routes/_organizer/projects/-components/RemindLineUp.tsx` renders the dialog "Remind the line-up?" with `useSubmission` from `client/src/hooks/useSubmission.ts`. Its `onOpenChange` passes every close to `setOpen` and `reset`, whatever `pending` says. "Back" is a `DialogClose` that is never disabled. The success path in `send` sets the ref `sent` and calls `setOpen(false)` itself, and `onCloseAutoFocus` skips the return of the focus while `sent` is set, so the notice keeps the focus. The tests live in `client/src/routes/_organizer/projects/projects.integration.test.tsx` under `describe('action "Remind line-up" of a project')`.

## Goals / Non-Goals

**Goals:**
- No close by the organizer while the send runs, so its outcome always shows in the dialog or in the notice.
- Tests that fail when the dialog closes during the send, when the button loses `aria-disabled` during the send or when the notice counts from the client in place of the answer.
- The sections "Personal links" and "Inviting members to a project" of the architecture documentation match the reminder of a project.

**Non-Goals:**
- `RemindPending.tsx` and `NotifyMembers.tsx` in `client/src/routes/_organizer/gatherings/$gatheringId/-components/` close the same way during a send. They stay as they are, and no shared hook or wrapper is extracted for them.
- Texts of the dialog and of the mail, the reminder of a single gathering, the server and how often it reads the gatherings of a project.

## Decisions

### Block every close in `onOpenChange` while `pending`
`onOpenChange` ignores `next === false` while `pending` is true. Escape, a click outside and `DialogClose` all reach the dialog through `onOpenChange`, so one guard covers the three ways. "Back" also gets `disabled={pending}`, as the issue decides and as "Send reminders" has it. The success path calls `setOpen(false)` directly and not through `onOpenChange`, so it still closes the dialog while `pending` is true.

Alternative: `onEscapeKeyDown` and `onInteractOutside` with `preventDefault` on `DialogContent`. That needs two handlers plus the disabled "Back" for the same result. Not architecturally significant, because only the client's dialog behaves differently and no operator or running instance notices it.

### The disabled buttons are the only sign of the running send
Intake settled the open question of the issue this way. No dialog of the app shows a running send by more than `disabled={pending}`, and `client/src` holds no spinner and no `aria-busy`. No spinner, busy text or changed label is added. Not architecturally significant, for the same reason as above.

### The ref `sent` stays
The success path still needs it, so the closing dialog does not take the focus back from the notice. The case in which an answer arrived during the exit animation of a close by the organizer no longer exists, because no such close happens during the send. A close by the organizer always returns the focus to "Remind line-up". Not architecturally significant.

### Test of the counts: a literal answer that differs from the button
The issue asks for a fixed count from the mocked POST that a wrong derivation would miss. Intake binds it to a count that differs from what the fixture of the button derives. So the test of the counts no longer uses `remindCalls`, whose answer counts the `remindable` members of the same fixture. Its POST answers with the literal `{ "count": 3 }` while the button reads "Remind line-up (2)" and the dialog names "Ben Adler and Clara Grün". The notice then must read "3 reminders sent.", which only the count of the answer yields. A client that counted its own list would show "2 reminders sent." and fail. The fixture also keeps the inactive Dora with an open gathering, so a button that counted active or pending members in place of `remindable` ones would fail too. The test gets a name that says it checks the button and the dialog against the fixture and the notice against the answer. The scenario "Same count everywhere" of "One rule for the reminder of a project" stays a property of the server and is not touched. Not architecturally significant, because it concerns tests only.

### Architecture documentation
- `docs/arc42/08-cross-cutting-concepts.md`, section "Personal links": "Resending and reminding both store the hash of a new secret" becomes "Resending and reminding a gathering". The list of writers that give an invitation a secret and notify it names the reminder of a project next to the mail of a project, because `remind_members` in `server/src/project_links.rs` calls `invitations::notified_by_project_mail`. The sentence about a member whose link was revoked names both mails of a project that store a new hash in the row, "Invite again" and the reminder of a project.
- `docs/arc42/06-runtime-view.md`, section "Inviting members to a project": the introduction links to the requirement "Recipients of the reminder of a project" of the [projects specification](../../../specs/projects/spec.md) in place of stating the rule. It says that "Remind line-up" mails every recipient and "Resend" mails one member. The step table gets a row "Remind" for `POST /api/projects/{id}/reminders` with the building blocks `project_links`, `invitations` and `mail`. The row says that the reminder skips "Check" and "Ask" of the invitation route, never refuses and answers 201 with the count 0 when nobody is to be reminded. Under the lock of the project and its gatherings, one transaction replaces or creates the link of each recipient, records the named gatherings, marks the invitations there notified and queues the reminder. A row, not a subsection with its own diagram, because the reminder shares the lock and the steps of the invitation and differs only in whom it reaches.

No decision of this change is architecturally significant, so it drafts no decision record.

## Risks / Trade-offs

- [An organizer cannot leave the dialog while a slow server answers] → The send runs one transaction and answers fast. An answer of the server or a failure of the request ends `pending` and opens the ways to close again. No timeout bounds the request, so a request that never ends keeps the dialog open until the organizer reloads the page. The button "Remind line-up" stays disabled in that case already without this change.
- [The focus sits on a disabled button during the send] → The focus trap of the dialog keeps it inside, and the success path hands it to the notice. The failure path leaves the alert in its `role="alert"` region, as today.
