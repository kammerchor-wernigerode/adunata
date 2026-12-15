## Context

See proposal.md for the motivation. Today `change` in `server/src/gatherings.rs` locks the named projects `FOR SHARE` in `deleted_projects`, then the gathering, and `join_error` refuses a join with `invited` once a member stands at the gathering. `invitations::place_line_ups` then places the line-ups. `projects::join_line_up` puts members in a line-up, ends their asked state and turns stored declines into responses. Every writer of a line-up locks the project `FOR UPDATE`, then the unended gatherings of the project in id order (`gatherings::lock_unended_in_projects`). A response through a link takes `FOR SHARE` on the invitation row only. `project_links` keeps one row per project and member with the hash of the link to the project and the asked state, plus `asked_declines` and `project_mail_gatherings`. `invitations::resolve` and `project_links::resolve` each find their row by `secret_hash`. The response page `client/src/routes/invitation/index.tsx` shows `InvalidLink` on 404. `GatheringForm.tsx` saves in one step, and `ProjectsField.tsx` lists only the stored projects for a gathering with invited members.

## Goals / Non-Goals

**Goals:**
- Join a gathering with invited members in the transaction that saves its form, with an outcome the organizer saw and confirmed.
- Let the old link of a member who became asked open the project without weakening any other link.

**Non-Goals:**
- "Revoke link", "Invite again" and the section "Asked" for organizers (#218). The revocation in tests uses the existing helper `project_links::testing::revoke`, which stays as it is.
- Changing how a gathering without invited members joins, or how leaving works.
- Past and cancelled gatherings joining a project.

## Decisions

Each decision of the issue and of intake stands as written there and in the delta specs. The decisions below settle what the issue left open.

### 1. Old links live in a new table and follow the link to the project

A member who becomes asked loses the invitation at the gathering. Its waiting mail goes through `mail::drop_waiting`, then the row is deleted, and its response and mail records go with it through the cascades. Before the delete, `project_links` stores the invitation's `secret_hash` in a new table `project_link_old_links (project_id, member_id, gathering_id, secret_hash UNIQUE NOT NULL, link_hash NOT NULL)`, primary key `(project_id, member_id, gathering_id)`, with foreign keys to `project_links (project_id, member_id) ON DELETE CASCADE` and to `gatherings ON DELETE CASCADE`. `link_hash` is the `secret_hash` of the `project_links` row at the time of the join.

`project_links::resolve` looks a hash up in `project_links.secret_hash` and then in `project_link_old_links`. An old link resolves only while `project_links.secret_hash` still equals its `link_hash`, and then under the same filter as the link to the project (asked or in the line-up, project not past). A newer mail (`ask`) replaces the hash and a revocation clears it, so both stop the old link without knowing that it exists. #218 needs no extra step either.

For the row in `project_links`, the join behaves like this:
- Without a row, it creates one as asked with the hash of a fresh secret that no mail carries, as `invitations` does for a link nobody holds.
- A row that is asked and has a hash stays as it is, so the member's earlier link keeps working.
- A row that is asked without a hash was revoked. It stays so, and the join stores no old link.
- A row that is not asked belongs to a member who left the line-up. Its dead link must not revive, so the join sets it asked with a fresh hash.

An invitation whose `secret_hash` is NULL stores no old link. That covers an invitation that was never notified and one whose link was revoked.

The retention task deletes the old links of a gathering after the second period, together with its invitations, because the gathering itself stays and its cascade never fires.

Alternatives: putting the old hash into `project_links.secret_hash` fails when the member already has a working link and loses the gathering for the notice. Keeping the invitation as taken out would keep it resolving on the routes of a gathering, show it in the overview and hide the gathering from the page of the asked member (`taken_off_at`). Deleting old links in `ask` and the revocation would make every future writer of the hash remember them.

Significance: not significant. The mechanism of [ADR 0011](../../../../docs/decisions/0011-personal-links-in-the-url-fragment.md) stays: random secret, hash only, fragment, header, the same 404 for every failure. Only the table that holds a hash changes, and the specs and arc42 document that.

### 2. A check route and a confirmation on save

`POST /api/gatherings/{id}/join-check` takes `{ projectIds }` and answers `JoinCheck { invitedCount, projects: [{ id, name, entering, asked, declined, neverAnswered, fromLineUp }], leaving: [{ firstName, lastName }], confirmation }`. One function in `gatherings` computes this outcome from the stored state, so the check and the save share it. `confirmation` is the hex SHA-256 of a canonical form of the outcome with the member ids behind each count. The `sha2` crate the server already has computes it. `GatheringInput` gains `joinConfirmation: Option<String>`. Without a matching confirmation, a save that adds a project to a gathering with an invited member answers the new `ErrorCode::Changed` at `projectIds`. `ErrorCode::Invited`, the `invited` branch of `join_error` and the catalog keys `projects-invited-only` and `error-projects-invited` are removed, because nothing answers them any more.

Alternatives: comparing counts misses two different outcomes with equal counts. A GET with repeated query parameters needs extra parsing, while the route stores nothing either way.

Significance: not significant. It adds a route and a field to the API of one feature, and an operator never sees them.

### 3. Who counts where

The outcome is computed per newly ticked project from the invitations that are not taken out. A member counts nowhere and is left as is when a line-up holds that member, as the line-ups stand before the join, of a project the gathering lies in after the save. So the counts of one project need not add up to the invited members. Accepted and tentative members enter the line-up whether they are active or not, as a member who joins by answering does. A member already asked in the project who accepted enters through `projects::join_line_up`, which ends the asked state and hands over the stored declines. "From the line-up" counts the active members of the line-up of the project whom `place_line_ups` would place at the gathering. When every count of every project is 0, the client saves with the confirmation and opens no step.

Significance: not significant. These are rules of the domain, and the specs hold them.

### 4. Locks and order of the writes

The request alone decides the lock path. With `joinConfirmation` present, `change` locks every named project `FOR UPDATE` in id order. It then locks, in one statement in id order, this gathering together with the unended gatherings of the named projects. After that it locks the invitations of the gathering `FOR UPDATE` and only then reads the gathering. This is the order every writer of a line-up keeps, projects first and then gatherings by id. It cannot deadlock with them, and a response through a link waits on the invitation row until the join commits. Without the field, `change` keeps today's path. It refuses with `changed` before it writes anything if the save turns out to join a gathering with invited members.

Under these locks `change`:
1. checks validation, `cancelled`, `deleted` and the confirmation, and stores nothing on a refusal,
2. writes the projects and the fields of the gathering,
3. for each newly ticked project, makes each member who declined or never answered asked as decision 1 describes, and for the earliest project only stores the old link. It stores each decline through `project_links::store_decline` with the comment of the response,
4. deletes the invitations of those members,
5. calls `projects::join_line_up` for each newly ticked project with the members who accepted. That locks gatherings this transaction already holds and places the members,
6. calls `place_line_ups` for the gathering, as today.

Significance: not significant. Lock order is a property of the code inside one transaction. An operator or a running instance notices only that no deadlock occurs.

### 5. Earliest project

With two or more projects in one step, the old link goes to the project whose first day after the join is earliest, counting cancelled gatherings as "Span and order of projects" does. A tie goes to the lower-cased name, then to the id. The join includes the gathering itself, so every ticked project has a first day. In the other projects the member is asked with a fresh hash that no mail carries, so the member has no working link there.

Significance: not significant. It is a domain rule in the specs.

### 6. Arrival on the client

On a 404 of `GET /api/invitation`, the response page asks `GET /api/project` with the same secret. On 200 it navigates to `/project` with the fragment `#<secret>` and `replace: true`. On a 404 it shows the invalid link as today, and any other status throws to the error of the route. `ProjectPage` gains `movedGathering: string | null`, the title of the gathering of the old link while that gathering lies in the project. The page renders the notice in its existing live region (`role="status"`) as a paragraph inside the shared component `client/src/components/Frame.tsx`, the frame in the text colour that `ProjectsPreview` also uses. `RootLayout` moves the focus to the `h1` after the path changes.

Significance: not significant. The secret still travels only in the fragment and the header, as ADR 0011 decides.

### 7. The step in the form

The prototype of the redesign draws the step in place of the page title and the form, with "Check the change" as the `h1` and the body as a card named by it. The step follows that layout. The project names stay `h3`, as the issue decides. A new component `client/src/routes/_organizer/gatherings/-components/JoinCheckStep.tsx` renders the step. The edit page hides its `PageTitle` and `GatheringForm` hides the form while the step is open, both still mounted, so react-hook-form keeps every value. The form opens the step after its own client checks, from the answer of the check route, and treats a 422 of that route as a refused "Save". The step also opens when a plain "Save" is refused with `changed`. After the save from the step, `GatheringForm` navigates as "Save" does and passes `savedGathering` in the history state. The page of the project already shows it. The overview of the gathering then shows `gathering-saved` through `useArrivalNotice`.

Significance: not significant. This is the layout of one page.

### 8. Texts the issue does not give

The delta spec of `projects` writes out these texts:
- the singular forms
- the split of the asked members when one part is 0
- the short closing sentence when nobody becomes asked
- the text after a refusal with `changed`

The last one is new, because the issue and the prototype give no state for it. Without it, a second click would hide that the numbers moved.

Significance: not significant. These are interface texts.

## Risks / Trade-offs

- [The join deletes the responses of members who become asked] → It runs only after the organizer confirmed the exact outcome, and a decline stays stored as the decline of the asked member. Pending members lose nothing that existed.
- [A second hash opens a project for a member] → It opens only what the member's link to the project opens, works only while that link is unchanged, and is stored as a hash in a table that only `project_links` writes.
- [A member who became asked without an active link, or in a second project, has no working link until a mail of the project brings one] → The step tells the organizer who becomes asked. "Invite again" in #218 sends that mail.
- [The response page sends a second request for every invalid link] → Only on a 404, which is rare and cheap.
- [`FOR UPDATE` instead of `FOR SHARE` on named projects for a confirmed join] → Only on that path, and in the order every writer of a line-up uses.

## Migration Plan

Migration `0017` creates `project_link_old_links`. It starts empty, and dropping it loses no link that existed before.

## Documentation

- `docs/arc42/05-building-block-view.md`: `gatherings` now also depends on `project_links`, for asking and storing old links, and on `projects`, for `join_line_up`. The table rows of `gatherings` and `project_links` name the check route and the old links.
- `docs/arc42/06-runtime-view.md`: a new scenario "Joining a gathering with invited members" with the order of decision 4.
- `docs/arc42/08-cross-cutting-concepts.md`: the data model gains `project_link_old_links` in the diagram and the table. "Personal links" states the one exception to "A secret of one kind fails with status 404 on the routes of the other" and that an old link follows the hash of the link to the project. "Retention of personal data" names the old links among the records that go with the invitations, and "Personal links" says that an old link expires with them.
- `docs/operating/configuration.md`: the row of `response-days` names the old links to gatherings among what Adunata deletes.
