## 1. Texts

- [x] 1.1 Add `invitation-mail-begun` and `invitation-mail-button-begun` to `server/locales/de.ftl` and `server/locales/en.ftl` with the approved texts of design.md, verified by the localization check of the server tests.

## 2. Mail

- [x] 2.1 In `server/src/invitations.rs`, make `request` return the begun sentence for an invitation mail when `gathering.begun` is true, ahead of the deadline cases, and make `invitation_mail` use the begun button label in that case. Verified by the tests of 2.2.
- [x] 2.2 Add tests in `server/src/invitations.rs` for the scenarios "Button once the gathering has begun", "English button once the gathering has begun", "Begun gathering without a deadline" and "Begun gathering with a passed deadline", checking both parts of the queued mail. Existing tests for mails before the first day keep passing.
