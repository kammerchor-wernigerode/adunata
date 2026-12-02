# Proposal

## Why

The response page is the page most members ever see, and it still has the layout of the spike. The redesign foundation laid the shared rules and blocks. This change applies them to the response page first, closes the findings that reviewers and personas raised on it and sets the pattern for the other pages.

## What Changes

- The first section of the response page holds the place in italics with month and year, the title as the main heading, the day strip and the description.
- No option is chosen when a member opens a pending invitation. The other questions appear after the first choice. "No" asks only for the comment.
- "When are you there?" becomes a choice between "the whole time" and "only part of the time". The second one shows two labelled pairs of a date picker and a time field with defaults and a presence bar as a preview. A gathering of one day shows only two time fields.
- Departure before or at arrival marks the departure as invalid with a message below it and hides the preview. Saving moves the focus to the first invalid field. An automatic change of the day of departure is announced.
- The count of beds and of free seats each get a full question. The comment is one labelled field without a hint. A sentence on how long the response stays changeable stands right above "Save response".
- After saving, the form gives way to a success alert "Response saved" with the saved values, the sentence on the deadline and "Change response". A member who returns sees the same block titled "Your response" without the alert.
- After the deadline the section says that the deadline has passed, shows the member's response in a paragraph of its own and offers a button "I decline" instead of a choice group, then "Save decline". A member who already declined sees no button.
- Cancelled, begun and ended each get their own heading and sentence. The cancelled page names the browser tab "Cancelled: title" and says that nothing more is needed.
- "Who is coming" lists "Coming" and "Maybe" as headings with one list each.
- The invalid link puts its title in its section and gets the text of the prototype.
- A failed save, a failed calendar download and a failed action on the organizer page show an error alert in a live region that exists before its content.
- The two hints that only organizers read the comment and see the car are removed.
- One wording for dates of the deadline on the whole page.
- The language switch in the header grows to the height of a control.
- The page of an organizer for one invitation uses the same form. It keeps the form open after saving and shows a success alert.
- The calendar download stays as its own section.
- `user-interface` gains the two rules that wait for this page: a page about one gathering shows place, title and day strip, and a page without navigation carries its title in its first section.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: adds the rule for pages about one gathering and the rule for where a page carries its title.
- `responses`: the notice on the response page loses its two hints. The form asks first and reveals the questions after the first choice, offers the whole gathering or a period, and checks the order of arrival and departure. The confirmation and the view of a stored response, the states after the deadline and of a closed link, the attendee lists and the form of organizers change as described above.
- `invitations`: the page of an invalid link says that the member did nothing wrong and where to look for a newer link.

## Impact

- Client: `client/src/routes/invitation/` with its components and tests, `client/src/components/ResponseForm.tsx`, the organizer route for one invitation, `PageTitle`, `LanguageSwitcher`.
- Catalogues: `server/locales/de.ftl` and `en.ftl` gain and lose keys of the response page.
- Server: no change to routes, data or validation.
- Documentation: no section of `docs/arc42/` describes the layout of the response page. The quality scenario on the calendar by keyboard stays true.
