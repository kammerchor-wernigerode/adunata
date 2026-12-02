# Tasks

Each group is one commit that passes `factory/checks.sh` on its own, so catalogue keys, code and tests move together.

## 1. Gathering and title in the first section

- [x] 1.1 Give `PageTitle` a form that renders inside a section and a separate title for the browser tab. Verify with a test that the `h1` sits inside the section and still takes the focus after a route change.
- [x] 1.2 Build the first section of the response page with place, month and year in italics, title, day strip and description, for every state. Verify with a test for the order and with the existing test of the italic place.
- [x] 1.3 Move the invalid link into one section with the heading and the text of the prototype. Replace both catalogue texts in German and English. Verify with the test of the invalid link.
- [x] 1.4 Give the language switch the default height of `NativeSelect`. Verify with a test that its select is at least 2.75rem high.
- [x] 1.5 Start the services of the worktree and the app, open the response page with test data and stop for review in the browser.

## 2. Questions in order and the period

- [x] 2.1 Let `ResponseForm` start without a status for a pending invitation and reveal the further questions after the first choice, only the comment for "Nein". Verify with tests for the first visit, accept and decline.
- [x] 2.2 Put the date picker and the time field behind the choice "Die ganze Zeit" or "Nur zeitweise", as two `fieldset` pairs with the defaults of the prototype, the one-day form with time fields only and the preview with `PresenceBar` and `DayLabels`. Verify with tests for 1, 3, 7 and 14 days.
- [x] 2.3 Keep untouched ends unstated. Verify with tests that saving untouched values sends the stored ones.
- [x] 2.4 Check the order of arrival and departure, disable the days before the arrival in the date picker of the departure, announce a moved day and focus the first invalid field on save. Verify with tests for each scenario of the requirement.
- [x] 2.5 Rename the questions for the counts and the comment, remove both hints for organizers, put the sentence on changes above "Antwort speichern" and use "bis einschließlich" on the page. Remove the unused catalogue keys and their tests. Verify with the tests of the notice.
- [x] 2.6 Let the choice groups and fields wrap. Verify in the end-to-end test that the form scrolls only vertically at 390 px with 200 % and at 320 px with 150 %.

## 3. Saved, returned and closed views

- [x] 3.1 Show the summary with success alert, values, sentence on the deadline and "Antwort ändern" after a save, and focus its heading. Verify with a test, including the own name under "Dabei" after the refetch.
- [x] 3.2 Show the summary "Deine Antwort" on return and the form with every stored value after "Antwort ändern", with the focus on the question. Verify with a test.
- [x] 3.3 Build the deadline view with heading, own response, "Ich sage ab" and "Absage speichern", and the view of a member who already declined. Verify with tests.
- [x] 3.4 Build the views of cancelled, begun and ended with their texts and the tab title "Abgesagt: ". Verify with tests.
- [x] 3.5 Show a failed save and a failed calendar download as error alerts in live regions present before the alert. Verify with tests that the region exists before the failure.

## 4. Attendees and organizer page

- [ ] 4.1 Show "Dabei" and "Vielleicht" as `h3` with a `ul` each and keep the "more" button per list. Verify with the attendee tests.
- [ ] 4.2 Keep the form of the organizer page open after a save, with a success alert above the save button, and show results and failures of the link section as alerts. Verify with the organizer tests.

## 5. Documentation and evidence

- [ ] 5.1 Update the end-to-end test to the new flow. Verify with `pnpm run e2e`.
- [ ] 5.2 Look at every state for 1, 3, 7 and 14 days, light and dark, at 390 px and at 1280 px with 7 days. Verify with screenshots from the worktree stack with invented test data.
- [ ] 5.3 Run `factory/checks.sh`. Verify that it passes.

## Workflow follow-up

- Write back to the redesign notes before the merge: the state after the change in the brief of the response page, what passes to other pages in their briefs, and what holds for every page in the shared notes.
- Name in the pull request what only people with real devices can check.
- Archive the change in a pull request of its own after the merge.
