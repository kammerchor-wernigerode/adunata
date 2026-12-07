## Why

Pages and mails name only "Adunata". A member knows the ensemble, not the software, so a mail with a sign-in or answer link from an unknown name raises doubt about who writes.

## What Changes

- A new optional setting `name` in a new table `ensemble`, variable `ADNT_ENSEMBLE_NAME`, holds the name of the ensemble. An empty value counts as not set. Adunata refuses to start when the name is longer than 60 characters or holds a control character.
- `GET /api/legal-links` returns the name as `ensembleName` when it is set.
- With the setting, the header of every page shows the name in place of "Adunata", and the browser tab reads `<page title> · <name>`.
- With the setting, all four mails (invitation, reminder, cancellation, sign-in) show the name above the card on the page colour in the serif face, and their plain text part starts with the name on a line of its own.
- With the setting, the subject of the sign-in mail reads "Your sign-in link · <name>", in German "Dein Anmeldelink · <name>". The sentences of the sign-in mail and the two reply lines of the reminder name nobody.
- Without the setting, pages and mails stay exactly as they are today.
- `error-page-text`, `overview-download-notice` and `sections-hint` keep "Adunata" in both cases, because they speak about the software.
- The operating documentation lists the setting and says that `mail.sender` should carry the name of the ensemble too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: new setting for the name of the ensemble and the new table `ensemble`.
- `user-interface`: the header and the browser tab show the name of the ensemble when it is set.
- `mail-delivery`: the frame shows the name above the card, the plain text part starts with it, and the texts of the sign-in mail and the reply lines of the reminder change when it is set.

## Impact

- Server: `server/src/configuration.rs`, `server/src/legal.rs`, `server/src/mail.rs`, `server/src/access.rs`, `server/src/invitations.rs` and the state that carries `contact_mail` today.
- Catalogs: `server/locales/en.ftl` and `server/locales/de.ftl` get the texts used with the setting.
- Client: `client/src/components/RootLayout.tsx`, `client/src/components/PageTitle.tsx` and the generated API client.
- Docs: `docs/operating/configuration.md`.
- The name is text of the operator that reaches the HTML of mails and the subject header, so it is escaped and checked at start.
