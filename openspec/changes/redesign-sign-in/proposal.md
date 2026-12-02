# Proposal

## Why

An organizer reaches every page of Adunata through the sign-in pages. Today they are short texts below a title on the page colour. After "Anmeldelink senden" one sentence appears below the button, the focus stays there and nothing says to open the link on the device the organizer wants to work on. Failures are bare paragraphs. A page that does not load shows a generic text outside any section, with no help for the next step. The redesign prototype gives these pages the structure of the response page.

## What Changes

- The request carries its heading "Anmelden", an introduction, the mail field and "Anmeldelink senden" inside one section. A failure of sending is an error alert. The form locks while it sends.
- A successful request replaces the form with the sent state: heading "Sieh in dein Postfach", the text of the prototype that keeps the answer neutral and says to open the link on the device to work on, and the button "Andere Adresse eingeben". The focus moves to the heading.
- The confirmation keeps its texts and its button and moves its heading into the section. A failure of confirming is an error alert.
- An expired or used link shows the heading "Dieser Link gilt nicht mehr", the text of the prototype and "Neuen Link anfordern".
- The error page of every route gets a section with "Die Seite lädt gerade nicht", the text "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal." and "Erneut versuchen". It follows "Place of the main heading" for pages with and without navigation.
- Every new or changed text exists in German and English.
- A test proves that the entry "English" of the language switcher carries `lang`, if none does yet.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `organizer-access`: the scenarios of "Sign-in by mail link" and "No disclosure of accounts" describe the sent state and the expired link as the pages show them. No rule of access changes.
- `user-interface`: "Place of the main heading" gains scenarios for the sign-in pages and the error page, and a new requirement "Page that does not load" describes the error page.

## Impact

- Client: `client/src/routes/sign-in/index.tsx`, `client/src/routes/sign-in/-components/RequestSignIn.tsx`, `ConfirmSignIn.tsx`, a new component for the sent state next to them, `client/src/components/RouteError.tsx`, the tests `client/src/routes/sign-in/sign-in.integration.test.tsx` and a new test of the error page.
- Texts: keys `sign-in-*` of the page and `error-page-*` in `server/locales/de.ftl` and `server/locales/en.ftl`. The mail texts `sign-in-mail-subject`, `sign-in-mail-body` and `sign-in-mail-ignore` and the key `error-unexpected` keep their wording.
- No change to the server, its API, the limits on requests, sessions or the database.
