## Why

An organizer creates and edits gatherings and members with two forms that still look like the spike. The form of a gathering does not show the days it describes, and its deadline hint does not say from which day it counts. The form of a member does not explain "Aktiv". Deleting a member asks "Are you sure?" in a second step, which the redesign replaces with an action that can be withdrawn. Refused saves still show a plain paragraph instead of an alert.

## What Changes

- The form of a gathering follows the prototype: the day strip of the chosen days below the day fields, the deadline asks "Wie lange vor dem ersten Tag endet die Frist?" and a sentence names the last day to answer from the days in the form. The places field of `name-several-places` stays and takes the look of the prototype.
- The form of a member follows the prototype: a hint for "Aktiv", a new mail error that begins with "Diese Mailadresse ist unvollständig.", a section "Mitglied löschen" with an explaining sentence.
- **BREAKING** for organizers: deleting a member no longer asks a question. "Mitglied löschen" turns into "Löschen widerrufen" for ten seconds with a running bar and a warning alert. Pressing it again withdraws the deletion. After the ten seconds the member is deleted and the member list opens with its success alert.
- A refused save in both forms shows an `Alert` of the kind error in a live region that exists before the failure.
- Both forms lock every field while a save runs.
- `user-interface` gains the rule that no dialog asks before a deletion and that the action can be withdrawn instead, and the form of a gathering gets its own wording in "Page about one gathering".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: withdrawable deletions instead of a confirmation, forms while saving and after a refusal, the form of a gathering in "Page about one gathering".
- `gatherings`: day strip and texts of the deadline in the form.
- `member-roster`: deleting with a period to withdraw, hint of the active flag, message for an incomplete mail address.

## Impact

- Client: `GatheringForm.tsx`, `PlacesField.tsx`, `MemberForm.tsx`, `DeleteMember.tsx` and their integration tests.
- Texts in `server/locales/de.ftl` and `en.ftl`.
- No API, no database, no mail.
