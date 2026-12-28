# Proposal

## Why

A person may ask the ensemble for a copy of their data under Article 15 and Article 20 of the General Data Protection Regulation. Today an organizer collects it by hand from the page of every gathering and project, and the answer stays incomplete, because some data of a member shows on no page and only the database holds it.

## What Changes

- The page of a member offers a download of the data that Adunata stores about this member, as one JSON file.
- A new route answers with that file for a signed-in organizer.
- The file holds every kind of data that the guide to personal data lists for a member and for an organizer. It leaves out the hashes of links and sessions and the content of a waiting mail, and keeps the records about them.
- The guide to personal data names the export as the way to answer a request for access and keeps the steps by hand for what the export cannot find.

## Capabilities

### New Capabilities

- `member-data-export`: What the export of the data of one member holds and leaves out, who can start it and how the page of a member offers it.

### Modified Capabilities

None. The deletion of a member, the retention and every existing page keep their requirements.

## Impact

- Server: one read of the stored data of a member in each of the contexts Roster, Participation, Access and Delivery and one route in the binary that puts the four parts into one file. No migration and no new dependency.
- API: `GET /api/members/{id}/export` in the OpenAPI document and the generated client.
- Client: a section on the page of a member and its texts in both catalogs.
- Documentation: `docs/operating/personal-data.md` and the sections 3, 5 and 8 of `docs/arc42/`.
