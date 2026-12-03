# Tasks

Read first: `pages/README.md`, `pages/forms.md` and `pages/aus-dem-fundament.md`, and the prototypes `v9-1/gathering-form.html` with `#tage-1`, `#tage-7` and `#tage-14` and `v9-1/member-form.html` with `#sicher`, in the redesign folder that the local instructions name.

## 1. Form of a gathering

- [ ] 1.1 Show `DayStrip` below the fields of the first and the last day while both are set
- [ ] 1.2 Rewrite the deadline: question, hint "Leer heißt keine Frist.", sentence of the last day to answer from the form, calendar kept
- [ ] 1.3 Restyle `PlacesField` to the prototype without changing its behaviour
- [ ] 1.4 Replace the refusal paragraph with an `Alert` of the kind error inside a region with `role="alert"` that exists before the failure
- [ ] 1.5 Lock every field, both calendars and every button while a save runs
- [ ] 1.6 Keep the row of the deadline inside the page at 390 px with 200 % text
- [ ] 1.7 Update the texts in `server/locales/de.ftl` and `en.ftl`
- [ ] 1.8 Extend the integration tests with the scenarios of "Day strip in the form", "Texts of the deadline in the form", "Refused save" and "Form while it saves"

## 2. Form of a member

- [ ] 2.1 Add the hint of "Aktiv" and connect it with `aria-describedby`
- [ ] 2.2 Change `error-mail-invalid` in both catalogues and check the 2 px edge of an invalid field
- [ ] 2.3 Replace the refusal paragraph with an `Alert` of the kind error and lock the fields while a save runs
- [ ] 2.4 Rebuild `DeleteMember` as a section "Mitglied löschen" with the sentence of the prototype and the button that withdraws for ten seconds, with number, bar, warning alert, "… bleibt." and the error alert of a refused deletion
- [ ] 2.5 Send the deletion only when the period ends on the open page and keep the navigation state `deleted`
- [ ] 2.6 Remove `member-delete-confirm` and `member-delete-yes` and add the new texts in both catalogues
- [ ] 2.7 Replace the test "asks before it deletes a member" with the scenarios of "Delete members" and "Withdraw instead of confirm", using fake timers

## 3. Evidence and write back

- [ ] 3.1 Take screenshots of both forms in light and dark mode, the gathering form with 1, 3, 7 and 14 days and the member form during the deletion, at 390 px and 1280 px with 200 % text, with test data only. Put them next to the prototype in the redesign folder for comparison and record the evidence in the pull request
- [ ] 3.2 Name as open in the pull request what needs real devices: Android with its backspace and word suggestions in the places field, VoiceOver in Safari and NVDA at slow speech for the withdrawal, Windows in contrast mode and the largest text on a phone
- [ ] 3.3 Write back to the redesign folder before the merge: the section "Stand nach dem Change" in `pages/forms.md` and the line of #149 in `pages/README.md` with "PR folgt" until the number exists, what passes on to other pages in their briefs and what holds for every page under "Für alle Seiten". These files are outside the repository
