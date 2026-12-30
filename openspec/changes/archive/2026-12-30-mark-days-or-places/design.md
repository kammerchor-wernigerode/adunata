# Design

## Context

See proposal.md for the motivation. The current state that shapes the approach:

- Planning compares `GatheringSchedule` (days and places) before and after a save and announces a change. Participation compares `HeardSchedule` per member, stores it in `participation.heard_schedules` and names the changed parts through `ChangedParts`. A mark that is part of both types gets every rule of `gathering-changes` without a new path.
- Mails write days through `short_span` and `full_span` in `letters.rs` and places through `Texts::place` and `Texts::enumeration`.
- The client writes days through `useGatheringTimes`, `useGatheringSpan`, `GatheringTimes`, `GatheringSpan` and `shortSpan`, and places through `joinPlaces` in the gathering list, the overview, the response page and the card of a project.
- `calendar_with` knows no language, and neither do the two routes that serve the file.

## Goals / Non-Goals

**Goals:**

- One place per side decides how marked days and marked places read, so no page or mail forgets the word.

**Non-Goals:**

- No mark per place, per day or per time.
- No mark on values that follow from the days, such as the span of a project or the last day to answer.

## Decisions

### Decisions of the issue

These come from the issue and the answers in its comments and are fixed: two separate checkboxes with their German labels, required days, the word and its place, no preposition and no "vorläufig", marks visible to members everywhere, no mail for a new gathering, the question about a mail for a set and for a cleared mark, the unchanged sentences of the change mail, `STATUS:TENTATIVE` and the word in `LOCATION`, the marks after "Save & add another", the disabled checkbox without a place and the month before marked places.

### Marks are part of the days and the places

The marks belong to the schedule in both contexts: `days_probable` and `places_probable` in the details of a gathering, `GatheringSchedule`, `PlannedGathering` and `HeardSchedule`. `changed_parts` counts the mark of the days to the date and the mark of the places to the places. A separate event for a mark was rejected, because it would need its own state per member and its own rules for a waiting mail.

The names avoid `tentative`, which is the status of an answer. Planning drops the mark of the places when the list is empty instead of refusing the save, because the issue asks for a save without a mark. The database gets no constraint for this rule, because the domain is the only writer.

### One migration that ends the support of older releases

The next free migration adds `days_probable` and `places_probable` as `BOOLEAN NOT NULL DEFAULT false` to both tables. It raises the oldest version to its own number. An older release would store the state a member heard without the marks, so the newer release would later write a wrong "Previously". Stored rows of both tables get `false`, so an upgrade makes no member behind.

### The word comes from the catalog in two forms

Each catalog gets one message with a capital letter for the start of a line or value and one with a small letter for the middle of a text. Both take the marked value. A subject, a sentence, a notice and a text after a colon use the small one. Changing the case in code was rejected, because that is a rule of a language.

The helpers for the short form have callers of both kinds. `GatheringSpan` and the subtitles of a page start a line, while the notices after a save, "to {title}, {span}" and the option of a preselection stand within one. The caller therefore says which form it needs. The state `savedGathering` of the router and the types `AskedDecline`, `MemberGathering`, `ProjectPageGathering` and `InvitedGathering` carry the mark of the days too, because they carry start and end. Those with `places` also carry the mark of the places.

### A line below the strip carries the mark of the days

`GatheringTimes` shows a line for a gathering with times today. With marked days it also shows one without times, and `blockSpan` already forms its words, as in "March 12 to 14". This one component covers the rows of the list, the overview, the response page and the cards of a project. A mark inside the cells of the day strip or the date block was rejected, because the cells are too narrow and a screen reader reads the strip as one image.

### Parts that stay without a mark

The span of a project joins several gatherings, so a mark would say too much about the others. The month beside the places only orients, and the issue wants the mark there to hold for the places only. The last day to answer holds even when the days are only likely. A limit in a message about a field is a rule and no announcement.

### Checkboxes with equal names get a hint

The English label is "Not fixed yet" for both. A hint below each says what members read, in the pattern of the checkbox for other time zones in `TimeZoneChoice.tsx`, and gives each checkbox its own description for a screen reader. A longer label was rejected, because the issue fixes the German ones.

The form keeps the tick of the places as a value of its own and shows and sends it only while there is a place. The field of the places counts typed text as a place here. Otherwise the checkbox would lose its state while somebody edits the only place, and the Tab key would skip it after the first typed place. `PlacesField` therefore holds the checkbox, because only it knows the typed text.

### Preheader when only the mark of the places changed

"New place: Harz." would be wrong when the place was known before. The preheader then uses the existing text "Place changed.", which today serves a removed place. The answer to the issue fixes the sentence, the head and "Previously", and none of them is touched.

### English sentence of the cancellation mail

"in probably Harz" is no English, and the issue wants no preposition beside the word. The sentence therefore uses the existing text without a place, as the German one always does. The place line of the head shows the marked places.

### Calendar file in the language of the member

`LOCATION` holds a word now, so the file needs a language. Every file goes to one member, by mail or behind a personal link, so it takes the stored language of that member. Both use cases that serve the file return this language with the gathering. The language of the browser was rejected, because the file of the mail and the file of the page would then differ for the same entry.

### Documentation

- Section 5 of `docs/arc42/`: the event of a changed gathering in the tables of the building block view and the paragraph on what a member heard last name the marks. This section holds the decision on the marks as part of the schedule.
- Section 8: "Calendar file" says that the file is written in the language of the member and why, and the paragraph on mails that wait names the marks.
- Section 12: a new term for the mark, and "Change mail" names it.

No decision needs a record. Each one fits one of these sections or a specification, and none changes an existing record. [ADR 0026](../../../../docs/decisions/0026-calendar-file-attached-to-mails-about-a-gathering.md) stays true.

## Risks / Trade-offs

- [A page or mail names days or places without the shared helpers and misses the word] → The tasks name every caller, and the types of the client require the mark wherever they carry start and end.
- [A calendar shows `TENTATIVE` in its own way or not at all] → The mail and the page say it in words.
- [An older release refuses to start after the upgrade] → This is the documented behaviour before the first stable release, and the backup made before the update is the way back.
