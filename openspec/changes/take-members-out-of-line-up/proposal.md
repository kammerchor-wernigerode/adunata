## Why

A member who signs up for a project and then cannot take part stays in its line-up, because no organizer can take a member out. A sectional rehearsal needs only part of the line-up, and nobody can take members off one gathering either. The line-up only grows, so every gathering of a project carries members who will never come and every count of it is wrong.

## What Changes

- An organizer takes a member out of the line-up of a project. The member no longer stands at any gathering of the project that has not ended, and the responses there lapse, except at a cancelled gathering. A gathering that has ended keeps the member and the response. A gathering that also lies in another project whose line-up holds the member keeps them too. Nobody receives a mail.
- An organizer takes a member of the line-up off one gathering. The member stays in the line-up and at every other gathering. The member is "taken out" there, and no later change of the line-up, save of the gathering or activation places the member there again. "Take back" places the member again, not notified yet.
- A taken out member counts nowhere, neither in the gathering list, the overview, the CSV file and the response page of others nor in "Notify members", the reminder and the cancellation.
- A gathering that left its project offers a taken out member to its plain invitation again.
- The old personal link of a taken out member opens a closed page "Nothing more to do for this gathering" without a form and accepts no response. "Precedence of the link states" gains the new state right after cancelled.
- New page of one member in a project at `/projects/<id>/members/<memberId>` with "Remove from the line-up" and the withdraw period. The names in the section "Line-up" of the page of a project link to it.
- **BREAKING** for the requirements of the change `add-project-line-up`: the page "Edit line-up" no longer only adds. A member of the line-up gets a ticked checkbox, and clearing it removes the member on "Save".
- The page of one invitation gains the section "This gathering" with "Take off this gathering" and the withdraw period.
- The overview of a gathering in a project gains "Edit the line-up at this gathering" and the list "Taken out" with "Take back".
- New page "Line-up at this gathering" at `/gatherings/<id>/line-up`, which takes many members off one gathering in one step and takes members back.
- The shared withdraw period covers removals. Its button names the action, and the sentence spoken on a pause no longer says "deleted".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: taking a member out of the line-up, the page of one member in a project, unticking on the page "Edit line-up", the links in the section "Line-up" and the rule that a member taken off a gathering is not placed there again. The capability lives in the changes `add-projects` and `add-project-line-up`, which archive first.
- `responses`: the taken out state of an invitation and that it counts nowhere, the link state and the closed page for it, the section "This gathering" on the page of one invitation, the action and the list "Taken out" on the overview and the page "Line-up at this gathering".
- `user-interface`: "Withdraw instead of confirm" covers removals as well as deletions.

## Impact

- Server: a migration that marks a taken out invitation, `server/src/invitations.rs`, `server/src/projects.rs`, `server/src/responses.rs`, `server/src/gatherings.rs`, `server/src/mail.rs`, `server/src/validation.rs` and both catalogs in `server/locales/`.
- API: `POST /api/projects/{id}/line-up` also takes members to remove. New `GET /api/projects/{id}/line-up/{memberId}`, `GET /api/gatherings/{id}/line-up` and `POST /api/gatherings/{id}/line-up`. `LineUpMember` gains the acceptances that lapse. `LinkState` gains `takenOut` and the error codes gain `takenOut`. `client/openapi.json` and the generated client follow.
- Client: two new routes, the page "Edit line-up", the section "Line-up" of a project, the page of one invitation, the section "At this gathering" of the overview, the response page and `client/src/components/WithdrawButtons.tsx`.
- Documentation: `docs/arc42/05-building-block-view.md`, `06-runtime-view.md`, `08-cross-cutting-concepts.md` and `12-glossary.md`.
