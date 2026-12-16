## Why

A gathering with invited members joins a project after the step "Check the change". The reviews of that work left gaps. Two sentences of the step can be false, and a save can go through with one member fewer than the step showed. A few tests and one page of a link also miss what the specs ask for.

## What Changes

- The sentence of the step about the members of the line-up who come, and the preview below the field "Projects" in the form of a gathering, drop ", not notified yet", in German ", noch nicht benachrichtigt". A member whom an earlier mail of the project named the gathering to stands there notified after the join.
- With two or more joining projects the step says "Their link to {title} then leads to the project." only under the project the old link leads to. The check takes the first day of the form and names that project in its outcome, and the save gives the old link to that project.
- The check also takes the last day of the form. While it lies before today, no member of a line-up comes, as the save places nobody at a gathering that has ended.
- A save with a confirmation is refused with `changed` and stores nothing when the members it places from the line-ups differ from the confirmed ones, also when a member turned inactive between the check and the save or during the save.
- New server tests for an inactive member who accepted, an inactive member who never answered and a save with `joinConfirmation` on a gathering without invited members.
- The module `secret` offers one public function for the hexadecimal SHA-256 of a text, and the confirmation of a join uses it.
- The invitation page throws the error of the follow-up request to `GET /api/project` only while it holds no answer, so a failed background refetch over a cached 404 keeps "This link is not valid". Its test silences the error it provokes.
- The test of the page of a project asserts the edge of the notice after an old link.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the texts of the step and the preview, the place of the link sentence with two projects, the first and last day and the project of the old link in the check, the comparison of the placed members in the save and the page of an old link after a failed refetch.

## Impact

- Server: `server/src/gatherings.rs` (check, outcome, confirmation, save), `server/src/secret.rs`, tests in `server/src/project_links.rs`.
- API: `JoinCheckInput` gains `firstDay` and `lastDay`, `JoinedProject` gains `oldLink`. `client/openapi.json` and `client/src/api/generated` are regenerated.
- Client: `JoinCheckStep.tsx`, `GatheringForm.tsx`, `client/src/routes/invitation/index.tsx` and their tests, the test of the page of a project.
- Catalogs: `server/locales/en.ftl` and `server/locales/de.ftl`.
- Documentation: the runtime view "Joining a gathering with invited members" in `docs/arc42/06-runtime-view.md`.
