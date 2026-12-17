## 1. Dialog stays open during the send

- [x] 1.1 In `client/src/routes/_organizer/projects/-components/RemindLineUp.tsx`, make `onOpenChange` ignore a close while `pending` is true and give "Back" `disabled={pending}`, as design.md decides. Keep the ref `sent` and the success path. Verify with the tests of 1.2 to 1.5.
- [x] 1.2 In `client/src/routes/_organizer/projects/projects.integration.test.tsx`, replace the test "returns the focus to its button on a later cancel after a send that ended behind a closed dialog" with one that holds the POST open, presses Escape and asserts the dialog stays open, then answers 201 and asserts the dialog closes and "2 reminders sent." holds the focus. Verify that the test fails against the current `RemindLineUp.tsx`.
- [x] 1.3 Add a test that holds the POST open and asserts "Back" and "Send reminders" are disabled, that a click on "Back" and a pointer down outside the dialog leave it open and that the button "Remind line-up", taken before the dialog opened, has `aria-disabled="true"`. Verify that it fails against the current `RemindLineUp.tsx`.
- [x] 1.4 Add a test that holds the POST open, presses Escape, then answers 500 and asserts the dialog is still open with "Something went wrong. Try again." in its `role="alert"` region, and that "Back" then closes it and returns the focus to "Remind line-up". Verify that it fails against the current `RemindLineUp.tsx`.
- [x] 1.5 Extend the test "closes with Escape and returns the focus to its button" or add one so that "Back" and a click outside without a send also close the dialog and return the focus to the button with no request. Verify that `pnpm run test:integration` passes in `client/`.

## 2. Test of the counts

- [x] 2.1 Rewrite the test "counts the same recipients on the button, in the dialog and in the notice" as design.md decides: its POST answers the literal `{ "count": 3 }`, the button reads "Remind line-up (2)", the dialog names "Ben Adler and Clara Grün" and the notice reads "3 reminders sent.". Rename it to say so. Verify that it fails when `RemindLineUp.tsx` builds the notice from `recipients.length`.

## 3. Architecture documentation

- [x] 3.1 Update the section "Personal links" of `docs/arc42/08-cross-cutting-concepts.md` as design.md describes, following the skill `arc42`. Verify that the section says "reminding a gathering" where it means that, lists the reminder of a project among the writers that notify an invitation and names "Invite again" and the reminder of a project for a member whose link was revoked.
- [x] 3.2 Update the section "Inviting members to a project" of `docs/arc42/06-runtime-view.md` as design.md describes. Verify that it links to the projects specification for the recipients, states no recipient rule of its own, says that "Resend" mails one member and has a step row for the reminder of a project that says it skips "Check" and "Ask" and answers 201 with the count 0 when nobody is to be reminded, and that `python3 dev/markdown_links.py` prints nothing.
