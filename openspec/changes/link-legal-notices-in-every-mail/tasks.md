## 1. Shared footer

- [x] 1.1 Add a public function to `server/src/mail.rs` that takes `&LegalLinks` and the language and returns the plain text and HTML of the footer exactly as `invitation_mail` writes them today, both empty without an address
- [x] 1.2 Add unit tests for it: both addresses, only the imprint, none, labels in English and German, escaped addresses
- [x] 1.3 Replace the inline footer in `invitation_mail` with the function and keep the existing tests of the invitation and reminder mail passing unchanged

## 2. Footer in the other mails

- [x] 2.1 Pass `&state.legal_links` to `cancellation_mail` and append the footer after the sentence about the calendar file in both parts
- [x] 2.2 Pass `&state.legal_links` to `sign_in_mail` and append the footer after the sentence to ignore the mail in both parts
- [x] 2.3 Add unit tests that the cancellation mail and the sign-in mail carry the footer with both addresses set and none without them

## 3. Documentation

- [x] 3.1 Say "Every page and every mail links it." for `privacy-url` and `imprint-url` in `docs/operating/configuration.md`
- [x] 3.2 In `docs/arc42/05-building-block-view.md`, name the footer in the interface of `mail` and add `localization` to its dependencies
