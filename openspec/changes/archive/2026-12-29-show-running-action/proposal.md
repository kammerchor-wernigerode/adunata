# Proposal

## Why

A button that started a request shows nothing but its disabled state. A download can run for 30 seconds without any sign, some actions have no guard against a second press, and a button that gets disabled loses the focus to the document. Issue #712 asks for one sign and one behaviour on every button that sends a request.

## What Changes

- The pressed button ignores further presses, keeps its colours and keeps the focus while its request runs. The rest of the form or the dialog locks at once, as today.
- From 1 second on a spinner stands in the pressed button for at least 500 milliseconds. Under reduced motion a running text such as "Saving …" stands there instead. A status region says the same text in both cases.
- The button is always as wide as the longer of its label and its running text.
- The catalog gets seven running texts in English and German.
- Dialogs, the arrows that move a section, the download of the overview, the calendar entry, the choice of a preselection and "Try again" follow the same rules, each with the special case that the issue names.
- "Cancel" keeps one shape on every form and is locked while the form saves.
- After "Resend" in a row of the overview a notice stands in the row and takes the focus.
- One store holds the running state and the last failure of every action. It replaces `isSubmitting`, the state written by hand and the hand-built stores for the sending of invitations and the download of the overview.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: rules for the lock, the focus, the sign, the texts and the announcement of a running request. The rules for a form that saves, for one request per press, for the question while its request runs, for the focus after a failed request and for the look of a disabled button change with them.
- `responses`: sign of the two downloads and the notice after "Resend" in a row of the overview.
- `invitations`: sign and lock while a preselection loads, and sign of a send after a return to the step "Check".
- `ensemble-sections`: lock and sign while a section moves.
- `projects`: a failed "Add to the line-up" keeps its text when the page changes to the view of a member of the line-up.

## Impact

- Client: `client/src/hooks/`, `client/src/components/`, every form, dialog and action in `client/src/routes/` and `client/src/participation/`, and the default options of the query client.
- Catalogs `server/locales/en.ftl` and `server/locales/de.ftl`.
- `docs/arc42/08-cross-cutting-concepts.md` and `docs/arc42/11-risks-and-technical-debt.md`.
- The shadcn component `spinner`. It needs no new package, because its icon comes from `lucide-react`.
- No change to the API, the database or stored data.
