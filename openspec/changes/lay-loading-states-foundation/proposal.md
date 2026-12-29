# Proposal

## Why

The client shows nothing while a page or a part of it loads, and nothing says when an indicator appears. A failed reload replaces good data by the failed answer. On the page of one gathering, an answer with status 500 to the overview replaces the whole page. Without any answer the responses and "Delete gathering", in German "Treffen löschen", are missing without a word.

## What Changes

- Every page may load in one step for up to 1 second after the press. After that it appears with what is there, and a skeleton stands for what is missing.
- A page tells critical data, whose failure shows the error page at once, from secondary data, which belong to an area that loads and fails on its own.
- New shared blocks: the skeleton, the area with its four states, the region that tells a screen reader about the loading, the clock of a press and the remembered shape.
- A reload that fails keeps the content that already stands. Requests do not retry on their own, apart from those for the interface texts and the legal links, and a device without a connection sees the failure at once.
- The router loads the data of a link when the pointer rests on it or the finger touches it. This holds for every page.
- The page of one gathering is the first page that uses the blocks. Its responses and its invitations load and fail apart from each other, and the gathering can be deleted while the responses load or after they failed.
- `Motion` gets an exception for a skeleton and a spinner while they wait.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: New requirements for loading a page, the skeleton, the area, the announcements, the focus while a page loads and the remembered shape. "Motion", "Frame by session" and "Breadcrumbs while a page loads or fails" change.
- `gatherings`: New requirements for loading the page of one gathering. "Section and question to delete a gathering" and "Sentence of consequence of a deletion" change, because the section no longer waits for the responses. The form of a gathering offers another attempt when its projects fail.
- `projects`: The form of a gathering that was left shows no alert below its buttons on return. The notice in place of its field "Projects" stays.
- `invitations`: The choice of members names the projects that failed to load and offers another attempt.
- `responses`: The kept search, filters and sorting of the overview survive a skeleton and a failure.

## Impact

- Client only: the query client, the router, the generated queries, the loaders below `/gatherings/$gatheringId`, the page of one gathering and new shared blocks in `components`, `hooks` and `lib`.
- Every page fails and preloads by the new defaults. The skeletons and areas of the other pages belong to #710.
- Four new texts in both catalogs. No change to the API or the database and no new package. The component `skeleton` of shadcn is copied into the client.
- The device stores one new record of numbers and yes or no values without personal data.
