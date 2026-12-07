## Context

`invitation_mail` in `server/src/invitations.rs` builds the footer inline. It looks up the labels `privacy-notice` and `imprint` in the language of the recipient and writes, for each set address of `configuration::LegalLinks`, a line `<label>: <url>` after `--` in the plain text part and a paragraph with a link after an `<hr>` in the HTML part. `cancellation_mail` in the same file and `sign_in_mail` in `server/src/access.rs` write no footer. Both builders already take shared parts such as `mail::button`, `mail::heading` and `mail::muted` from `server/src/mail.rs`. `AppState` carries the legal links in `legal_links`.

## Goals / Non-Goals

**Goals:**
- One footer, written by one function, in all four mails.

**Non-Goals:**
- The name of the ensemble in mails (issue #131).
- A contact in mails.
- Any change to the look of the footer or to the content of the invitation and reminder mail.

## Decisions

### Decisions taken from the issue

- Every mail that Adunata sends links the privacy notice and the imprint when they are set, because each mail reaches a person who may ask who processes their data.
- The footer looks the same in all four mails, in the HTML part and in the text part.
- Without the settings a mail has no footer, as today.

### The mail module builds the footer

The issue left open which module builds the footer. `server/src/mail.rs` gains a public function that takes the `LegalLinks` of the configuration and the language of the recipient and returns the plain text and the HTML of the footer, both empty when neither address is set. Its output is exactly what `invitation_mail` writes today. Each mail builder appends it after its content. The mail module already holds the shared parts of the mail content and already depends on `configuration`. It now also depends on `localization` for the labels.

Alternatives: the module `legal` owns the addresses but knows nothing about mail, and it would gain a dependency on `localization` and `mail` styles. Keeping the function in `invitations` and calling it from `access` would make `access` depend on `invitations`.

Not architecturally significant: an operator and a running instance see only the footer in two more mails, which the requirements describe, and not which module writes it.

### The sign-in mail gets the legal links as an argument

`sign_in_mail` takes `&LegalLinks` like `invitation_mail`, and `send_sign_in_link` passes `state.legal_links`. `cancellation_mail` does the same through `cancel_gathering`. This keeps the builders pure, so unit tests can call them with chosen addresses.

Not architecturally significant: it changes internal function signatures only.

### arc42

`docs/arc42/05-building-block-view.md`: the row of `mail` names the footer in its interface and gains `localization` in its dependencies. No other section changes. No decision record is drafted.

## Risks / Trade-offs

- [The footer of the invitation and reminder mail changes by accident during the move] → existing tests of the invitation mail stay and a test of the shared function pins its output.
