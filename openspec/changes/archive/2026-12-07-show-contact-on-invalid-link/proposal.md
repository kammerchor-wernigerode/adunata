## Why

A member who opens an outdated or revoked personal link sees a page that says the link is not valid. The page names nobody to turn to, so the member has to find out alone who organizes the gathering. The page knows no gathering and no member, so only a contact of the instance can help there.

## What Changes

- New optional setting `mail` in a new table `contact` of the configuration, variable `ADNT_CONTACT_MAIL`. Adunata refuses to start with status 78 when it holds no valid mail address.
- The public route `GET /api/legal-links` also returns the address as `contactMail` when it is set.
- The page of an invalid link shows one more sentence after its current text, "Du kannst auch an {address} schreiben." or "You can also write to {address}.", with the address as a `mailto:` link. Without the setting the page stays as it is.
- The operating documentation and the NixOS module offer the setting.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: new optional contact mail address and the new table `contact`.
- `invitations`: the page of an invalid link shows the contact address when one is set.

## Impact

- Server: `server/src/configuration.rs`, `server/src/legal.rs`, `server/locales/de.ftl`, `server/locales/en.ftl`.
- Client: `client/src/routes/invitation/index.tsx`, the generated API client, `client/src/routes/invitation/invitation.integration.test.tsx`.
- Operating: `docs/operating/configuration.md`, `nix/module.nix`.
- Out of scope: requesting a new personal link (#128), the name of the ensemble (#131), a contact per gathering and the address on any other page or in any mail.
