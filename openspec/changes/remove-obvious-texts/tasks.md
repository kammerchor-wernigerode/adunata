# Tasks

Each task removes the keys it names from `server/locales/en.ftl` and `server/locales/de.ftl` and adapts the tests that quote them. A test of a removed text asserts what the scenario of the spec says instead, and it goes where nothing is left to assert.

## 1. Form of a gathering

- [x] 1.1 Make the hint of `CheckboxWithHint.tsx` optional, rename the component and its file to `LabelledCheckbox`, and drop the hints of both checkboxes for the marks in `PlacesField.tsx` and `GatheringForm.tsx` with `gathering-places-probable-hint` and `gathering-days-probable-hint`. Verify in `marks.integration.test.tsx` that neither has an `aria-describedby`, and that "Start or end in another time zone" is still described by its hint.
- [x] 1.2 Drop `gathering-times-hint` from `GatheringForm.tsx`, so that a time field names only its error in `aria-describedby` and has none without an error. Verify both in `gathering-times.integration.test.tsx`.
- [x] 1.3 Drop `gathering-deadline-hint` from `GatheringForm.tsx`, change `gathering-deadline-sentence` to the texts of the requirement "Sentence about late declines in the form" and show it only for a deadline of more than 1 day. Keep `gathering-deadline-ahead`. Verify in `gatherings.integration.test.tsx` the sentence in both languages for 7 days, no sentence for 1 day and for an empty number, the day in the calendar in the first two cases and the question as the only description of the number.
- [x] 1.4 Give both checkboxes for the marks the accessible names of the requirement "Checkboxes for the marks in the form" through an optional name of `LabelledCheckbox`. Let `marks.integration.test.tsx` and `client/e2e/change-mail.e2e.ts` find the checkboxes by these names. Verify in `marks.integration.test.tsx` both names and both visible labels in both languages. Each name starts with its visible label, which stays as it is.

## 2. Other pages for organizers

- [x] 2.1 Drop `staffing-explanation` from `Staffing.tsx` and `StaffingSkeleton.tsx`. Verify in `overview.integration.test.tsx` that the legend directly follows the heading in a wide container, and that the tests of the skeleton pass.
- [x] 2.2 Drop `member-active-hint` and `member-organizer-hint` from `MemberForm.tsx`. Verify in `members.integration.test.tsx` that both checkboxes have no `aria-describedby` without an error, and that the tests of a refused role still find its reason as the description.
- [x] 2.3 Drop `section-members-hint` from `MembersField.tsx`. Verify in `sections.integration.test.tsx` that the fieldset "Members" shows its legend, the search, the choice "Show" and the status line and no hint.
- [x] 2.4 Drop `sign-in-confirm-text` from `ConfirmSignIn.tsx`. Verify in `sign-in.integration.test.tsx` that the description of the focused button "Sign in" is exactly "Confirm sign-in".

## 3. Pages for members

- [x] 3.1 Drop `response-when-partial-hint` and `response-when-partial-one-day-hint` from `ResponseForm.tsx`. Verify in `invitation.integration.test.tsx` that the option reads only "Only part of the time" for a gathering of one day and of several days.
- [x] 3.2 Drop `response-decline-only` from `client/src/routes/_public/invitation/index.tsx` and `ProjectCard.tsx`. Verify in `invitation.integration.test.tsx` and `project.integration.test.tsx` that the paragraph after the deadline holds only the sentence with the day and that the form offers only "I decline".
- [x] 3.3 Show no sentence for an ended gathering in `client/src/routes/_public/invitation/index.tsx` and drop `invitation-closed-ended`. Verify in `invitation.integration.test.tsx` that the section holds only the heading and the own response, and only the heading without a response, and that the tests of begun, cancelled and taken out gatherings pass unchanged.

## 4. Whole change

- [x] 4.1 Search `client/src`, `client/e2e` and `server/locales` for the removed keys and their texts in both languages. Verify that no removed key and no removed text is left. "Last day to answer: { $day }" stays as `gathering-deadline-ahead` for the page of a gathering.
