# Design

## Context

See proposal.md for the motivation. The data of a member lies in four schemas, and only the adapters of a context may name its schema. `dev/structure.py` checks that.

|Context|Tables with data of a member|
|-|-|
|Roster|`members`, `sections` for the name of the section|
|Participation|`invitations`, `responses`, `line_ups`, `project_links`, `asked_declines`, `project_mail_gatherings`, `project_link_old_links`|
|Access|`organizers`, `sign_in_links`, `sessions`|
|Delivery|`messages`|

No context may use all others. Participation knows Roster, Planning and Delivery but not Access. The existing reads do not fit, because they return what a page needs: they drop times of creation, and `Message` of Delivery drops the planned attempt of a finished mail and carries the content of a waiting one.

The issue settles these points: one member, started by an organizer on the page of the member, no command, no access through a personal link, one JSON file, every kind of data in the guide, no hashes and no content of a waiting mail, and the guide describes the export as the answer under Article 15.

## Goals / Non-Goals

**Goals:**

- A secret never leaves the database for the export, so no later step has to filter it.
- A new column or table with data of a member cannot be forgotten without a failing test.

**Non-Goals:**

- An import of the file or a promise that its format never changes.
- Data that is not in the database, such as browser storage, logs and the settings in the table `bootstrap`.
- Rows of gatherings and projects beyond what names them. They are no data of the member.

## Decisions

### Each context reads its own part and the binary puts the parts side by side

Roster, Participation, Access and Delivery each get a query use case that reads the stored data of one member and takes the connection of the caller. The adapter crate of each context turns the answer into a type that serializes to its part of the file. A new module `server/src/member_export.rs` holds the route, calls the four use cases and places the parts under their keys. It reads no field of a part and decides only on the 404, from the missing member of Roster.

[How contexts connect](../../../../docs/arc42/08-cross-cutting-concepts.md#how-contexts-connect) rejects a layer in the binary that joins the read models of two contexts, because it puts knowledge of two models outside every context. The export joins nothing. It is a rule of data protection that each context carries out for its own data, as the retention and the deletion are.

Alternatives:

- A query of Participation. It would need a new arrow to Access, which knows nothing that Participation needs otherwise.
- A port of Roster that the binary answers, like the number of links that stop. It adds a trait and an opaque type and still ends in the binary.
- One SQL statement over all schemas. It breaks the ownership of tables.

No record. Section 8, "How contexts connect", holds the subject and gets the rule.

### Queries select columns by name and never the hash or the content

Each query names its columns. For a link it selects whether a hash is stored, as `secret_hash IS NOT NULL`. The query of Delivery does not name `text_body` and `html_body`. The read models have no field for a secret. A filter after the read was rejected, because a forgotten line would then leak a working link.

No record. Section 8, "Personal links", already says who holds a secret.

### One snapshot

The route begins one read-only transaction with repeatable read through `participation_adapters::Snapshots` and lends its connection to all four use cases. This is the rule of section 8, "Transactions", for a query that asks more than one port. No record and no change there.

### Proof of the organizer

The route takes the extractor `SignedIn` of `access_adapters`, as `server/src/settings.rs` does. The binary issues the proofs of Roster and Participation, and Access takes its organizer. Delivery takes no proof, because none of its use cases knows an organizer. The existing test `every_organizer_operation_requires_a_session` covers the route once it is in the document. No record. Section 8, "Authentication and authorization", holds the rule and names Delivery as the exception.

### Names of gatherings and projects

Participation asks Planning for titles, days and names through its port `Schedule`, with `gatherings_by_first_day` and `projects_by_name`. A file with bare identifiers would not be intelligible to the person who gets it. Invitations follow the first day of their gathering, then the id. Projects follow their name. Mails, sign-in links and sessions follow their time and id.

### Names of keys and file

The keys are English in camel case like the API and reuse its values for status, beds, car and author of a change. The file is `member-<id>.json`. A name in the file name was rejected, because it shows in the list of downloads and in backups of the device. The keys do not follow the language of the interface, because Article 20 asks for a machine-readable format.

`about` carries the reference of the message as Delivery stores it. The file holds the ids of invitations and projects, so a reader can follow it. Delivery still does not read the reference.

The schemas in the OpenAPI document need names that no context uses yet, such as `ExportedMember`, because `contexts_that_name_a_schema_alike_describe_it_alike` compares equal names.

### A plain link on the page

The section uses a link with the look of a button, as `DownloadOverview` does for the CSV file, and reuses its notice `overview-download-notice`. The browser saves the file, and the page needs no state. The link has the attribute `download`. Without it the browser opens the empty answer of a failed export in place of the page, and the unsaved entries of the form are lost. With it the browser reports the failed download and the page stays. The file name still comes from the answer. A `fetch` with a `Blob` as in `CalendarDownload` was rejected. It exists there because the secret travels in a header, and here the cookie travels by itself.

The section follows the section "Delete member" in structure and the CSV link in look, so it adds no new pattern. It stands before "Delete member", because a destructive action comes last.

### A test compares the export with the schema

An integration test in a module `own_schema` starts at `roster.members`, follows the foreign keys in `pg_constraint` to every table that refers to it directly or through another table, and lists all columns. Each column has to stand in one of two lists in the test. One maps it to its place in the file of a member whose rows fill every column, where the test expects a value. The other names the columns that stay out, which are hashes, the content of a mail and keys that only connect rows. A new column fails the test until somebody decides about it.

The test lives in `own_schema`, because the tests also run on the schema of a newer release, which may hold tables that this release does not know. Tests are no architecture, so there is neither a record nor a section.

### Affected sections of arc42

|Section|Change|
|-|-|
|3 Context and scope|The organizer also receives the data of one member as a JSON file.|
|5 Building block view|The interfaces of Roster, Participation, Access and Delivery gain the read of the stored data of one member. The binary gains the export, with `member_export.rs` in its place in the source code.|
|8 Cross-cutting concepts|"How contexts connect" says how the export puts parts side by side and why that is no join. "Authentication and authorization" says why Delivery takes no proof. "Retention of personal data" says that an exported file lies outside the periods, like the CSV file.|

No decision needs a record, because sections 5 and 8 hold every subject and no existing record changes.

## Risks / Trade-offs

- [An expired session or a member deleted meanwhile shows as a failed download of the browser and not as an alert of the page] → The page and the unsaved entries of its form stay. Loading the page again leads to the sign-in page or to the list of members.
- [The file holds much personal data and leaves the control of Adunata] → The notice next to the link says so, and the guide lists the file among the data that a deletion does not reach.
- [Free text in the file can name other people, such as a comment of the member or the description of a gathering in the calendar file of a waiting mail] → It is part of the stored data of the member. The guide names these texts and tells the organizer to read the file before handing it out.
- [Free text elsewhere names the person] → The page and the guide say that the export does not find it, and the guide keeps the steps by hand.
