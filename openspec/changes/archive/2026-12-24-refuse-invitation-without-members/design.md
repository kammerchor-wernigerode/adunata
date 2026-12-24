# Design

## Context

See proposal.md for the motivation.

- `InvitationRequest` in `server/participation/adapters/src/representation.rs` serves three routes, the two invitations and the reminder of a project. The reminder has to keep the body `{}`, because the capability `projects` requires it and `RemindLineUp.tsx` sends it.
- `invite_members` and `ask_members` take `Option<&[MemberId]>`, where `None` means everyone.
- Both invite routes keep the choice in `state.invite` of the history entry. `change` replaces the entry on every change. Each replacement also gives the entry a new key, which is why the invite page of a project carries the field `inviteFlow`.
- The entries of "Choice" and "Check" hold separate choices. "Continue" copies the choice into the new entry. A later change in "Choice" does not reach the entry of "Check". The requirement "Steps of a sent invitation to a project in the history" relies on this.
- "Invite again" opens the page of a project with a prepared `state.invite`.

## Goals / Non-Goals

**Goals:**

- No code path from a request to invite leads to "everyone".
- Both invite pages share one place for the choice.

**Non-Goals:**

- The reminder of a project, the other routes of `invitations`, the choice for a gathering in a project and the preselection "Line-up of a project".
- The marks of sent invitations. `inviteFlow` and `-sentInvitations.ts` stay.

## Decisions

### Separate request types for invitation and reminder

`InvitationRequest` keeps its name and requires its members. The reminder gets a type `ReminderRequest` with the optional `memberIds` and a description of its own. A shared type would keep the optional field in the document of the API for the routes that refuse it.

The document lists `memberIds` of `InvitationRequest` as required with at least one item. When reading a request, a missing list counts as an empty one, so one check answers both cases with the same field error. A plain required field would let the framework answer a missing list with status 422 and a text instead of a field error. A `memberIds` of `null` or of another type is malformed JSON for this type. The framework refuses it with status 422 as on every other route.

No record. The concept [validation and error handling](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling) in section 8 already covers it and stays unchanged.

### The adapter refuses, and the use cases take a plain list

The handlers check the list before they call the use case and answer with `field_error("memberIds", ErrorCode::Required)`. The code exists already. So the check comes after the check of the session and before the lookup of the gathering or project, and an empty request to an unknown gathering gets status 422 and not 404. Section 8 places errors of format in the inbound adapter.

`invite_members` and `ask_members` take `&[MemberId]` instead of an `Option`. That removes the branch that invites everyone. An empty list that reached the use case would invite nobody. A refusal of its own in the application was rejected, because it adds a variant to two types of refusal for a case that already does no harm. `remind_line_up` keeps its `Option`.

No record. Section 8 holds the subject.

### The choice lives in the session storage, one item per history entry

A new module in `client/src/components/invite/` keeps the choice of each history entry in memory and in the session storage, under a key made of a fixed prefix and the key of the entry (`state.key`). A hook in the same folder gives both routes the choice of the current entry and the function that changes it.

- **Read**: the stored choice of the entry, else its `state.invite`, else the empty choice. `state.invite` becomes the choice an entry starts with, so "Continue", "Invite again" and the cleanup after a send keep passing it as today.
- **Change**: store the updated choice under the key of the entry and notify the page through `useSyncExternalStore`, the pattern of `-sentInvitations.ts`. Nothing navigates. The function takes the entry from `router.history.location`, which is current at once, and applies the update to the latest stored choice, because a preselection may finish after another tick.
- **Address of "Check" without a tick**: the first change replaces the entry once with `search: {}` and the updated choice as `state.invite`, as `change` does today. Without it the first tick would open the step "Check". The page of a project keeps passing `inviteFlow` there.
- **Storage that fails**: the memory holds the choice until a reload. A write first removes the older value, so a write that fails never brings back ticks that the organizer removed. A stored value that cannot be read or has another shape counts as none.

The key of an entry survives a reload, "Back" and "Forward" and changes only when the entry is replaced. Changes no longer replace it, so the key is stable while an organizer ticks. An entry that is replaced after a send gets a new key and with it an empty choice. `inviteFlow` still falls back to the key of the "Choice" entry.

The cleanup after a send replaces the entry through `router.history.replace` and not through `navigate`. The router skips a `navigate` to the same address with the same state. Ticks no longer change the state, so after a second send from the same entry the skipped write would leave the old key, which is marked as sent, and the step "Choice" would take no tick any more. A `flush` follows, because the browser history of the router merges a replace and a push of the same tick into one push.

Stored choices are not deleted one by one. They hold ids, the search and the view, are small and end with the tab. The history keeps the same data today.

Alternatives:

- State of the component with a delayed write to the history. A reload or "Back" within the delay loses ticks, and after "Back" the entry can no longer be written.
- State of the component with one write on leaving the page. "Back" reports the change only once the other entry is current.
- One item for each gathering or project instead of each entry. A new invitation would start with old ticks, and the entries of "Choice" and "Check" would share one choice, which breaks the scenario "Choice changed after "Continue"".
- The ticks in the address. 150 ids make it long, and each tick would still write to the history.

No record. Section 8, "User interface", holds the subject and gets the rule.

### Order of the texts for an empty list

`ChoiceStep` decides from the outside in. Without an active member it shows "No active members yet." Then, when the view holds nobody before the search applies, it shows "Nobody is selected yet." Only then comes the text of the search with "Reset search". Resetting the search would bring no row back in the first two cases, so the button would lead nowhere.

The issue decides that both texts have no button. For the view "Selected" this is an exception to the requirement "Empty list after filter or search" of `user-interface`, so that capability records it.

The view "Selected" keeps the row of a member whose tick is removed until the view or the history entry changes. A new entry starts with the rows of its own ticks, because the step stays mounted when the history moves between two entries of the same page. While such a row shows, the list is not empty and shows no text.

The texts are two new messages in `en.ftl` and `de.ftl`. They need no live region, because the status line announces the counts already.

No record. This is behavior and lives in the specification.

### Tests of the removed behavior

Tests that send `{}` only to have invitations name their members instead. `send_without_a_choice_skips_asked_members` in `server/src/project_links.rs` becomes the test of the refusal. `every_eligible_member_without_ids` in the same file goes, because the rule it proves is gone.

No record. Tests are no architecture.

## Architecture documentation

- Section 8, "User interface": one row in the table of rules. A page that keeps unsaved input across a reload and "Back" stores each change in the session storage under its history entry and writes to the history only for a step of its own. Reason: browsers limit writes to the history, and a tick must never get lost.
- No other section changes. Building blocks, their interfaces and the flows of section 6 stay.

## Risks / Trade-offs

- [A script outside the client sends `{}` to invite everyone] → It gets status 422 with the name of the field and mails nobody, which is the aim.
- [The tab was open during the update] → An entry from before has only `state.invite`. It still counts as the choice the entry starts with.
- [The session storage is blocked or full] → Ticks hold until a reload. "Continue" still passes the choice through the history, so the step "Check" survives a reload.
- [Safari itself runs in no test] → The tests prove that a change writes nothing to the history, so its limit no longer applies.
