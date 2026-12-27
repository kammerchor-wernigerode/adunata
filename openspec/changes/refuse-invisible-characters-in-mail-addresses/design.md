# Design

## Context

See proposal.md for the motivation. Every place parses the address with `lettre::Address` or `lettre::message::Mailbox`:

- `mail_address` in `server/roster/adapters/src/members.rs` trims, parses and then creates the value object `MailAddress` of `server/roster/domain/src/member.rs`. `MailAddress::new` refuses only control characters.
- `server/src/configuration.rs` parses the sender, the contact mail address and the address that confines mail. `first_organizer_mail` also creates a `MailAddress`. The page and the command `config` check the contact mail address through the same function.
- `mail_address` in `server/src/main.rs` parses the argument of `grant-organizer`.

In the client, `MemberForm.tsx` has `noValidate` and no check of the address. `settingValues.ts` checks the contact mail address with a regular expression that lets U+200B in the domain pass. `RequestSignIn.tsx` relies on the check of the browser for `type="email"`.

A check of the build keeps libraries out of the domain crates, and Rust's `char` knows only the classes control and white space.

## Goals / Non-Goals

**Goals:**

- One rule in the server and one in the client, both by the same classes of Unicode

**Non-Goals:**

- Stored addresses of members. They load and receive mail as before. The next save in the form refuses such an address until someone corrects it.
- Names, titles and other text. Format characters stay allowed there.
- The route for sign-in requests. It gives the same answer for every address, so that it discloses no account, and stores none.
- A new message or a new error code

## Decisions

### Invisible means classes of Unicode

The rule covers the general categories Cc and Cf and the properties `White_Space` and `Default_Ignorable_Code_Point`. U+2800 and U+1D159 render as a blank but belong to none of them, so the rule names them. The category Cf holds a few visible signs of Arabic and other scripts. They have no place in a mail address, and an exception would make the rule longer for nobody. The zero width joiner and non-joiner are refused too, although some scripts use them in domains, because they are exactly what nobody sees.

A space inside a quoted part before the at sign is white space inside the address and is refused.

Record: none, because the section on validation of `docs/arc42/08-cross-cutting-concepts.md` holds the subject.

### Only letters and digits outside ASCII before the at sign

`email_address` 0.2.9 takes no character outside ASCII before the at sign unless `char::is_alphanumeric` holds for it. Version 0.2.10 takes every one, so a pasted `„ada@example.org` or `…ada@example.org` would be stored. The rule of Roster therefore keeps the answer of 0.2.9 for a part without quotes by the same function. It holds for vowel signs of Indic scripts, which Unicode classes as alphabetic. Marks that it does not hold for, such as a virama or a combining diaeresis, were refused before and stay refused. A table of all marks was rejected, because it would accept addresses that no release accepted and nobody asked for them. The domain needs no such rule, because its mapping in `lettre` does not change with the crate.

Inside a quoted part, 0.2.9 refused nearly every character outside ASCII, because it compared the wrong bytes. The rule of Roster makes no difference between the two forms, so `"ädä"@example.org` is accepted from now on. This is intended. The quotes change nothing about the mailbox, and `ädä@example.org` is accepted already. A stricter rule for quoted parts was rejected, because it would keep a fault of the crate.

Record: none, because the section on validation of `docs/arc42/08-cross-cutting-concepts.md` holds the subject.

### A table of ranges in the domain of Roster

`holds_invisible_character(&str) -> bool` is private to `server/roster/domain/src/text.rs`. It combines `char::is_control`, `char::is_whitespace` and one `matches!` over these ranges, which are Cf, the default ignorable code points and the two blank symbols of Unicode 17:

```text
00AD 034F 0600-0605 061C 06DD 070F 0890-0891 08E2 115F-1160 17B4-17B5
180B-180F 200B-200F 202A-202E 2060-206F 2800 3164 FE00-FE0F FEFF FFA0
FFF0-FFFB 110BD 110CD 13430-1343F 1BCA0-1BCA3 1D159 1D173-1D17A E0000-E0FFF
```

`holds_character_refused_in_mail_address(&str) -> bool` in the same file joins it with the rule for the part before the at sign. `MailAddress::new` calls this function after `line_of_text`, which covers members and the first organizer. The crate `icu_properties`, already in the lock file, was rejected. A library is not allowed in the domain, and the answer would again depend on the version of a crate. The price is that a new format character of a later Unicode version needs an edit.

Record: none, because it applies the rule of the arc42 section on validation that each domain checks its own text.

### The binary uses the rule of Roster

`roster_application` exports `holds_character_refused_in_mail_address` next to `MailAddress`. A function `mail_address(&str) -> Option<lettre::Address>` in `server/src/configuration.rs` checks the raw value with it and then parses. The contact mail address, the address that confines mail and the argument in `main.rs` use it. The sender is parsed as a `Mailbox` first, and the rule then reads only `mailbox.email`, because a display name holds spaces. The parser drops spaces and tabs around the parts of the address, as in `Adunata <adunata@ example.org>`. The setting therefore also has to hold the parsed address as it is, either alone or between angle brackets at its end. White space around the whole setting stays allowed, because it does not belong to the address. A copy of the rule in the binary was rejected, because the two could differ.

Record: none, because the section Configuration of `docs/arc42/08-cross-cutting-concepts.md` documents that the binary uses rules of Roster.

### A migration repairs the stored contact mail address

