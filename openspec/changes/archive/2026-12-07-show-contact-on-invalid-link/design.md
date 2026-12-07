## Context

The page of an invalid link in `client/src/routes/invitation/index.tsx` renders `invitation-invalid-title` and `invitation-invalid` for a link without a secret and for one the server answers with 404. It knows no gathering. The settings `privacy-url` and `imprint-url` of the table `legal` already run the whole path an optional public setting needs: `server/src/configuration.rs` loads them, `server/src/legal.rs` serves them through `GET /api/legal-links` without a session, and `client/src/components/LegalFooter.tsx` reads them with the generated hook `useLegalLinks`. `confine-to` in `load_mail_confinement` shows how a mail address is checked with `lettre::Address`.

## Goals / Non-Goals

**Goals:** one optional contact address of the instance, shown on the page of an invalid link only.

**Non-Goals:** requesting a new personal link (#128), the name of the ensemble (#131), a contact per gathering, the address on any other page or in any mail.

## Decisions

1. **Setting `mail` in a new table `contact`, variable `ADNT_CONTACT_MAIL`.** Taken from intake. `legal` holds addresses of legal pages and `mail` holds settings for sending, so neither fits. The key follows `organizer-mail` of `bootstrap`. Architecturally significant: no, because it adds one optional setting within the existing configuration scheme and changes no structure an operator relies on.
2. **Validate with `lettre::Address` among all problems, status 78.** Taken from the issue. Reuses the check of `confine-to`. An empty value counts as not set, as for every setting. Not significant: it follows the existing rule for invalid settings.
3. **Deliver through `GET /api/legal-links` as optional field `contactMail`.** The route already needs no session, is exempt from the test in `server/src/api.rs` that expects 401, and the layout already fetches it for the footer, so the page reads the cached query through `useLegalLinks` and makes no extra request. A route of its own would add a route, an exemption and a request for one string. The name of the route stays, because renaming it is out of scope. Not significant: one optional field on an existing public response.
4. **Sentence in Fluent, `invitation-invalid-contact`.** German "Du kannst auch an { $address } schreiben.", English "You can also write to { $address }.", from intake. The address renders as `<a href="mailto:…">` in its own paragraph after `invitation-invalid`. The client splits the translated sentence around the address the way other strings with an element are handled in the client, or translates the parts before and after if no such helper exists. Not significant: text on one page.
5. **The address is public.** Anyone with any link to the instance can read it from the route. The issue decided this: it is a contact the operator chooses to publish. Not significant beyond the setting itself.

## Risks / Trade-offs

- An operator puts a personal address in a public place → the operating documentation says the address is shown publicly on the page of an invalid link.
- The route name `legal-links` no longer describes all it returns → accepted, a rename touches the client and the API for no gain to members.

## arc42

- `docs/arc42/05-building-block-view.md`: the row of the module `legal` says it also exposes the contact mail address.
- No other section changes. No decision record is drafted.
