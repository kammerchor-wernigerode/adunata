# Design

## Context

See [proposal.md](proposal.md) for the motivation. Roster owns the data of a member. Participation owns the line-up, stores only identifiers of members and reads their names and sections from Roster through the port `Members`. The section of a member already travels the whole way that the sheet music form needs: column in `roster.members`, `MemberDetails`, `MemberView`, `Member` of Participation, `LineUpMember` of the API, form of a member and page of a project.

## Goals / Non-Goals

**Goals:**

- The form takes the way of the section and adds no mechanism of its own.

**Non-Goals:**

- No seam for a form per project. Should it come, the line-up gets a value of its own that wins over the one of the member.

## Decisions

**The form is a property of the member in Roster.** It describes a habit of the person and does not change with the project. Storing it at the line-up was rejected, because organizers would enter the same value for each project. Storing it at the response was rejected, because responses come after the copies are ordered and expire.

**The value is an optional enum with `paper` and `digital`.** In the database it is the nullable column `sheet_music_form` of type `TEXT` with a `CHECK` on both values. "Not specified" is the missing value and no third variant, as for the section. A boolean was rejected, because its name would have to favour one form and a further form would need a new column.

**The API refuses an unknown value while it reads the request.** The field is a serde enum, as `Beds` in the responses. The answer has status 422 without a field code. The select offers only known values, so no text for the field is needed. A missing key means not specified, as for `sectionId`.

**The line-up in the API carries the form of each member, and the client counts.** `GET /api/projects/{id}/line-up` already holds every member, and the page already counts the inactive ones from it. A count on the server was rejected, because it adds a second source for the same numbers. Reading `GET /api/members` on the page of the project was rejected, because it loads the whole ensemble for one line.

**Only the line-up of a project gets the field.** The overview, the shortlist, the asked members and the line-up of a gathering do not show the form, so their answers do not hold it. The routes behind links have answer types of their own and stay as they are.

**Four texts build the line.** One text is the frame "Sheet music: { $parts }" and three are the parts with their count. The client joins the parts that are not 0 with ", ". One text with three counts was rejected, because each part can be left out. `Intl.ListFormat` with a conjunction, as for places, was rejected, because the line holds no "and". The parts have no plural forms in either language. The lead "Sheet music" names what the numbers count, as "Tone of texts" of the capability `localization` asks.

**The select and the line have different German words.** The select says "Sheet music", in German "Notenform", because it asks for the form. The line starts with "Sheet music", in German "Noten", because it counts copies.

### Architecture documentation

No decision needs a record. That the form belongs to the member in Roster, and that Participation reads it through its port, is documented in the sections below and changes no existing record. The other decisions are details of API, client and texts and get neither a record nor a section.

|Section|Change|
|-|-|
|[05 Building block view](../../../../docs/arc42/05-building-block-view.md)|The sentence that describes a member in Roster names the sheet music form.|
|[08 Cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md)|The point about what Participation asks Roster for names the sheet music form next to names and sections.|
|[12 Glossary](../../../../docs/arc42/12-glossary.md)|New term "Sheet music form", in German "Notenform", of Roster. The entry of the member in Participation names the form.|

[Personal data](../../../../docs/operating/personal-data.md) in the operating guide names the form in the member record and among the data that no other member sees.

## Risks / Trade-offs

- [Organizers enter the form member by member at the start] → The line names how many are not specified, so a gap is visible. Issue #778 can later change several members at once.
- [A client that does not know the key clears the form when it saves a member] → This holds for the section too. The server ships its own client, so it only affects a page that was open during an update.

## Migration Plan

One migration with the next free number adds the nullable column. It copies nothing and leaves the oldest schema version alone: an older release names its columns in every statement, so it neither fails on the new column nor overwrites it. After a return to the newer release the stored forms are still there.
