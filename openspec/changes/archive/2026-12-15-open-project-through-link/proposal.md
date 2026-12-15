# Proposal

## Why

A project collects several gatherings, but a member answers only through the link of one gathering at a time, so a member asked for a project with eight gatherings would answer on eight pages. Adunata has no link that opens a project, no page on which a member answers several gatherings, no way for a member to join the line-up by answering and no record of a member who was asked for a project and has not joined it.

## What Changes

- An asked member: a member who was asked for a project and is not in its line-up. Adunata stores the member per project with the hash of the secret of a link to the project. An asked member stands at no gathering of the project except through another project. In this change only server code that the tests call creates asked members and links. No interface for organizers creates or lists them, and no mail goes out.
- A link to a project, `/project#<secret>`, as a second kind of personal link. It opens the page of that project for that member, every gathering for an asked member and the gatherings at which a member of the line-up stands. It is valid until the last day of the last gathering of the project has passed. A secret of one kind answers 404 on the routes of the other kind.
- Answering through the link: an asked member may decline single gatherings and stays asked, with the decline stored. The first Yes or Maybe puts the member in the line-up, with the answer at that gathering, every stored decline as No at its gathering and "not notified yet" at the others. A response through the link is the same response as through the link to that gathering.
- The page at `/project` with one card per gathering that has not ended, each with its own form, its own save and its own state, a folded list of past gatherings, and the page of an invalid link to a project.
- An asked member sees no name and no count of other members, also not in the data the server sends. A member of the line-up sees "Who is coming" per gathering.
- Stored declines follow the retention of the responses of their gathering. Deleting a project deletes its asked members, their declines and every link to it. The consequence of "Delete project" names them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: asked members, the link to a project, answering and joining the line-up through it, the page behind it and its invalid state, reading a project through the link, and the new consequence of "Delete project". The capability comes from the unarchived changes `add-projects` and `add-project-line-up`.
- `invitations`: an answer through a link to a project makes an invitation notified and gives it a personal link of its own, without a mail. The requirements come from the unarchived change `add-project-line-up`.
- `responses`: the retention of responses also covers the stored declines of asked members.

## Impact

- Server: a migration with the tables of links to projects and of stored declines, a new module for the link and its extractor, routes `GET /api/project`, `PUT /api/project/gatherings/{id}/response` and `GET /api/project/gatherings/{id}/calendar`, joining the line-up in `projects`, notified invitations through an answer in `invitations`, retention in `responses`, the list of routes without a session in `api.rs`, `client/openapi.json`.
- Client: the route `client/src/routes/project/`, shared parts moved out of the route `invitation`, `ResponseForm`, `DeleteProject`, both catalogs and the generated client.
- Documentation: `docs/arc42/` sections 05, 06, 08 and 12, and the retention setting in `docs/operating/configuration.md`.
- No new dependency. No mail changes.
