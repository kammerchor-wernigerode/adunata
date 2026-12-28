# Design

## Context

See [proposal.md](proposal.md) for the motivation.

The server computes the day in one place, `ResponseDeadline::last_day_to_answer` in the domain of Planning. `has_passed` and the check for `deadlineInPast` build on it. Participation, the mails and the pages for members read `lastDayToAnswer` and `deadlinePassed` and compute nothing themselves.

The client computes the day only in the form of a gathering, because the form names it before anything is stored. The rule sits in three places there:

- `lastDayToAnswer` in `deadline.ts` turns a number into a day.
- `daysBetween` in `GatheringForm.tsx` turns a day from the calendar or the native day field back into a number and subtracts 1.
- The last day that the calendar and the native day field accept is `lastDayToAnswer(chosenFirstDay, 1)`, so it follows the function.

## Goals / Non-Goals

**Goals:**

- Server and client give the same day for every first day and every number of days.
- In the form, a day picked in the calendar gives the number that leads back to that day.

**Non-Goals:**

- A migration or a conversion of stored numbers of days.
- New texts. The question in the form is right once the day is. The sentence is too, except for a deadline of 1 day, where the form uses a text it already has in the catalogs.
- A deadline of 0 days.
- A change to gatherings without a deadline. They take responses until the first day begins, as today.

## Decisions

### Last day to answer is the first day minus the number of days

The issue decides this. A deadline of 1 day before a Friday ends with the Thursday. The alternative is to keep the rule and explain it in the form, but then the number an organizer enters would still differ from the days they count.

No record and no section of arc42: this is behavior, and the capability `gatherings` holds it.

### Members can answer until the end of that day

The issue decides this too. `has_passed` keeps its comparison, so the deadline passes when the day after the last day to answer begins in the time zone of the instance.

With a deadline of 1 day that moment is the beginning of the first day. Such a gathering never has a time in which a member can only decline, because `begun` wins over `deadlinePassed` in the order of states that `responses` defines. This follows from the two decisions of the issue and needs no code on the server. The form leaves out "After that, members can only decline." for 1 day, because nobody could decline after that day. It shows `gathering-deadline-ahead` instead, which names only the day.

No record and no section of arc42, for the same reason as above.

### Stored numbers stay

The issue rules out a migration. A gathering with a deadline gets one more day. If its last day to answer was yesterday under the old rule, it takes responses again until the end of today. The check for an unchanged last day compares two days that the same rule computes, so an organizer can still change the title of a gathering whose deadline has passed.

No record and no section of arc42: the change leaves the schema and the way of migrating as they are.

### Server and client keep one function each

The form needs the day without a request, and the server decides. Both functions exist and each loses the extra day. A shared source for a single subtraction would cost more than it saves. Tests with the same days on both sides hold them together: 14 March 2027 with 7 days gives 7 March and with 1 day gives 13 March.

No record and no section of arc42: the structure stays as it is.

### Archive after `adapt-fields-to-pointer`

The change `adapt-fields-to-pointer` is merged and not archived yet. It modifies "Selectable days of the deadline calendar" and adds "Last day to answer in a native day field", both with the days of the old rule. The delta of this change builds on its texts and modifies both, so `adapt-fields-to-pointer` is archived first. In the other order the old rule would return to the capability.

No record and no section of arc42: this concerns only the artifacts of this change.

### Capability `projects` stays unchanged

Its scenarios name a last day to answer directly or say that a deadline has passed. None derives a day from a first day and a number of days.

No record and no section of arc42: this concerns only the artifacts of this change.

## Architecture documentation

Section 12, the glossary, is the only section that changes. The entry "Deadline for responses" leaves open whether the last day to answer is the named day or the day before it. It gets a definition that names the last day to answer. Sections 8 and 10 mention the deadline only as an example and stay correct.

## Risks / Trade-offs

- [Tests that set a passed deadline relative to today set the last day to answer to today under the new rule] → They need one more day of deadline or a first day one day earlier. The tasks name them.
- [Mails already sent name the old, earlier day] → Members who follow them answer in time. Nothing to do.
- [The form converts in both directions, so a change of only one direction shifts the number by one] → The test that picks a day in the calendar checks the number.
