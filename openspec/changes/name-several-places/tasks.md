## 1. Server

- [x] 1.1 Add a migration in `server/migrations/` that replaces `location` by `places TEXT[]` with at least one element, filled with `ARRAY[location]`. A test in `server/src/database.rs` like `gathering_created_before_its_changes_were_counted` checks "Köln / Düsseldorf" and "Music academy, Springfield" each become one place
- [x] 1.2 Add `comma`, `duplicate` and `tooMany` to `ErrorCode` in `server/src/validation.rs`
- [x] 1.3 Replace `location` by `places` in `Gathering`, `GatheringInput`, `Row`, `COLUMNS`, `bind` and `validate` of `server/src/gatherings.rs`, with trimming and the rules of "Places of a gathering". Tests cover every scenario of that requirement
- [x] 1.4 Replace `location` by `places` in `InvitedGathering` of `server/src/responses.rs` and in its tests
- [x] 1.5 Add a join of places for German and English to `server/src/localization.rs` and use it in `place` and in the cancellation mail of `server/src/invitations.rs`. Unit tests pin "Köln", "Köln und Düsseldorf", "Köln, Düsseldorf und Halle", "Köln and Düsseldorf" and "Köln, Düsseldorf, and Halle", and a mail test covers "Two places in the head" and the cancellation sentence
- [x] 1.6 Join the places with ", " in the line `LOCATION` of `server/src/calendar.rs` and update its test to `LOCATION:Music academy\, Town hall Springfield`
- [x] 1.7 Regenerate `client/openapi.json` and the code in `client/src/api/generated/` as `CONTRIBUTING.md` describes

## 2. Client

- [x] 2.1 Add a join helper with `Intl.ListFormat` in `client/src/l10n/` with a unit test that pins the same strings as 1.5
- [x] 2.2 Show the joined places in `GatheringList.tsx`, `$gatheringId/index.tsx` and `invitation/index.tsx`, and update the fixtures of their tests from `location` to `places`
- [x] 2.3 Add the field of the places as its own component in `client/src/routes/_organizer/gatherings/-components/` with every requirement on the field in `gatherings`, and the German and English texts in the client catalogs. Integration tests cover each scenario of "Field of the places", "Entering places", "Changing places", "Duplicate places in the form", "Places for screen readers" and "Errors of the field of the places"
- [x] 2.4 In `GatheringForm.tsx` change only what names the location: `fields`, default values, the line of the field, the messages of the new codes and a commit of typed text before either button saves. Update `gatherings.integration.test.tsx` for "Save and add another" and "Typed text when saving"

## 3. Documentation and handover

- [x] 3.1 Change "titles, locations and names" to "titles, places and names" in "Mail delivery" of `docs/arc42/08-cross-cutting-concepts.md`
- [ ] 3.2 Name in `build.md` of the job and in the pull request as open for people with real devices: the Backspace key and word suggestions on Android, VoiceOver in Safari and the contrast theme of Windows
- [ ] 3.3 Write back to the redesign folder outside the repository: "Stand nach dem Change" under "Mehrere Orte" in `pages/forms.md` with "PR folgt" for the number
