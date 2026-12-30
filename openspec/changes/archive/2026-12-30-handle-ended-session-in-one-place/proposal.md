# Proposal

## Why

A session that has ended is handled in many places of the client, and each does it in its own way. The person lands on the sign-in page without a word about the end of the session or the lost change, and after signing in starts again from the list of gatherings.

## What Changes

- One mechanism handles an answer with status 401 to a request of an organizer, for loads and for writes. It opens the sign-in page at once and clears the state with personal data. No form, hook, button or page does either on its own.
- The sign-in page shows a warning that the person is signed out. After a refused write it adds that the last change is not saved.
- The client remembers the page the person was on, also when somebody opens an address of the organizer area without a session. The page opens again after signing in, also in another tab of the same browser.
- A sign-out leaves no warning and no remembered page.
- The control that sent the request no longer shows the text about the ended session.
- An answer with status 401 opens the sign-in page also when the organizer has left the page that sent the request, and when a preselection or a second read of the settings gets it. Both leave the person on the page today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organizer-access`: the warning on the sign-in page and the page that opens after signing in
- `user-interface`: the sign-in page replaces the text at the control after the session ended
- `invitations`: a refused save after leaving the form and a refused preselection open the sign-in page
- `projects`: a refused save after leaving the form of a gathering opens the sign-in page
- `responses`: a download refused with status 401 opens the sign-in page without an alert

## Impact

- Client: the request function of the generated API code, the reaction to an expired session, the route guard of the organizer area, sign-in and sign-out, `useSubmission` and the forms, hooks and pages that handle status 401 today
- Generated client code, which changes once because every call uses the shared request function
- One new text in both catalogs of `server/locales/`
- `docs/arc42/` sections 5 and 8 and `docs/operating/personal-data.md`, because the local storage holds one more value
- No change to the API, the database or the dependencies
