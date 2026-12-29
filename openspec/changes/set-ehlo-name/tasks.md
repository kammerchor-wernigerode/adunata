# Tasks

## 1. Setting

- [x] 1.1 Add `("smtp", "hello-name")` to `SETTINGS` after `encryption`, parse it in `load_smtp` into `hello_name: Option<ClientId>` of `Smtp` and add its row to the table in `docs/operating/configuration.md`. The row is optional with an empty default. It says which values the setting takes, that Adunata sends an IPv6 address in its canonical form, which name Adunata sends without it, including the container ID in a container, and that an operator needs it when the mail server expects a fully qualified name or a certain domain, such as a relay that knows the sender by network address. It mentions once that other mail software calls this the HELO name, and every other text names only `EHLO`. Verify with `the_configuration_reference_names_the_settings_of_the_binary`.
- [x] 1.2 Add unit tests in `server/src/configuration.rs` for the accepted and the refused values in the delta of `instance-configuration`, for an uppercase and a lowercase `IPv6:` tag, for a value from the configuration file and for a message that does not hold the value. Verify that they pass.
- [x] 1.3 Add the option `smtp.helloName` to `nix/module.nix`, null by default, and set `ADNT_SMTP_HELLO_NAME` only when it is set, as for `smtp.username`. Add the variable to the set `locked` in `nix/test.nix`, so that the test fails when the module sets it without the option. Verify that `python3 -m unittest discover --start-directory dev --pattern test_nixos_module.py` passes.

## 2. Delivery

- [x] 2.1 Pass the name through `server_of` to `SmtpServer` and call `hello_name` in `transport` only when it is present. Add integration tests in `server/src/delivery.rs` with a mail server on a socket that records `EHLO`, for a domain name, for an address literal and without the setting, as design.md describes. Verify that they pass and that the tests with the setting fail without the call of `hello_name`.
- [x] 2.2 Add the paragraph about the name towards the mail server to "Mail delivery" in `docs/arc42/08-cross-cutting-concepts.md`, with a link to the configuration reference, as design.md describes. Verify that `python3 dev/markdown_links.py` prints nothing.
