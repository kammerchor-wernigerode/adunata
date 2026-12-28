# Tasks

## 1. Server

- [x] 1.1 In `server/planning/domain/src/gathering_details.rs`, let `ResponseDeadline::last_day_to_answer` subtract the number of days without the extra day. Move the days in the tests of `server/planning/domain/src/gathering.rs` to those of the scenarios in "Deadline for responses", among them `smallest_deadline` with 13 March 2027 for a first day of 14 March 2027 and 1 day. Verify with `cargo test -p planning-domain` in `server/`.
- [x] 1.2 Move the days in `derived_values_follow_the_day_of_the_clock` in `server/planning/application/src/gatherings.rs`, so that the last day to answer is three days after `TODAY` and the deadline passes on the fourth. Verify with `cargo test -p planning-application` in `server/`.
- [x] 1.3 Adjust the integration tests that place a deadline relative to today: `create_with_and_without_a_deadline` and `change_after_the_deadline` in `server/src/gatherings.rs`, the tests that call `set_deadline` with 9 or 10 days in `server/src/responses.rs` together with the description of that helper, and the same calls in `server/src/invitations.rs`. Each test keeps what it proves: 10 days for a gathering in ten days is the last day to answer, 11 days is a passed deadline. Verify that no test was removed and that `cargo test --workspace` passes with the services running.
- [x] 1.4 In the helper `with_deadline` of the mail tests in `server/src/invitations.rs`, set the number of days to 6, so that it fits the first day 12 March and the last day to answer 6 March that the helper names. Verify that the mail tests pass with unchanged texts.

## 2. Description in the API

- [x] 2.1 Change the description of `last_day_to_answer` in `server/planning/adapters/src/gatherings.rs` and `server/participation/adapters/src/representation.rs` to "The first day minus the deadline, or null without a deadline." Regenerate `client/openapi.json` and the client code as `CONTRIBUTING.md` describes. Verify with `pnpm run check:generated` in `client/` and that `git grep "minus one day" -- ':!openspec'` finds only `client/src/routes/_organizer/gatherings/-components/deadline.ts`, which task 3.1 changes.
- [x] 2.2 Describe `response_deadline_days` in the same two files as the days from the last day to answer to the first day, because "at which responses close" reads as if the last day to answer were closed already. Regenerate as in 2.1. Verify with `pnpm run check:generated` and that `git grep "at which responses close" -- ':!openspec'` finds nothing.

## 3. Form of a gathering

- [x] 3.1 In `client/src/routes/_organizer/gatherings/-components/deadline.ts`, let `lastDayToAnswer` subtract the number of days without the extra day and correct its description. Move the days in `deadline.test.ts`, rename the test that speaks of one more day and keep its case for 1 day, now 13 March 2027. Verify with the unit tests of the file.
- [x] 3.2 In `GatheringForm.tsx` next to it, let `onChange` of the calendar set the difference in days without subtracting 1. Verify with the test "sets the number in days from a day in the calendar", in which 7 March 2027 gives 7 for the first day 14 March 2027.
- [x] 3.3 Move the days in the other tests of the deadline in `client/src/routes/_organizer/gatherings/gatherings.integration.test.tsx`: the sentence with "Sun, March 7, 2027" and "So., 7. März 2027", two weeks with "Sun, February 28, 2027", the calendar that enables 1 to 13 March and disables 28 February and 14 March, and the moved first day with "Sun, March 14, 2027". Rename the test that says "up to two days before the first day". Verify that the file passes.
- [x] 3.4 In `client/src/routes/_organizer/gatherings/$gatheringId/overview.integration.test.tsx`, set `responseDeadlineDays` to 8 where `lastDayToAnswer` is 4 March 2027, so that the data fits the first day 12 March 2027. Verify that the file passes.
- [x] 3.5 Merge `main` with the native day fields of `adapt-fields-to-pointer` and let `daysBetween` in `GatheringForm.tsx` return the difference without subtracting 1. Move the days in the tests of the native field in `gatherings.integration.test.tsx`, where 14 March 2027 is refused for the first day 14 March 2027, and in `client/e2e/touch.e2e.ts`. Verify that both files pass.
- [x] 3.6 For a deadline of 1 day, show `gathering-deadline-ahead` instead of `gathering-deadline-sentence` below the field. Verify with a test for 1 day in `gatherings.integration.test.tsx`.

## 4. Documentation

- [x] 4.1 In `docs/arc42/12-glossary.md`, define "Deadline for responses" as the optional number of days from the last day to answer to the first day of a gathering, and say that a member can answer until the end of the last day to answer and then only decline until the gathering begins. Verify that `python3 dev/markdown_links.py` prints nothing.

## 5. Archive

The change `adapt-fields-to-pointer` is archived before this one, as [design.md](design.md) says.
