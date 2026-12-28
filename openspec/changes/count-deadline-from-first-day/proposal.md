# Proposal

## Why

The deadline for responses ends one day earlier than an organizer expects. The form asks "How long before the first day does the deadline end?", but a deadline of 1 day before a Friday makes Wednesday the last day to answer, not Thursday.

## What Changes

- The last day to answer is the first day minus the number of days of the deadline. Today it lies one more day before that.
- Members can still answer until the end of the last day to answer. The smallest deadline stays 1 day.
- The calendar of the deadline in the form offers the days up to the day before the first day. Today it ends two days before it. The native day field on touch devices takes the same days.
- With a deadline of 1 day the form no longer says that members can only decline after the last day to answer, because the gathering begins right after it.
- The API, the form, the pages and the mails name the new day, because they all show the day that the rule gives.
- The stored number of days stays as it is. The last day to answer of a gathering that already has a deadline moves one day later.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: "Deadline for responses" holds the new rule and its days, "Selectable days of the deadline calendar" and "Last day to answer in a native day field" end at the day before the first day and "Sentence about the last day to answer in the form" names the new day and drops its second part for 1 day.
- `invitations`: The examples of "Reminders end at the deadline" and "Last day to answer in mails" name the days of the new rule.
- `responses`: The examples of "Change a response", "Decline after the deadline" and "Last day to answer on the response page" name the days of the new rule.

## Impact

- Server: `ResponseDeadline::last_day_to_answer` in `server/planning/domain/src/gathering_details.rs`. The descriptions of `responseDeadlineDays` and `lastDayToAnswer` in the adapters of Planning and Participation change, and with them `client/openapi.json` and the generated client code.
- Client: `client/src/routes/_organizer/gatherings/-components/deadline.ts` and `GatheringForm.tsx` next to it.
- Documentation: the entry "Deadline for responses" in the glossary, `docs/arc42/12-glossary.md`.
- No migration, no new field and no new dependency.
