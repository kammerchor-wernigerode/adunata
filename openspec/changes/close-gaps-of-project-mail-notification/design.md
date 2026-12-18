## Context

`invitations::place_line_ups` in `server/src/invitations.rs` inserts the invitations of a line-up, asks `project_links::named_at` which of the inserted pairs of gathering and member a mail of a project named, and marks those notified through `notified_by_project_mail`. It returns every member it placed. `projects::join_line_up` passes that list on, and `save_line_up` answers with its length as `LineUpSaved.count`. The page "Edit line-up" hands the count to `client/src/lib/lineUpNotice.ts`, which picks `line-up-saved-joined` or `line-up-saved`.

`gatherings.rs` compares the return of `place_line_ups` with `coming_from_line_ups()` of a join outcome, so that return must keep meaning "every member placed". `members::place_in_line_ups`, `gatherings.rs` at the join and `responses.rs` ignore the return of `join_line_up`.

After a send, `invite/index.tsx` invalidates the asked list, the line-up and the gatherings of its own project with `refetchType: 'all'`, and then every query under `/api/gatherings` plus `/api/projects/{id}/line-up/` of its own project with the default refetch. The save of a line-up, `MemberForm`, `TakenOutList`, `RemoveFromLineUp` and `AskedLineUp` match `/^\/api\/(projects|gatherings)(\/|$)/`.

## Goals / Non-Goals

**Goals:**
- The count of the alert counts only members with a new invitation that is still not notified.
- Every cached project and gathering query is stale after a send.
- The remaining gaps of the issue close without a change in behaviour beyond the spec delta.

**Non-Goals:**
- A second count in `LineUpSaved`, a change of the catalog texts, the mail of a project and the cancellation of a gathering.
- The notice after saving a gathering from a project. A gathering created there cannot have been named by a mail, so its count is right.

## Decisions

### `LineUpSaved.count` changes its meaning

The issue left open whether the field changes its meaning or the answer gains a second count, and intake settled it: the field changes its meaning and no second count is added. Its one reader, the page "Edit line-up", treats it as the members who joined and are not notified. `AskedLineUp.tsx` and `RemoveFromLineUp.tsx` ignore it. A second field would serve nobody. Not architecturally significant: neither an operator nor a running instance notices the meaning of an internal count, only the text of one alert.

### Count from the pairs `place_line_ups` placed

`place_line_ups` already holds the placed pairs. It reports, besides every placed member, the pairs of gathering and member it placed, as a tuple. `gatherings.rs` keeps using the list of every placed member. A stored decline of an asked member, which `join_line_up` hands over after `place_line_ups`, notifies the invitation at its gathering too, also at a gathering that joined the project after the mail. So `join_line_up` asks, after it handed over the declines, which members have an invitation at a placed pair that is still not notified and not taken out, and returns them. `save_line_up` answers with their number. The doc comments of `place_line_ups`, `join_line_up`, `save_line_up`, `LineUpSaved` and its field `count` state the new meaning.

The alternative, a query after the fact for members with a not notified invitation at any gathering of the project, would also count an older not notified invitation that this save did not create, so it was dropped. Not architecturally significant: an internal return value.

### Invalidation after a send

Decided by the issue: the invite page invalidates the same queries as the save of a line-up, with one call that uses the predicate `/^\/api\/(projects|gatherings)(\/|$)/` and the default `refetchType`. It replaces both current calls, including the `refetchType: 'all'` on the three queries of its own project. The page of the project that opens after the send makes its line-up and gatherings queries active, so they refetch. The asked list is used only by the invite page, and an invalidated query refetches when that page mounts again, so "Back after sending the invitation to a project" still holds. Not architecturally significant: a detail of the cache of the client.

### 201 description

Decided by the issue: two sentences that name who is notified. Its first sentence ends after "not notified yet unless a mail of a project named the gathering to the member." and a new sentence follows: "Each invitation at a gathering that a mail of a project named to the member is notified at once, without a mail." A third sentence follows it, because a handed over decline notifies its invitation too, as the section on the count says: "So is each invitation at a gathering that the member declined through the link of the project before joining, and the decline becomes the response there." The last sentence about the answer becomes "The answer counts the added members who gained an invitation that is not notified at one gathering or more and the members taken out of the line-up". The string stays on one line. `client/openapi.json` and the generated client follow through the commands of `CONTRIBUTING.md`. Not architecturally significant: the wording of the API document.

### `named_at` keeps its query and names its precondition

The issue lets the spec choose between a doc comment and a join with `gatherings`. The doc comment is chosen, because `place_line_ups` is the only caller and its insert already skips cancelled and ended gatherings, and the runtime view says so. The sentence extends the existing `///` line of `named_at`, so the count of `python3 dev/comments.py` stays the same and `dev/comments-baseline.json` needs no change. Not architecturally significant: no behaviour changes.

### Small fixes

Decided by the issue: the loop variable in `place_line_ups` gets a name of its own, such as `named_gathering_ids`. The test `mail_of_another_project_notifies_a_later_invitation` asserts status 201 of `instance.invite(oratorio, &[mia])`. The alert region of `RemoveFromLineUp.tsx` gets `max-w-reading`. None is architecturally significant.

### Tests for activating a member

Decided by the issue. The test `reactivated_member_is_notified_where_the_mail_named_the_gathering` in `server/src/project_links.rs` also asserts that the outbox holds as many mails after `instance.activate` as before, since the invite already queued one. A second test in the same module invites Clara, makes her inactive, lets her join by answering Yes to the first gathering and then activates her through `members::grant_organizer` on a connection of the test instance, then asserts her notified invitation with an active link at the second gathering and an outbox of unchanged length. It lives in `project_links.rs`, because the helpers `invite`, `answer` and `outbox` live there. Not architecturally significant: tests.

### arc42

`docs/arc42/06-runtime-view.md`, section "Placing a line-up and notifying it": the arrow "201 with the number of members placed" becomes "201 with the number of placed members not notified at one gathering or more". The section "Taking members out" saves through the same request, so its arrow "201 with the number of members placed and of members taken out" changes the same way. No other section names the count or the invalidation. No decision record is drafted.

## Risks / Trade-offs

- [The invite page refetches more queries after a send] → Only active ones refetch, as after the save of a line-up. Inactive ones turn stale and refetch when a page mounts them.
- [Existing tests assert the old count where a mail named every gathering] → The builder adjusts such assertions to the new meaning and keeps every other one.
