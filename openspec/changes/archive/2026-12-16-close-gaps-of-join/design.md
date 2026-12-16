## Context

`POST /api/gatherings/{id}/join-check` reads an `Outcome` in `server/src/gatherings.rs` and answers a `JoinCheck` with a `confirmation`, the SHA-256 of the members behind each count. `change` takes the locks of `lock_for_join`, reads the `Outcome` again, compares its confirmation and then calls `Outcome::store` and `invitations::place_line_ups`. `place_line_ups` reads the active members of the line-ups again in its own statement, and it marks an invitation notified where a mail of the project named the gathering. `Outcome::store` picks the project of the old link after the `UPDATE` of the gathering, with the first day from the form. The check reads the stored first day. `change_guarded` in `server/src/members.rs` locks only the row of the member, `FOR NO KEY UPDATE`, so that a writer that holds a gathering never waits for it. An insert of an invitation takes only a key share on the member and does not wait for that lock either.

On the client, `JoinCheckStep.tsx` writes the link sentence under every asked paragraph. `client/src/routes/invitation/index.tsx` throws `moved.error` whenever the follow-up query is in error, while `client/src/routes/project/index.tsx` guards with `page.isError && !page.data`.

## Goals / Non-Goals

**Goals:**
- Every sentence of the step and of the preview holds after the save.
- A save from the step stores exactly what the step showed, or nothing.

**Non-Goals:**
- The other texts that say "not notified yet", such as the notice after saving a gathering from a project.
- The form of a gathering beyond its preview text, which #278 changes.
- New locks for deactivating a member.

## Decisions

### Texts without the notification
Per the issue, `join-check-from-line-up` reads "{count} members of the line-up of {name} come to {title}.", in German "{count} Mitwirkende von {name} kommen an {title}.", and for one "One member of the line-up of {name} comes to {title}.", in German "Einer der Mitwirkenden von {name} kommt an {title}.". `projects-preview-join` drops ", not notified yet" and ", noch nicht benachrichtigt" in both forms. The placeholder `$cut` stays where it is. Not significant, because only interface texts change.

### Save compares the placed members
The issue left open whether the save compares or the deactivation takes the locks of the line-ups. Intake settled it, and the issue's decision agrees: the save compares. After `Outcome::store`, `change` compares the members that `place_line_ups` returns with the union of the members of the line-ups who come in the outcome. Any difference in either direction returns `changed` before the commit, so the transaction rolls back and nothing is stored. This covers a deactivation between check and save, which the confirmation already catches, and one that commits during the save, between `Outcome::read` and `place_line_ups`. Taking the locks of the line-ups in `change_guarded` was rejected, because it would make a change of a member wait for every gathering of its projects and would break the order of locks that `change_guarded` documents. Not significant, because an operator sees no difference and the refusal `changed` already exists.

### One rule for the project of the old link
The check takes the first day of the form as `firstDay` in `JoinCheckInput`, which is required. `Outcome::read` takes that first day and picks the project of the old link with the rule of "Old link with two projects": the earliest first day over the gatherings of each joining project together with this gathering at the given first day, then the name ignoring case, then the id. The check uses `firstDay` of the request, the save uses `first_day` of the form. Each `JoinedProject` carries `oldLink`, true for exactly one project whenever a project joins. The confirmation includes the id of that project whenever a member becomes asked, and `Outcome::store` uses it instead of its own query. So the step names the project the save gives the old link to, and a change that moves it between check and save is refused with `changed`. Without a member who becomes asked no old link moves, so a change of that project between check and save does not refuse the save. Reading the stored first day in the check was rejected, because a save that moves the first day could then put the sentence under the wrong project. Not significant, because the API between server and client ships as one artifact and no operator sees it.

### Last day of the form in the check
The check also takes the last day of the form as `lastDay` in `JoinCheckInput`, which is required. `place_line_ups` places nobody at a gathering whose last day lies before today, and the form of a begun gathering may move its last day there. So `Outcome::read` takes the first and last day of the form and counts no member of a line-up who comes while that last day lies before today. The check uses the days of the request, the save the days of the form, and the comparison of the placed members then agrees with the outcome. Skipping the comparison for such a save was rejected, because the step would then show members who come and the save would place none. Not significant, because the API between server and client ships as one artifact.

### Link sentence only under the project of the old link
Per the issue, `JoinCheckStep` writes `join-check-link` only in the asked paragraph of the project with `oldLink`. With one joining project that project has `oldLink`, so nothing changes there. Not significant, because only the page changes.

### Inactive members in the join
An inactive member who stands at the gathering stays among the invited members of the outcome as today. One who accepted enters the line-up, and one who never answered becomes asked and is not counted among the members of the line-up who come. The issue asks only for tests of this. Not significant, because the behaviour stays.

### One hash function in `secret`
Per the issue, `server/src/secret.rs` offers one `pub fn hex_sha256(text: &str) -> String`. The private `hex` stays for `try_generate`, and the free function `confirmation` in `gatherings.rs` uses `hex_sha256` and drops its encoder and the import of `sha2`. Not significant, because the confirmation keeps its form.

### Invitation page throws only without data
Per the issue, the page throws `moved.error` only when `moved.isError && !moved.data`, like the page of a project. The test that provokes the error calls `silenceProvokedErrors`. Not significant, because only the page changes.

### Edge of the notice
Per the issue, the test of the page of a project asserts the classes `border` and `border-foreground` of `Frame` around the notice after an old link. Not significant.

### Documentation
In `docs/arc42/06-runtime-view.md` the section "Joining a gathering with invited members" changes. The check sends the first and last day with the `projectIds`, the outcome names the project of the old link, the confirmation holds that project only when a member becomes asked, and the save refuses with `changed` when the line-ups place other members than confirmed. In `docs/arc42/05-building-block-view.md` the row of `gatherings` gains the dependency `secret`, and the row of `secret` names the function for the hexadecimal SHA-256 of a text. No other arc42 section changes. No decision of this change is architecturally significant, so it drafts no record.

## Risks / Trade-offs

- [The window inside the save is hard to hit in a test] → The test of "Member deactivated during the save" pauses the save as `join_waits_for_an_invitation_in_progress` in `server/src/projects.rs` does. An open transaction holds a row that `Outcome::store` writes after `Outcome::read`, such as the row of `project_links` of a member who becomes asked, and deactivates a member of the line-up who comes. The test commits it once the save waits, so the save reads the outcome before the deactivation and places the line-up after it.

- [A deactivation that commits after `place_line_ups` but before the commit of the save] → The member was active when placed, which is the same as a deactivation right after the save. Deactivating keeps existing invitations, so the step was right.
- [New required fields in `JoinCheckInput`] → Only the client of the same build sends them, and the generated client changes with it.
