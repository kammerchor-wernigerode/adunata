# Tasks

## 1. Answer of the API, together with the forms

- [x] 1.1 Add a layer around the API that replaces the plain text body of an answer with a status from 400 to 499 by an empty list of errors and keeps the status. Remove the two notes on a plain text answer from the OpenAPI descriptions of a gathering and generate the document and the client again. Verify with integration tests of the server for the scenarios of the delta of `service-operation` and that the check of the generated code passes.
- [x] 1.2 Describe this answer in the section "Validation and error handling" of `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Reason to message

- [x] 2.1 Add the texts of `design.md` to both catalogs, and remove the four unused keys. `error-unexpected` keeps its text until task 4.7. Change the tests of the controls that quote it to the new sentence. Verify that the changed tests pass.
- [x] 2.2 Add the type `Message` to `l10n/translate.ts` and `lib/refusal.ts` with the table of all codes, the message of a refusal and the message of an answer. Verify with unit tests for each row of the table of answers in `design.md`, for an entry of the caller that wins and for a code that the client does not know.
- [x] 2.3 Add the test that turns every code of the generated `ErrorCode` into a text of each catalog. Verify that it fails when a text is missing in one catalog, and that `pnpm run build` fails when the table lacks a code.
- [x] 2.4 Describe the mapping and the failures without a reason in "Validation and error handling" and the rule on the state of a component in "Localization" of `docs/arc42/08-cross-cutting-concepts.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Controls without a field

- [x] 3.1 Let `useSubmission`, `useDialogSubmission`, `useRetry` and `QuestionDialog` take an action that returns true or a message, and return the message in place of `failed`. Put the focus of a question on "Back" unless the message is the one for a request without a usable answer or `error-failed`. Verify with tests of `DestructiveQuestion` for a named reason, for status 500 and for a thrown error, and with the scenarios of "Focus after a refusal without a field".
- [x] 3.2 Name the reason in the controls of a gathering and of an invitation: `NotifyMembers`, `RemindPending`, `MailNotice`, `TakeOffGathering`, `TakenOutList`, the line-up of a gathering, the page of an invitation, the deletion of a gathering. Verify with integration tests for a refusal in each kind of container, which are a dialog, a question, a section and the bar, and for each text that a control passes itself, such as a deleted gathering and a member taken out. The type of an action covers the rest.
- [x] 3.3 Name the reason in the controls of a project: `RemindLineUp`, `ProjectLinkSection` with its texts for a count of 0, `AskedLineUp` with its text for an inactive member, `RemoveFromLineUp`, the line-up of a project and the deletion of a project. Verify with integration tests for the changed scenarios of the delta of `projects`, a deleted project and a member who left it. The page stays open after a status 404 that follows an action, also when a read of the member answers 404.
- [x] 3.4 Keep the message in `useInvitationSend` and show it in `CheckStep`, with `invite-send-failed` in place of `error-unexpected`. Verify with integration tests for the refused invitations of the deltas of `invitations` and `projects` and that the tests in `jumps.integration.test.tsx` pass.
- [x] 3.5 Name the reason in the deletion of a member and of a section, in the buttons that move a section, in the sign-out and in both steps of the sign-in. Verify with an integration test that moves a deleted section, and that the tests of the sign-in and of the account menu pass.
- [x] 3.6 Keep the message in `useOverviewDownload` in place of the state `failed`, for the statuses 401, 404 and 500 with its identifier and for every other failure, and check the session again after a 401. Verify with integration tests for the changed scenarios of "Alert after a failed download of the overview" in the delta of `responses` and that the other tests of the download pass.
- [x] 3.7 Keep the message in `CalendarDownload`. Verify with integration tests for the added requirement "Failed download of the calendar file" of the delta of `responses`, for status 404 and for status 500 with its identifier.

## 4. Forms

- [x] 4.1 Let `schemaResolver` return the code as the message without a describing function, and add the shared step that stores a refusal of the server with its conflict and reads it back while rendering. Verify with the changed unit tests of `schemaCheck.ts`.
- [x] 4.2 Move the forms of a project and of a section to it and replace their mappers by tables. Watch the description of a project, so that its count follows the value. Verify with tests for a taken name, a deleted section, an empty list of errors, and a count that changes from 2010 to 2009 when the organizer deletes one character.
- [x] 4.3 Move the form of a member and `NewLinksQuestion` to it and give the language a place for its error. Verify with tests for the scenario of the delta of `member-roster`, a deleted member, an empty list of errors, and that the message of the server at the role stays when the organizer changes the active member.
- [x] 4.4 Move the form of a gathering and `JoinCheckStep` to it, with the names of deleted projects stored at the refusal and a table that also holds the codes of the form for its times, and put the focus on the pressed button when no field explains the refusal. Verify with tests for a time zone that the server refuses, an end that is not after the start in two time zones, an ended gathering, a deleted gathering, two deleted projects in one refusal, an empty list of errors, a failure after the server took the save from the step, and that the other tests of the step "Check the change" pass.
- [x] 4.5 Move the settings and their question to it. Verify with tests for a locked value, a changed period and an empty list of errors.
- [x] 4.6 Move the response form to it and let a failed save carry a message, on the page of a personal link, on a card of a project and on the page of an invitation. Give an asked member on a card its own text for a passed deadline. Verify with integration tests for the added requirements "Response through a link that no longer opens the gathering" and "Late response of an asked member on a card" of the delta of `responses` and an empty list of errors.
- [x] 4.7 Change the text of `error-unexpected`, let `noAnswer` in `lib/refusal.ts` and the page for an error of a route use it and remove `error-page-text`. Change every remaining test in `client/src/` and `client/e2e/` that quotes the old sentence. Verify that a search for "went wrong" and "schiefgegangen" in `client/` and `server/locales/` finds nothing and that the changed tests pass.

## 5. Switch of the language

- [x] 5.1 Keep a message in place of translated text in every component that `design.md` names under "A message is an id with its arguments". Verify with integration tests for the scenarios of "Shown message after a switch of the language", at least one for each component that #647 names.

## 6. Whole change

- [x] 6.1 Run `openspec validate name-refusal-reasons --strict` and `python3 dev/markdown_links.py`. Verify that the first reports the change as valid and the second prints nothing.
- [ ] 6.2 Let CI run every check on each of the three pull requests. Verify that it passes.

## Workflow follow-up

- Close #397 and #647 with the last pull request.
