## 1. Server

- [x] 1.1 Add `("contact", "mail")` to the known settings in `server/src/configuration.rs`, load `ADNT_CONTACT_MAIL` as an optional `lettre::Address` that reports an invalid value among all problems, and keep it in the configuration
- [x] 1.2 Add the optional field `contact_mail` (`contactMail`) to `LegalLinks` in `server/src/legal.rs` and fill it from the configuration
- [x] 1.3 Tests in `server/src/configuration.rs` for a valid, an empty, an invalid and a file-set address, and an integration test in `server/src/legal.rs` for the field present and absent
- [x] 1.4 Add `invitation-invalid-contact` to `server/locales/de.ftl` and `server/locales/en.ftl`

## 2. Client

- [x] 2.1 Regenerate the API client so `LegalLinks` has `contactMail`
- [x] 2.2 Show the sentence with a `mailto:` link after `invitation-invalid` in `client/src/routes/invitation/index.tsx` when `useLegalLinks` returns `contactMail`
- [x] 2.3 Tests in `client/src/routes/invitation/invitation.integration.test.tsx` for the page with and without the address, for a link without a secret and a link the server answers with 404, and that a valid link shows no address

## 3. Operating and documentation

- [x] 3.1 Add the row for `contact`/`mail`/`ADNT_CONTACT_MAIL` to `docs/operating/configuration.md`, saying the address is shown publicly on the page of an invalid link
- [x] 3.2 Add the option `contact.mail` to `nix/module.nix` next to the options of `legal`, passed as `ADNT_CONTACT_MAIL` only when set
- [x] 3.3 Update the row of the module `legal` in `docs/arc42/05-building-block-view.md`
