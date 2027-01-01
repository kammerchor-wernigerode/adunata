# Tasks

## 1. Scroll position after a failed send

- [x] 1.1 Add end-to-end tests to `client/e2e/invite-again.e2e.ts` for the scenarios "Member unticked after a failed send" and "Window changes after the organizer scrolled up", with the helpers of that file. Prevent the focus of the checkbox on `mousedown`, choose a project name and a width of the window with which the question wraps differently for one and for two members, and assert that the height of the question changed and that the list kept its full height. Verify that both tests fail on the assertion about the scroll position before task 1.3.
- [x] 1.2 Add an end-to-end test for the scenario "Message and buttons higher than the dialog", with a send by pointer and one by Enter. Assert that message and buttons together are higher than the dialog. Verify that it fails on the position of the message before task 1.3.
- [x] 1.3 Change `client/src/routes/_organizer/projects/-components/AskedChoice.tsx` so that it scrolls by the five rules of the design. Verify that the new tests and all existing tests in `client/e2e/invite-again.e2e.ts` pass, among them "Lost room with a focused button" and "Failed sending".
- [ ] 1.4 Add an end-to-end test for the scenario "Second failed send" with a `fetch` that fails at once, and verify that it fails on the position of the second message. Then observe each new message in `AskedChoice.tsx` as the design describes, and verify that the test and all other tests in `client/e2e/invite-again.e2e.ts` pass.

## 2. Room beside a scroll bar

- [x] 2.1 Add an end-to-end test for the scenarios "Window grows again" and "Question that wraps beside a scroll bar" in a file of its own, with scroll bars that take up width through the `launchOptions` that `client/e2e/frame.e2e.ts` uses, because Playwright allows them only for a whole file. Share `openQuestion` and the other helpers it needs instead of copying them. Choose a project name with which the question needs one more line beside a scroll bar, and compare the result at several heights of the window around the limit. Verify that the test fails before task 2.2 because another part scrolls after the window has grown.
- [x] 2.2 Reserve the width of the scroll bar on the dialog in `AskedChoice.tsx` for one or two members, as the design describes. Verify that the test of task 2.1 and all tests in `client/e2e/invite-again.e2e.ts` pass, and that the dialog with three members has no `scrollbar-gutter: stable`.
