## Why

Reviews of merged pull requests left small points where a spec and the code disagree or where a control lacks a link to its hint. Together they mislead the next reader of the specs and make three controls harder to use with a screen reader.

## What Changes

- `responses`, "Outcome of the remind action": the page shows the number of reminders sent, as the catalogs say with "One reminder sent.", in German "Eine Erinnerung gesendet."
- `mail-delivery`, scenario "Rules of the style": the dark label of the button is the one rule with `!important` that sets the text colour of the button.
- `user-interface`, "Links": the requirement covers links on pages. Links in a mail follow "Colour scheme of the HTML part" of `mail-delivery`.
- `user-interface`, "Edges and corners": an entry of the places field keeps its corner radius of 0.4rem and the requirement names it.
- `user-interface`, "Primary colour": the list names the bar that runs down while a deletion can be withdrawn.
- `responses`, "Calendar file on the response page": the hint below the button describes the button. The code links it with `aria-describedby`.
- `localization`, "Language of the browser client": the label "Language", in German "Sprache", names the radio group in the account menu.
- `responses`, "Beds": the fields for the number of beds and for free seats are both `required`. Today only the field for free seats is.

No text, colour, radius or weight on a page or in a mail changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `responses`: outcome of the remind action, calendar hint and required number fields
- `mail-delivery`: exception for the dark label of the button
- `user-interface`: links, edges and corners, primary colour
- `localization`: name of the language group in the account menu

## Impact

- `client/src/routes/invitation/-components/CalendarDownload.tsx`
- `client/src/components/AccountMenu.tsx`
- `client/src/components/ResponseForm.tsx`
- Specs only for the remaining five points. Out of scope are a limit for reminders and checks with real screen readers.
