## Why

A mail client shows a line of preview text next to the subject in the inbox. Adunata gives its mails no such line, so the client shows the first text of the HTML part, which is the name of the ensemble or the place line. A member who scans the inbox learns nothing beyond the subject.

## What Changes

- Every mail gets a preheader, a hidden text as the first element in `<body>` of the HTML part, before the table `page`.
- Each mail builder sets the preheader of its mail. The frame in `mail::enqueue` places it, so every mail that goes through the outbox carries one.
- Six new catalog entries in English and German hold the texts for invitation, invitation after the deadline, invitation once the gathering has begun, reminder, cancellation and sign-in mail.
- The plain text part stays as it is. "Plain text and HTML" names the preheader as the one hidden part that only the HTML part carries.
- Mails already in the outbox keep their stored HTML and get no preheader.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: new requirement "Preheader of every mail", and "Plain text and HTML" names the preheader as its exception.

## Impact

- `server/src/mail.rs`: the struct `Mail` gains a field for the preheader, and `framed` writes it after `<body>`.
- `server/src/invitations.rs` and `server/src/access.rs`: the four mail builders set the preheader.
- `server/locales/en.ftl` and `server/locales/de.ftl`: six entries each.
- `docs/arc42/08-cross-cutting-concepts.md`: the mail section says that both parts carry the same visible content, which leaves room for the hidden preheader.
- No migration, no change to outbox, retry or delivery.
