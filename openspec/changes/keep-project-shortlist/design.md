# Design

## Context

See `proposal.md` for the motivation and the specs for the behavior. These facts of the code shape the approach:

- Every way to become asked or to join the line-up ends in one of three methods of the aggregate `LineUp` in `server/participation/domain/src/line_up.rs`: `ask`, `ask_through_join` and `join`. The use cases call them directly or through `Placement`.
- `LineUp` records the members a change touches in `changed`, and `store_line_up` in `server/participation/adapters/src/line_up_store.rs` writes only their rows. Every writer holds the project first, so writers of one project follow each other.
- `delete_line_ups`, `lock_line_ups` and `delete_from_line_ups` of the same store serve the deletion of a project, the retention and the deletion of a member. The retention finds its projects through `projects_with_rows`.
- `ChoiceStep.tsx` in `client/src/participation/invite/` holds preselection, search, view, head and rows together with the history of the steps. The page "Set line-up" holds its ticks in the page and shows rows that are added and removed.
- `ProjectLineUp.tsx` groups by section, measures its width and folds the groups.

## Goals / Non-Goals

**Goals:**

- The rule that a member has one state per project holds in one place, whatever changes the state.
- The new page and the new section share the parts that the selection and the line-up already have.

**Non-Goals:**

- A general model of states. "Asked" and "Line-up" keep their storage.
- A history of who shortlisted whom, or a sign that another organizer edits the list.

## Decisions

### Decisions of the issue

These are settled and the specs carry them: one shortlist for all organizers, no mail and no place at a gathering, a save of only the changed ticks, one state per member, only active members can be added while inactive ones stay, folding as for the line-up, deletion with project and member, expiry with the line-up, the export and the unchanged "Invite members".

### The shortlist is part of the aggregate "Line-up"

`LineUp` gets a set of shortlisted members. `ask`, `ask_through_join` and `join` remove the member from it, and one new method changes it with added and removed members and refuses members who are asked or in the line-up. So no use case has to think of the shortlist, and the lock of the project already orders a save and an invitation at the same moment.

An aggregate of its own was rejected, because the rule of one state would span two aggregates and each of the use cases that ask or join would have to load both. A third value next to `asked` in `project_links` was rejected, because a row there means that the member had a link, and the export and the page of a member read it so.

Place: level 3 of the building block view. No record, because that section holds the aggregates and their rejected alternatives.

### A table of its own

The migration, `0034` unless another one comes first, creates `participation.shortlists` with `project_id` and `member_id` as primary key, an index on `member_id` and foreign keys without a cascade, as the newer tables of the schema have them. It stores no time and no organizer, because nothing shows them and they would be more personal data.

An older release does not know the table. Its deletion of a project or a member would fail on the foreign key, and it would leave asked members on the shortlist. So the migration raises `configuration.schema_compatibility` to its own number, as migration 32 did for the same reason. A cascade was rejected, because it hides the first failure and not the second.

Place: the concept "Persistence and migrations" already holds this rule, so nothing changes there and no record is needed.

### Routes beside those of the line-up

`GET` and `POST /api/projects/{id}/shortlist` follow the line-up with `memberIds` and `removedMemberIds`. The answer to a change is 204, because the page needs no numbers. A member who cannot be shortlisted is left out without a refusal, as the line-up does, because the list of an organizer can be older than the state of a member. The use case holds the project, then the named members against deletion, then reads who is active, in the order of `change_line_up`.

No record and no section, because the description of the API is generated from the code.

### Expiry and the number in the log

`line_ups_and_links` counts the rows of a shortlist. A new field was rejected, because the shortlist expires with the line-up under one rule. `projects_with_rows` also has to find a project that holds only a shortlist, otherwise it would never expire. The question before a shorter retention period names the shortlists too, because an organizer who confirms it loses them for good.

Place: the concept "Retention of personal data". No record, because the period and its rule stay.

### Ticks live in the page

The page keeps its ticks as "Set line-up" does, as changes against the stored shortlist. When the list loads again, unchanged rows follow it, and a member who became asked meanwhile loses the checkbox and the tick, also when the asking ends again while the page is open. The storage of the selection for an invitation was rejected, because it serves the way between two steps, and this page has one.

"Save" is locked while a preselection loads. Otherwise a save would report success without the members the organizer just chose. Dropping the late answer was rejected, because it would leave them out as silently.

"Save" sends the request also without a changed tick. This needs no second path and gives the notice that the issue asks for in every case.

A save that ends after the organizer opened another page leads nowhere, as in the form of a gathering. The check moves out of that form into a hook. "Set line-up" uses it too, because both pages save in the same way. A lock of the navigation during the save was rejected, because a slow answer would hold the organizer on the page.

### Shared parts of the client

`ChoiceStep.tsx` stays the step of an invitation. What both pages need moves out of it into parts of `client/src/participation/invite/`: the load and use of a preselection as a hook, and the head "Select all shown". `MemberRow` serves the rows. A mode of `ChoiceStep` for the shortlist was rejected, because its steps, its stored choice and its alert about a missing tick have no meaning here.

From `ProjectLineUp.tsx` the grouping, the measured width and the folding move into one component beside it that takes the members, the text of a trigger, the names of a group and the prefix of the remembered fold. Both sections use it. The remembered folds share the storage of `lineUpStorage.ts`. The keys of the shortlist get a prefix, because otherwise opening a group in one section would open it in the other on the same page.

Place: the white box of the client describes the folders and not single components, so nothing changes there.

### Layout of the section and the page

The heading of the section, then its button and then the box follow each other as in the section "Line-up". A wireframe of the issue shows the button at this place. The box is the component `Section`. The section shows no line about inactive members, because the issue asks only for the mark at the name. The page stands in the narrow column of "Invite members". Its status line and the text of each row reserve room for every text they can take, because the text with the most letters is not always the widest. So a tick moves no row. The state of a changed row is its text, and the grey of the wireframes is no requirement.

When only the sections of the ensemble fail to load, the names stand without groups and only "Line-up" shows the failure. So one failed load gives one alert, as the page already promises for "Asked".

### Affected sections of arc42

- `docs/arc42/05-building-block-view.md`, level 3 of Participation: the aggregate "Line-up" holds the shortlisted members and its methods keep one state per member. The rejected aggregate of its own stands there with its reason.
- `docs/arc42/08-cross-cutting-concepts.md`, "Retention of personal data": the second period also deletes the shortlist.
- `docs/arc42/08-cross-cutting-concepts.md`, "Concurrency": the deletion of a member removes its rows on every shortlist without a lock on a project, which is safe for the same reason as for the line-up.
- `docs/arc42/04-solution-strategy.md`, the row about data protection: the shortlist expires too.
- `docs/arc42/12-glossary.md`: a new term "Shortlist", and the shortlist in "Project" and "Retention period".

No decision of this change needs a record, because each has its section or is no architecture.

## Risks / Trade-offs

- [A new way to join or to be asked could bypass the aggregate] → The store writes line-up, asked state and shortlist from the same aggregate, and a test for each of the three methods holds the rule.
- [Moving parts out of `ChoiceStep.tsx` and `ProjectLineUp.tsx` can break the pages that use them] → Move them in commits of their own without a change of behavior. The existing tests of both invite pages and of the page of a project stay as they are.
- [Three lists make the page of a project long on a phone] → The groups fold from 24 members on, as for the line-up.
- [An organizer does not learn that a save left out a member who was asked meanwhile] → The page of the project that opens shows the member under "Asked" or "Line-up".

## Migration Plan

The migration adds an empty table and changes no row. After it, an older release refuses to start on the database. An operator can return to one only with a backup from before the update.
