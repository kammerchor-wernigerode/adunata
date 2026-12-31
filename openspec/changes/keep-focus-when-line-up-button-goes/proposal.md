# Proposal

## Why

After a failed "Notify line-up" or "Remind line-up" the page of a project reads the line-up again in the background. When the organizer closes the dialog before that read returns and the read then finds nobody left to mail, the button that holds the focus leaves the page (issue #843). The focus falls to the body of the page, so a person with a keyboard or a screen reader has to start again from the top.

## What Changes

- When "Notify line-up" or "Remind line-up" leaves the page while it holds the focus, the focus moves to the main heading of the page. The page does not scroll.
- The same holds when the read returns while the dialog is still closing.
- The main heading also takes the focus without a scroll when "Send invitations" leaves the section "Shortlisted", because both sections share the code.
- A focus on any other element stays where it is, also on the sign-in page that opens when the session ended during the send.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: where the focus goes when a button that mails the line-up leaves the page after its dialog closed, that it stays on the sign-in page after a session that ended during the send and that the page does not scroll when the button "Send invitations" of the section "Shortlisted" gives the focus to the main heading.

## Impact

- Client: `MailLineUp.tsx`, `ProjectShortlist.tsx`, `focusButtonOrPage.ts` and the new hook `useHandOnFocus.ts` in `client/src/routes/_organizer/projects/-components/` and the tests in `projects.integration.test.tsx`.
- Server, API, texts and dependencies stay as they are.
