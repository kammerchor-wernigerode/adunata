# Design

## Context

See [proposal.md](proposal.md) for the motivation. Today the client learns of an ended session in these ways.

|Place|What it does|
|-|-|
|`client/src/app/expiredSession.ts`, wired in `client/src/router.ts`|Watches the query cache, clears the stored choices and navigates|
|`ProjectForm`, `MemberForm` (twice), `SectionForm`, `SettingsForm`, `GatheringForm`|Clear the stored choices and navigate|
|`client/src/hooks/useSubmission.ts`|Asks for the session again after every failure|
|`client/src/lib/session.ts`, used by `useInvitationSend`, `useOverviewDownload` and the page of an invitation|Asks for the session again|
|`client/src/participation/invite/ChoiceStep.tsx`|Clears the stored choices after a preselection|
|`client/src/routes/_organizer/route.tsx`|Redirects when no session exists|

Three constraints shape the approach.

- A request that a link sends before its press must not open the sign-in page. Only `client/src/lib/aheadOfPress.ts` knows whether the press has come. It turns such an answer into an error before the query cache sees it.
- `api` is the lowest level of the client. Code there cannot import the router or a store.
- `POST /api/sessions` answers 401 for an invalid sign-in link. That says nothing about a session.

## Goals / Non-Goals

**Goals:**

- A new form or button gets the handling without code of its own.

**Non-Goals:**

- The link "Download JSON" on the page of a member. The browser follows it itself, so the client never sees the answer. The same holds for "Download CSV" pressed with Ctrl, Cmd or Shift.
- The state `loading` that `sourceOf` gives an answer with status 401, which #709 replaces.
- The check of the session in `RouteError`. "Try again" loads the session as data of the frame and navigates nowhere.

## Decisions

### Two sources report to one mechanism

`client/src/app/expiredSession.ts` stays the one mechanism. It gets reports from two sources.

1. The watcher of the query cache, for every answer that goes through a query. It keeps the protection of requests before the press. For the query of the session it keeps the rule that only a change from 200 to 401 is an end. A first answer with 401 clears state with personal data and does nothing else.
2. A request function in `client/src/api/`, for everything else, which covers writes and direct reads. Orval calls it through `override.mutator` in `client/orval.config.ts`. It does what the generated body does today and reports a 401 to one listener before it returns the answer. The router registers the listener.

The four operations that answer with text, which are the catalog, the CSV file and both calendar files, use a second function with the same reporting. It keeps a body that is not JSON as text, whatever the status, so the page of a proxy keeps the text for its status. All other operations fail on such a body.

A generated query always passes a `signal`, and no direct read does. So the request function leaves a GET with a `signal` to the watcher. It also ignores `POST /api/sessions`. The download of the CSV file sends its request by hand and passes a `signal` for its time limit, so it calls the reporting part of the request function directly.

Rejected alternatives:

- A check in `useSubmission` or `messageOfAnswer`. Several forms and the direct reads pass neither, so the next one would be forgotten again.
- The request function alone. It cannot tell a request before the press from one after it.
- Turning every direct read into a query. The next direct read would slip through again.

### What the mechanism does

At the first report it does all of this synchronously, before the caller sees the answer: it notes the end, remembers the address, clears the state with personal data and starts the navigation to `/sign-in`. Once that page is open, it resets the query of the session and removes inactive queries, as the sign-out does today. Without the reset the route guard would take the old session as known.

Further reports until the next session change nothing, with two exceptions. A write adds the second sentence. A report on a page of the organizer area opens the sign-in page again, because another navigation can take the place of the one to `/sign-in` while that page loads. The reset of the session query gives such a report even when the other page loads without an answer 401. The same holds after a sign-out, still without a warning. A page outside the organizer area stays. An answer 200 of the session query ends this state and removes the warning.

A write can still run while the person signs out and in again, and its late answer 401 says nothing about the new session. So the request function counts the sessions of the tab. It notes the number before it sends a request and drops an answer 401 when the number has changed since. The mechanism raises the number when an answer 200 of the session query follows a noted end. The secret of the session cannot serve as identity, because no script can read its cookie. A check whether somebody is signed in was rejected, because it would also drop a valid answer 401. A query needs no number, because the sign-in cancels and removes the queries of the old session.