A stored setting that fails its check ends the start with status 65. The architecture therefore asks a release that accepts fewer values to repair the stored value in a migration. Migration 0029 does two things for `contact.mail` in `configuration.settings`:

1. It deletes the row when the value holds a character from U+0001 to U+0020, U+007F, U+200C, U+200D, U+2800 or U+1D159. The control characters and the space are only possible in a quoted part before the at sign, where they belong to the name of the mailbox. The joiners U+200C and U+200D and the two blank symbols are only possible in the domain. The mapping of international domains keeps the blank symbols, and it keeps the joiners where a script uses them, as in some Persian and Indic domains. It refuses joiners elsewhere, so every stored one belongs to the name of the domain. Removing only the character would send answers to somebody else, and `orga@`, U+2800 and `.org` would become the invalid `orga@.org`, which stops the start.
2. It removes every other character of the table from the value with `regexp_replace`. The patterns of both steps compare the bytes of the value in UTF-8. A database in the encoding `SQL_ASCII`, which `initdb` chooses for the locale C, compares single bytes, so a pattern with `\u200B` would find nothing there and one with `\u00AD` would damage an `í`. Both statements convert the value inline, because a helper function in `pg_temp` needs the right `TEMPORARY`, which the installation guide does not ask for. What earlier releases let pass of these characters stands in the domain, where the mapping of international domains drops it, so mail goes to the same address as before.

The migration raises the oldest schema version to 29. An older release could otherwise start on the migrated database and store such an address again. The next update would not repair it, because the migration has run, and the start would end with status 65. The contributing guide allows this in one migration before the first stable release.

Record: none, because the section on configuration already holds the rule.

### One check in the client

A file in `client/src/lib/` exports `holdsInvisibleCharacter`, which tests against

```ts
/[\p{Cc}\p{Cf}\p{White_Space}\p{Default_Ignorable_Code_Point}\u{2800}\u{1D159}]/u
```

It also exports `holdsCharacterRefusedInMailAddress`, which adds the rule for signs outside ASCII before the at sign as the server does. The member form and the sign-in page use it. The pattern of the contact mail address allows only ASCII there.

The file takes over `trimmed` from `ProjectForm.tsx`, which trims by `White_Space` as the server does. Its pattern starts only at the first character of a run of white space, so a long run inside a pasted text does not block the page. `String.prototype.trim` also drops U+FEFF, which the server does not, so the member form and the sign-in page use `trimmed` before the check. The settings form keeps `trim`, because it sends the trimmed value. An address with U+FEFF at its end is therefore saved without it.

The fields keep `type="email"`. Chromium maps the domain of such a field as delivery does and drops characters such as U+200B from it before the page reads the value. The form then sends the address that works, so nobody waits for a mail in vain. Chromium keeps an invisible character before the at sign, and the form refuses it.

The member form reports `{ field: 'mail', code: 'invalid' }` through its function `report`, together with the error of an inactive organizer. Other mistakes in the address still get the answer of the server.

Record: none, because the section on validation already says that the client checks first.

### The sign-in page checks the address itself

The form gets `noValidate`. The check of the browser refuses letters outside ASCII before the at sign and shows a bubble instead of an error at the field, and it would run before any check of ours. Without it the form has to refuse the empty field and the addresses that the browser refused too, because the server gives the same answer for every address and a person would wait for a link in vain. The pattern follows the one of the HTML standard, with one at sign, no empty label and no signs such as `,` or `<`. It adds letters and digits outside ASCII before the at sign. For a domain outside ASCII, the page converts it with `URL`, as the browser does for the field, and requires a host name in ASCII as the result. So `ada@example，org` with a full-width comma and `ada@example.org…` stay refused, while `ada@bücher.example` goes out. It reuses `error-field-required` and `error-mail-invalid` and the components `Field` and `FieldError`, as the member form does. The description of the field keeps the heading and the introduction and gains the error. `setCustomValidity` was rejected, because it shows the bubble and not the error of the other forms.

Record: none, because it is a detail of one form.

### The messages stay

The form says that the address is incomplete, which is not the exact cause. The message names what to do, and typing the address again removes the character. A message of its own would need a new error code.

Record: none, because texts of the interface are no architecture.

### `email_address` rises to 0.2.10

`lettre` 0.11.26 requires `^0.2.5`, so 0.3 is out of reach. The version changes only in `server/Cargo.lock`. The rule of the server comes first, because the tests fail with 0.2.10 without it.

Record: none, because updates of dependencies are no architecture.

### Affected sections of arc42

- `docs/arc42/08-cross-cutting-concepts.md`, Validation and error handling: a mail address holds no invisible character and before the at sign no sign outside ASCII, what counts as invisible, that Roster owns the rule and that the client checks by the same classes
- The same file, Configuration: the binary checks every mail address of the configuration by this rule, not only that of the first organizer

## Risks / Trade-offs

- [An operator has such an address in the environment and the update stops the start] → The message names the setting, and the start ends before a migration runs. The release that ships the change has to be a minor one and name this in its notes, as the guide to releases says.
- [An organizer whose stored address holds the character cannot sign in with it any more] → Another organizer corrects the address, or the operator runs `grant-organizer` with the right one.
- [The tables of server and client differ after an update of Unicode in a browser] → The server decides. The person sees the same message from either.
- [A browser may convert the domain of a field with `type="email"` before the page reads it and drop the character] → The page then sends the clean address, which is what the person meant. Tests in jsdom see the raw value.

## Migration Plan

The migration runs at the start of the new release. The older release does not start on the migrated database, so a return needs the backup from before the update.
