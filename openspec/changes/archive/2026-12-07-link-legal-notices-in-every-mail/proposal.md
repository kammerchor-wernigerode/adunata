## Why

An operator can set the address of a privacy notice and of an imprint. The invitation mail and the reminder mail link both, but the cancellation mail and the sign-in mail link neither. A recipient of these two mails cannot find out who runs the instance and processes their data.

## What Changes

- The cancellation mail and the sign-in mail link the privacy notice and the imprint when the operator set them, with the footer that the invitation mail has today.
- The footer looks the same in all four mails, in the HTML part and in the plain text part. It comes after the content, in the HTML part inside the surface.
- Each link appears only when its address is set. Its label is in the language of the recipient. With neither address set a mail has no footer, as today.
- The invitation mail and the reminder mail keep their content and footer.
- The mail module builds the footer, so that mails of both domains share it.
- `docs/operating/configuration.md` says that every mail links `privacy-url` and `imprint-url`.

Out of scope: the name of the ensemble in mails, which issue #131 covers, and a contact in mails.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: "Privacy notice and imprint" links both addresses in every mail instead of every invitation mail.
- `gatherings`: "Cancellation mail content" gains the footer.
- `organizer-access`: "Sign-in mail" gains the footer.

## Impact

- `server/src/mail.rs`: a shared function for the footer.
- `server/src/invitations.rs`: `invitation_mail` uses it, `cancellation_mail` gains it.
- `server/src/access.rs`: `sign_in_mail` gains it and receives the legal links of the configuration.
- `docs/operating/configuration.md` and the building block view in `docs/arc42/05-building-block-view.md`.
