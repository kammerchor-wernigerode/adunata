## 1. Catalogs

- [x] 1.1 Add the six preheader entries of design.md to `server/locales/en.ftl` and `server/locales/de.ftl`

## 2. Frame

- [x] 2.1 Add the field `preheader: String` to `Mail` in `server/src/mail.rs`
- [x] 2.2 Let `framed` write the escaped preheader as `<div style="display:none; mso-hide:all;">…</div>` directly after `<body ...>` and let `enqueue` pass it
- [x] 2.3 Keep `frame_without_a_name_holds_nothing_above_the_surface` passing and add a test that the preheader is the first element in `<body>`, hidden, and escaped

## 3. Mail builders

- [x] 3.1 Let `invitation_mail` in `server/src/invitations.rs` pick the preheader in the order of `request`: begun, deadline passed, otherwise, and the reminder key for `MailKind::Reminder`
- [x] 3.2 Set the cancellation preheader in `cancellation_mail`
- [x] 3.3 Set the sign-in preheader in `sign_in_mail` in `server/src/access.rs`
- [x] 3.4 Update every other construction of `Mail`, including tests

## 4. Tests

- [x] 4.1 Test each of the four mails in English and German: the preheader is the first element in `<body>`, hidden with `display:none` and `mso-hide:all`, with the text of design.md
- [x] 4.2 Test the invitation after the deadline and once the gathering has begun
- [x] 4.3 Test that no preheader equals the subject of its mail and that no plain text part contains its preheader
