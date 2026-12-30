# Tasks

## 1. Suggestions from gatherings

- [x] 1.1 Add `suggestions.ts` beside the form with the functions that count titles and places and return the suggestions for a typed text, as the design describes. Verify with unit tests in `suggestions.test.ts` for match before frequency, frequency between equal matches, a letter left out, case, two spellings, at most five, a chosen place in another case and a stored place with a comma

## 2. List and title

- [ ] 2.1 Add the shared component for the list with its keys and use it for "Title", with the list of gatherings from `useListGatherings`. Change existing tests of client and end-to-end tests that look for a `textbox` named "Title" and give tests that now request the list a handler. Verify with integration tests that the list stays closed on focus and after "Save & add another", that the arrow keys and Enter choose without a save, that Enter without a mark saves the typed title, that a refused save closes the list, that Escape keeps text and focus, and that role, name, active descendant and axe are right
- [x] 2.2 Invalidate the list of gatherings in `settle()` without waiting for it. Verify with integration tests that a save finishes while that list gets no answer, and that a list with status 500 leaves the form without a failure, without the warning about the last state and able to save
- [ ] 2.3 Add data that only give a field its suggestions to "State of a source of data" in section 8 of `docs/arc42/`. Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Places

- [ ] 3.1 Use the list in `PlacesField.tsx` and choose through `commitTyped`. Change the tests that look for a `textbox` named "Places (optional)". Verify with integration tests in `places.integration.test.tsx` that a chosen place becomes an entry with its announcement and an empty input, that a changed place keeps its position, that Enter without a mark and Tab with a mark add the typed text, that an entry opened for changes opens no list, and that the existing tests of the field pass

## 4. Real browser

- [ ] 4.1 Add an end-to-end test for the form that clicks a suggested place and finds only this entry with the focus in the input, and that at 390 px with text at 200 % finds the list inside the window, a long title wrapped, each suggestion at least 2.75rem high and no sideways scrolling. Verify that it passes and that it fails when the press on a suggestion takes the focus
