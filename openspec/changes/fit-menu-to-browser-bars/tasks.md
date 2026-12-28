# Tasks

Before the first task, read the brief for the navigation in the folder of the redesign that the local instructions name, with the prototype and the findings on the menu of a phone. A test with a safe area sets `--safe-left`, `--safe-right` and `--safe-bottom` on the root element. A test of motion pauses the animations and sets their time, and waits for no timer.

## 1. Page and safe area

- [x] 1.1 Set `viewport-fit=cover` in `client/index.html`, define the custom properties of the safe area and give `#root` its padding, page colour and height in `client/src/index.css`. Verify with an end-to-end test of "Safe area of the screen" in `client/e2e/frame.e2e.ts`, including the main heading that stays in place while a dialog opens.
- [x] 1.2 Keep `Sidebar`, `SkipLink`, `ActionBar` and `LegalFooter` clear of the safe area. Verify with end-to-end tests of the scenarios for the end of a page, sidebar, skip link, bar of a form and bar in a low window, and with the existing tests of the three elements unchanged.
- [x] 1.3 Limit width and height of `DialogContent` and `AlertDialogContent` by the safe area and move the limit of the height and the vertical scrolling there from `RemindLineUp.tsx`, `NewLinksQuestion.tsx` and `NotifyMembers.tsx`. Verify with an end-to-end test of "High dialog", and that `100dvh-2rem` stands in no file outside `client/src/components/ui/`.
- [x] 1.4 Add the rule on the safe area and on the dialog "Menu" under the bars, and the exceptions to the rule that layout follows its container, to the table of "User interface" in `docs/arc42/08-cross-cutting-concepts.md`, as the design words it. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Dialog "Menu"

- [x] 2.1 Make overlay and content of `client/src/components/ui/sheet.tsx` absolute, with a pseudo-element that draws the surface beyond the window, the inner element that scrolls and the scroll position that follows `scroll` and `resize`. Verify with end-to-end tests of "Surface of the dialog "Menu" under the bars" and "Place of the page behind the dialog "Menu"" in `client/e2e/navigation.e2e.ts`.
- [x] 2.2 Give the dialog the width of the window without an edge in a window at least as high as wide and narrower than 30rem and in every window narrower than 19rem, and 18rem plus the safe area elsewhere. Adapt the existing tests in `client/e2e/navigation.e2e.ts` that expect 288 px, a backdrop beside the dialog or an edge at 390 px, that press beside it there, or that measure or scroll the content element. Let the edge follow the measured width. Verify that the tests pass at the limits the specification names, and with an end-to-end test of "Full width in a low window".
- [x] 2.3 Slide the dialog with keyframes on `translate`. Verify with an end-to-end test that reads the keyframes of the running animation and finds `translate` and no `transform`, on opening and on closing, and that no animation runs with reduced motion.

## 3. Colour around the page

- [x] 3.1 Replace the rule for `html` in `client/src/index.css` with the shared rule for `html` and `body` and mark the leaving overlay in `sheet.tsx`. Verify with end-to-end tests of "Colour around the page while a dialog opens and closes" for the dialog "Menu" and one question, and of the room of the scroll bar at 390 px and 768 px in `client/e2e/frame.e2e.ts`.

## 4. Whole change

- [x] 4.1 Run the whole end-to-end suite where the services of the worktree allow it, with `client/e2e/overlays.e2e.ts` for the Content Security Policy, and view the dialog, a form, a list and another dialog at 390 by 844 px and at 844 by 390 px beside the prototype. Verify that no test fails and that no difference to the prototype remains unexplained.
- [x] 4.2 Name the open checks in the report from which the pull request is written: a real iPhone, upright and sideways, with the dialog "Menu" and one page each with a form, a list and a question such as "Delete Anna Bergmann?", and the scaling of the other dialogs in Chrome 133. Verify that the report names both.
