# Design

## Context

`client/src/routes/sign-in/index.tsx` reads the secret from the fragment with `useFragmentSecret`. Without one it shows `RequestSignIn`, with one `ConfirmSignIn`. Both put `PageTitle` above a `Section` and show failures as paragraphs with `role="alert"` or `role="status"`. After a successful request `RequestSignIn` adds the sentence `sign-in-sent` below the button and the focus stays on the button. `ConfirmSignIn` swaps its content for `sign-in-invalid` and "Neuen Link anfordern" when the server answers 401.

`client/src/components/RouteError.tsx` is the `defaultErrorComponent` of the router in `client/src/router.ts`. It renders inside `RootLayout`, so below the navigation when an organizer is signed in. It shows `PageTitle` with `error-page-title`, a paragraph `error-unexpected` with `role="alert"` and a retry button outside any section. Its retry resets failed queries and invalidates the router.

`RootLayout` moves the focus to `[data-arrival-focus]` or the `h1` only after a change of the path. The sign-in steps change no path, since the fragment of `/sign-in` is the secret of a link. `LoadFailed` in `client/src/components/` shows the pattern for an error `Alert` with a retry. `Alert` sets no role, so a live region that exists before its content announces it, as the requirement "Alert" of `user-interface` asks.

The prototype is `v9-1/sign-in.html` with `#sent`, `#link`, `#error` and `#invitation` in the redesign folder that the local instructions name. Its brief is `pages/sign-in.md`.

## Goals / Non-Goals

**Goals:**
- Request, sent state, confirmation, expired link and error page carry their heading inside a section, with the texts and buttons of the prototype.
- Each step of the sign-in names its own focus target.
- Failures of sending and confirming are error alerts.

**Non-Goals:**
- The text of the sign-in mail, including the sentence about the device. It belongs to the redesign of the mails.
- A new personal link by mail address for members, a contact on the page of an invalid link, the name of the ensemble in the header.
- The page of an invalid personal link, which is already built.
- Any change to the server, the limits on requests, sessions or the database.
- A link "English" in place of the language select, as the prototype draws it.

## Decisions

### The prototype decides layout and texts, never scope

Every feature of the pages today stays, also where the prototype does not draw it. A requirement of `user-interface` wins over a detail that the prototype breaks by accident. Day and time would be chosen with a date picker and a time field, though these pages have neither. These decisions come from the issue.

### Steps inside the page, not addresses

The sent state, the expired link and the return to the request are states of the components, not fragments or routes. A fragment such as `#sent` would read as the secret of a link and open the confirmation. Since no route changes, `RootLayout` moves no focus, so each step focuses its own target. Not architecturally significant, because an operator and a running instance see the same API and routes.

### Focus targets

- After a successful request: the heading "Sieh in dein Postfach", as the issue decides.
- After "Andere Adresse eingeben": the mail field, which keeps the address entered before. The organizer wants to correct or replace the address, and keeping it lets them fix a typo.
- When the expired link replaces the confirmation: its heading "Dieser Link gilt nicht mehr", because the whole content of the section changed.
- After "Neuen Link anfordern": the heading "Anmelden", because the whole page changed from confirmation to request.

Headings that take focus carry `tabIndex={-1}`, as `PageTitle` already does.

### The sent state is its own component

A component next to `RequestSignIn` under `client/src/routes/sign-in/-components/` shows the sent state, and `RequestSignIn` switches between form and sent state. One file holds one component, as `AGENTS.md` asks.

### Failures as error alerts in a live region

The failure of sending and of confirming is an `Alert` with the variant `error` and the text `error-unexpected`, inside an element with `role="alert"` that exists before the failure. This follows the requirement "Alert". The form locks its field and button while it sends, as `useSubmission` already gives with `pending`.

### Error page follows "Place of the main heading"

`RouteError` shows the heading "Die Seite lädt gerade nicht" inside a `Section` with the text and the button, when no organizer is signed in. With a signed-in organizer, which `useOrganizer` reports and `RootLayout` uses to show the navigation, the heading stands above the section. The text keeps an assertive announcement. The retry works as today. The prototype draws the error only on a page without navigation. Placing the heading above the section on pages with navigation follows the requirement and is no break of the prototype.

### Own keys for new texts

The error page gets `error-page-text`, because about twenty places use `error-unexpected` and keep its wording. `error-page-title` changes to the heading of the prototype. `error-retry` already reads "Erneut versuchen". The sign-in gets keys for the introduction, the heading and button of the sent state and the heading of the expired link. `sign-in-sent` and `sign-in-invalid` change to the texts of the prototype. English texts follow the German ones in meaning.

### Language switcher stays a select

The prototype draws a link "English" in the header. The switcher today is a `NativeSelect` with the standard height and `lang` on each option, and the issue decides that nothing else is built there. A test proves `lang` on the entry "English" if none does yet.

### Architecture

No decision is architecturally significant, since operators and running instances see the same server, API and routes. The change drafts no decision record. No arc42 section changes: `docs/arc42/06-runtime-view.md` describes the sign-in sequence of requests, which stays the same.

## Risks / Trade-offs

- [The error page serves every route] → A test renders it with and without a signed-in organizer, and the builder views it on the sign-in page, the response page and a page of an organizer.
- [Steps change no path, so a reload of the sent state shows the request again] → Acceptable, the mail is on its way and the request is the natural start.
- [No reviewer has seen the sent state and the confirmation as images] → The builder views them and records evidence.
