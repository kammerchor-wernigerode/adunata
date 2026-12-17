# Tasks

## 1. State of the link on the server

- [x] 1.1 In `server/src/project_links.rs` put the rule whether a row of `project_links` works (secret set and the last day of the last gathering of the project, counting cancelled gatherings, not before today) in one SQL expression and use it in `resolve`, keeping the membership condition there
- [x] 1.2 Replace `active: bool` of `ProjectLinkState` with `state`, an enum serialized as `active`, `revoked` or `expired`, and let `link_state` take today's date and report it through the rule of 1.1, with `revoked` for a link without a secret
- [x] 1.3 Pass `state.time_zone.today()` to `link_state` in `line_up_entry` of `server/src/projects.rs` and update the doc comments of the route and the fields
- [x] 1.4 Add `link_active: bool` to `LineUpMember` and fill it in `line_up` from the rule of 1.1, as `remindable` is filled
- [x] 1.5 Server tests in `project_links.rs` or `projects.rs`: the state is `expired` the day after the last day, `active` on the last day, `active` with a cancelled last gathering that ends tomorrow, `active` without a gathering, `revoked` for a revoked link in a past project, and `linkActive` of `GET /api/projects/{id}/line-up` for a working, a revoked and a missing link
- [x] 1.6 Regenerate `client/openapi.json` and the code in `client/src/api/generated` as `CONTRIBUTING.md` describes

## 2. Texts

- [x] 2.1 Add `invitation-link-expired` ("link expired", in German "Link abgelaufen"), `line-up-status-links` with `[one]` and `[other]` forms ("one link to the project stops working" / "{ $count } links to the project stop working", in German "ein Link zum Projekt gilt nicht mehr" / "{ $count } Links zum Projekt gelten nicht mehr") and `asked-heading` ("Asked", in German "Angefragt") to `server/locales/en.ftl` and `server/locales/de.ftl`

## 3. Page of one member

- [x] 3.1 `ProjectLinkSection.tsx`: show `invitation-link-active`, `invitation-link-revoked` or `invitation-link-expired` from `link.state` and offer "Revoke link" only for `active`
- [x] 3.2 `RemoveFromLineUp.tsx`: show "The link to the project stops working then." only for the state `active`
- [x] 3.3 `AskedLineUp.tsx`: call `onDone` after the POST and the check on every path, also when the check fails or throws, with the notice only when both succeeded, and keep both buttons disabled until the read ends
- [x] 3.4 Tests in `member.integration.test.tsx`: "link expired, mail sent" without "Revoke link" or "Invite again" for an expired link, "link revoked" for a revoked link of a past project, the sentence about the link left out for an expired link, and "Add to the line-up" whose check answers 500 and whose check throws, each followed by the view of a member of the line-up without a reload

## 4. Page "Edit line-up"

- [x] 4.1 `projects/$projectId/line-up/index.tsx`: add the part `line-up-status-links` at the end of the status line, counting the members ticked for removal with `linkActive`, left out with 0
- [x] 4.2 Tests in `line-up.integration.test.tsx`: the scenarios of "Ending links in the status line of the page "Edit line-up"", including the region with `role="status"`

## 5. Selection of members for a project

- [x] 5.1 `projects/$projectId/invite/index.tsx`: after a successful send clear the ticks of the history entry of the step "Choice" before opening the page of the project
- [x] 5.2 `components/invite/ChoiceStep.tsx` and the invite page: count the skipped asked members in `ChoiceStep` from a ref of the latest set of asked members, beside `latestEligible`, and turn the prop `skipped` into the text for a count
- [x] 5.3 Tests in `invite.integration.test.tsx`: "Back after a send" and "Back after "Invite again"" show no ticks, the skipped count when the asked members load again during a preselection, and a test that opens the page of a member, sends the invitation, opens the page of the member again and expects a fresh `GET /api/projects/{id}/line-up/{memberId}`, once for an asked member and once for a first invitation whose cached entry was a 404

## 6. Section "Asked" on the page of a project

- [x] 6.1 `ProjectAsked.tsx`: control `open`, open once the line-up has loaded empty and stay open afterwards, and keep the organizer's choice by trigger
- [x] 6.2 `ProjectAsked.tsx`: while the asked members fail and the line-up loads, show the section with the `h2` `asked-heading` and `LoadFailed` below it. While the section "Line-up" shows its error, because the line-up or the sections fail, render nothing
- [x] 6.3 `ProjectLineUp.tsx`: let "Try again" also refetch the asked members when they failed
- [x] 6.4 Tests in `projects.integration.test.tsx`: the section opens after "Try again" brings an empty line-up, a choice by hand stays, the alert of the asked members stands under the heading "Asked" in the section, with both lists failing the page shows one "Try again" that loads both, with the asked members and the sections failing it shows one alert, and an open section stays open when the line-up gains a member
- [x] 6.5 "offers no "Invite again" while every asked member is inactive" waits for the gatherings of the project before its negative assertion
- [x] 6.6 "keeps the asked members folded when only the line-up fails to load" opens the section and finds the 18 names and "Invite again"

## 7. Remaining tests and documentation

- [x] 7.1 `decline_at_a_gathering_that_left_the_project_is_not_shown` in `server/src/project_links.rs` first asserts one decline while the gathering lies in the project
- [x] 7.2 `client/e2e/project.e2e.ts`: run the size check of the section "Asked" with 0, 1, 18 and 60 asked members, where with 1, 18 and 60 one asked member is active and has a last name of 100 characters, 2 stored declines and a failed newest mail of the project
- [x] 7.3 Rewrite the doc comment of `sql` in `client/e2e/project.e2e.ts` to say that the invite route invites active members only and the tests need inactive members and fixed secrets, without adding a comment line
- [x] 7.4 Update the paragraph on links to projects under "Personal links" in `docs/arc42/08-cross-cutting-concepts.md`: the state an organizer sees, works, revoked or expired, follows the rule that refuses the link
