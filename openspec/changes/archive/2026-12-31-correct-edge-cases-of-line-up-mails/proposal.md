# Proposal

## Why

The mails to a line-up go wrong in four cases (issue #796). A reminder can withdraw the only mail that tells a member about a gathering, a notification asks for an answer that Adunata refuses, the page of a member contradicts itself about whether the member is notified, and the page of a project keeps its old state when the answer to a send is lost.

## What Changes

- A reminder of a project that replaces a mail that has not arrived repeats the gatherings which that mail named. Where the reminder alone would drop one, the member gets the mail "Notify line-up" with all of them instead.
- The mail "Notify line-up" that names only begun gatherings asks for no answer. It says that the member can no longer respond through the link, and its button reads "View gathering".
- The section "Link to the project" reads "no link yet" for a member who is notified and never had a link to the project. "not notified yet" stays for a member who is not notified.
- After a failed "Notify line-up" or "Remind line-up" the page of the project reads the line-up again and the dialog keeps the error. A dialog whose recipients were mailed meanwhile keeps its question until the organizer sends or closes it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the reminder of a project after a mail that has not arrived, the texts of the mail "Notify line-up" for begun gatherings, the state of a member without a link and the page of a project after a failed send.
- `mail-delivery`: the scenario of the reminder of a project that replaces a waiting mail.

## Impact

- Server: the crates domain, application and adapters of `server/participation`, one migration that adds a column to `participation.project_mail_gatherings`, the test of the member export and the catalogs `server/locales/en.ftl` and `de.ftl`.
- Client: `ProjectLinkSection.tsx`, `MailLineUp.tsx`, `ProjectLineUp.tsx` and the page of a project.
- No route and no field of the API changes, only the description of the route that reminds the line-up. No dependency is added.
- Documentation: sections 5, 8 and 12 of `docs/arc42/`.