The sign-out uses the same function for clearing, navigation and queries. It notes a sign-out instead of an end, so an answer 401 that arrives later adds neither a warning nor an address. The state with personal data is the stored choices of an invitation, the view of the member list and the view of the overview.

The sign-in page opens also when the organizer has left the page that sent the request. Two scenarios in `invitations` and `projects` said otherwise. Staying would show a page whose next request fails, and the lost change would go unnamed.

### Callers end quietly

A caller that gets 401 ends its action without a text, without navigation and without clearing. `useSubmission` drops the failure `signedOut` and moves no focus. Forms that keep a refusal in their own state do the same. `useInvitationSend` forgets its send then. The option `checksSession`, `sessionHasEnded` and the check after each failure go.

### A write is every request that is no GET

The method decides. The check of a join is a POST that changes nothing, but it answers a press on "Save", so the sentence is still right. A read after a refused save adds no second sentence, because the issue ties it to the write.

### Place of the warning and of the address

Both live in one or two small Zustand stores in `client/src/access/`, because the route guard, the sign-in page and the sign-out use them.

- The warning stays in memory. It concerns only this tab, and a reload of the sign-in page may lose it. An entry of the history was rejected, because the redirect of the route guard can replace the entry and a late write has to add its sentence.
- The address goes to the local storage through `browserStorage` with `followOtherTabs`, because the link from the mail opens another tab. The address of the sign-in page was rejected, because a prepared link could then name a target. Clearing has to write an empty value. After a removed key, `persist` keeps the old state in the other tabs.

The remembered address is the path and the search of `router.latestLocation`, which is the page that loads if one does. The fragment stays out, because personal links carry their secret there. Adunata puts no name and no search term into its own addresses, but a person or another site can. So the search keeps only what `validateSearch` of the matched routes returns, and a path whose parameter is no number is not remembered. For that, the check of `sections` in the member list keeps only identifiers and `none`. The route guard remembers its target outside of a preload only.

One function decides whether an address may be used. It resolves the text against the own origin, demands the same origin and demands a match below the route `/_organizer`. It runs before storing and again before opening, because the storage can hold anything. The sign-in opens the address through the router, never through `window.location`.

### Sign-in page

`RequestSignIn` shows the `Alert` with `variant="warning"` between the paragraph `sign-in-intro` and the `FieldGroup`, with one `<p>` per sentence. Its id joins `aria-describedby` of the field after the intro and before the error of the field. The first sentence gets no live role, because it stands there from the start. The second can follow when a write answers after a load, so it lies in a region with `role="status"` that exists from the start. The first sentence reuses `error-signed-out`. The second gets a new key in `server/locales/en.ftl` and `de.ftl`.

### Architecture documentation

|Section|Change|
|-|-|
|5, important interfaces and white box of the client|Every generated call passes through the request function beside `api/generated`. The row `app` names the one reaction to an ended session, the row `access` its state.|
|8, State of the client|A row for the address to open after the next sign-in, in the local storage, with the reason. The rule about state with personal data names the one mechanism for an ended session and a sign-out.|
|8, End of the session|A new concept, because the client, the query cache and the request function share it: who reports an answer 401, which answers do not count and what the mechanism does.|

No decision needs a record. Section 5 holds the way of a request and section 8 the end of the session and the place of state, and no existing record changes.

## Risks / Trade-offs

- [A direct read that passes a `signal` would go unreported] → The rule stands in section 8 of the architecture documentation, and today no direct read does.
- [Two tabs whose sessions ended share one remembered address] → The last one wins. Both are pages of the organizer area.
- [An address stays in the local storage when nobody signs in again] → It holds only a path with identifiers. `docs/operating/personal-data.md` names it and its period.
- [Another tab that was open during a sign-out remembers its page again once it learns of the end] → That follows from the table of the issue. The address holds no name.
- [The change of `docs/operating/` makes the pull request wait for a person] → Accepted, because operators rely on that list for their privacy notice.
