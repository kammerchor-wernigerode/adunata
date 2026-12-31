# Tasks

## 1. The focus survives the button

- [x] 1.1 Let the button in `MailLineUp.tsx` move the focus to the main heading when it is removed while it holds the focus. Verify with tests in `projects.integration.test.tsx` next to "leaves only "Back" and then focuses the main heading when a lost answer leaves no recipient" that hold the read of the line-up until the focus is back on the button: "Notify line-up" and "Remind line-up" leave with the focus, which fail without the fix, and "Notify line-up" leaves while the link that edits the project has the focus, which stays there. Let the page keep its scroll position, with a test that fails without `preventScroll`.
- [x] 1.2 Let `onCloseAutoFocus` in `MailLineUp.tsx` decide by whether the button is in the document. Verify with a test in the same file that fails without the fix, in which the read finds nobody left after "Back" was pressed and before the dialog gives the focus back, and that ends with the focus on the main heading and without a scroll. Let the handler move the focus only when nothing holds it. Verify with a send answered with status 401, after which the field of the sign-in page keeps the focus.
