# Proposal

## Why

Many forms, dialogs and buttons answer a refusal of the server with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", although the server names the reason. A person then does not know what to correct, and often a second try cannot help. Issue #397 asks for the reason in every such place. Issue #647 reports that a shown message keeps its language after a switch.

## What Changes

- Every form, dialog and button turns a reason of the server into a text of the catalog in the same way. A reason that names a field shows at that field. Any other reason shows as an alert where the control shows its failures today.
- An action on something that was deleted in the meantime says so, such as "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr."
- A member whose link no longer opens the gathering reads that at the save and learns what to do.
- "Add to the line-up" on the page of one member says why nothing happened. "Invite again" and "Resend" name the possible causes, because the server reports only that it reached nobody.
- An error inside Adunata shows the identifier that the server already sends, so a person can name it to the operator.
- The general sentence stays for a request without a usable answer. It now reads "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal." A refusal without a reason asks to reload the page instead, and a form warns that its entries are lost then.
- The API answers a request that it cannot read with JSON and an empty list of errors instead of plain text. The status stays the same.
- A shown message follows a switch of the language.
- A test fails when the server knows a reason that has no text in German or English.

Out of scope are the checks of a form in the client, the rules for a value and the wording of other texts, which #405 owns.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: Adds how a control names a refusal, something deleted, an error inside Adunata and a request without a usable answer, and where the focus goes. The requirements that quote the general sentence quote the new one.
- `localization`: Adds that a shown message follows a switch of the language and that every reason of the server has a text.
- `service-operation`: Adds the answer to a request that the API cannot read.
- `responses`: Adds the text for a response through a link that no longer opens the gathering. A refused "Notify" and a refused download of the overview name their reason. Other requirements quote the new general sentence.
- `projects`: "Invite again", "Resend", "Add to the line-up" and the invitation to a project name their reason. Other requirements quote the new general sentence.
- `invitations`: A refused invitation to a gathering names its reason.
- `member-roster`: Adds the text for a refused language. Other requirements quote the new general sentence.
- `gatherings`, `ensemble-sections`, `organizer-access`: Their requirements quote the new general sentence.

## Impact

- Client: the hook of a submission, the shared question dialog, the check of a form with the generated schema, the five forms of the organizer area, the response form and every control that sends without a field.
- Server: one layer around the API and the descriptions of two operations in the OpenAPI document. No rule for a value and no code of a reason changes.
- Catalogs: new texts in `server/locales/en.ftl` and `server/locales/de.ftl`. Keys that nothing uses go away.
- Documentation: the sections on validation and on localization in `docs/arc42/08-cross-cutting-concepts.md`.
- No new dependency and no migration of the database.
- Closes #397 and #647.
