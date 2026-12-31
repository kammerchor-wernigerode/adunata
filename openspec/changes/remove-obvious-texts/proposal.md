# Proposal

## Why

Several pages explain what people already see: a hint repeats the name of its checkbox, a line describes boxes that stand below it, a sentence asks for a press on the only button. These texts make the pages longer and hide the few hints that say something new.

## What Changes

- The form of a gathering loses the hints below both checkboxes "Not fixed yet", below the time fields and below the number of the deadline.
- The sentence below the deadline of that form no longer names the last day to answer, because the calendar beside the number shows it. With a longer deadline it reads "After this deadline, members can only decline.", in German "Nach dieser Frist können Mitglieder nur noch absagen." With a deadline of 1 day there is no sentence.
- The staffing block loses the line that explains its boxes.
- The form of a member loses the hints of "Active" and "Organizer", and the form of a section the hint of its list "Members".
- The response form loses the second line of "Only part of the time".
- The page that confirms a sign-in loses the sentence about the button.
- The response page of an ended gathering loses the sentence that the response can no longer change. After the deadline, the response page and the card of a project lose the sentence that only a decline is left.

No other text on screen, placeholder, tooltip or hidden description replaces them. The two checkboxes "Not fixed yet" keep their visible labels and get accessible names of their own, "Not fixed yet: places" and "Not fixed yet: start and end", because without the hints people who use a screen reader or voice control could not tell them apart. The names of all other fields and the behavior of all fields stay.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `gatherings`: the texts of the deadline, the sentence below it, the time fields and the checkboxes for the marks in the form.
- `responses`: the legend of the staffing block, the choice of a period, the page after the deadline and the closed link of an ended gathering.
- `projects`: the card of a gathering after the deadline.
- `member-roster`: the checkboxes "Active" and "Organizer" in the form of a member.
- `ensemble-sections`: the list "Members" in the form of a section.
- `organizer-access`: the page that confirms a sign-in link, which no requirement describes so far.

## Impact

- Components below `client/src/routes/` and `client/src/participation/ResponseForm.tsx`, with the tests that quote the texts.
- `server/locales/en.ftl` and `server/locales/de.ftl` lose the texts that nothing uses any more, and one text changes. Each gains two texts, the accessible names of the checkboxes "Not fixed yet".
- No change to the API, the database or a dependency.
