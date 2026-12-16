# Design

## Context

See proposal.md for the motivation. The relevant code today:

- `resolve` in `server/src/project_links.rs` refuses a link without a secret, of a member who is neither asked nor in the line-up, or once `max(gatherings.last_day)` of the project lies before today. `link_state` reports `secret_hash IS NOT NULL AS active` and ignores the last day. `LineUpEntry.link` in `server/src/projects.rs` carries that `ProjectLinkState`.
- `LineUpMember` of `GET /api/projects/{id}/line-up` carries `lapsingAcceptances` and `remindable` but nothing about the link, and the status line in `projects/$projectId/line-up/index.tsx` builds its parts from that list.
- `ProjectLinkSection.tsx` and `RemoveFromLineUp.tsx` read `link.active`.
- `send()` in `projects/$projectId/invite/index.tsx` replaces the history entry of the step "Check" with the page of the project. The entry of the step "Choice" before it keeps its ticks in `location.state.invite`.
- `ChoiceStep.tsx` reads `eligible` through the ref `latestEligible` when a preselection resolves, while the `skipped` callback of the invite page closes over the `askedIds` of the render that made it.
- `ProjectAsked.tsx` passes `defaultOpen` to `Collapsible` once and returns `LoadFailed` without its section when the asked members fail. `ProjectLineUp.tsx` shows `LoadFailed` inside its section and its retry refetches the line-up and the sections.
- `add()` in `AskedLineUp.tsx` awaits `joined()` before `onDone`, so a throwing GET skips `onDone`.

## Goals / Non-Goals

**Goals:**
- One rule for whether a link to a project works, used by the refusal and by the reported state.
- Each gap of the issue closed with the smallest change in the component that owns it.

**Non-Goals:**
- The mails of a project and their texts.
- A waiting mail of a project that goes out after its link was revoked.
- The selection of members of a gathering, which has no asked members.
- The sentence of "Stop asking", which stays unconditional.

## Decisions

Decisions taken from the issue, kept as the issue states them:

1. For a project whose last gathering has ended, the page of a member shows "link expired", in German "Link abgelaufen", and no "Revoke link".
2. The status line of the page "Edit line-up" gains "{count} links to the project stop working", in German "{count} Links zum Projekt gelten nicht mehr", with the singular "one link to the project stops working", in German "ein Link zum Projekt gilt nicht mehr", and leaves the part out with 0.
3. After a send, "Back" from the page of the project shows the choice without the ticks of the members just invited.
4. The section "Asked" opens once the line-up has loaded empty, also after a failed first load.
5. A failed load of the asked members shows its alert inside the section "Asked" with the heading. When the asked members fail while the section "Line-up" shows its error, because the line-up or the sections fail, the page shows one alert.
6. After "Add to the line-up" the page reads the member again on every path, also when the check after the POST fails.
7. The notice about skipped asked members counts against the same list as the ticks.
8. The requirement of the section "Asked" gains the rule that it stays folded when the line-up fails to load, with a scenario.
9. Tests cover each decision. One test opens the page of a member, sends the invitation, opens the page again and expects a fresh request, also for a first invitation whose cached entry is a 404.
10. The test for inactive asked members waits for the gatherings of the project before its negative assertion. The test for the folded section opens it and finds the names and "Invite again". The server test for a decline at a gathering that left the project first asserts one decline while the gathering lies in the project.
11. The browser tests also run the section "Asked" with 1 and 18 asked members and with an active asked member who has declines and a failed mail.
12. The doc comment of `sql` in `client/e2e/project.e2e.ts` gives the real reason: the invite route invites active members only, and the tests need inactive members and fixed secrets.

Decisions settled by intake:

13. **Third state of the link.** `ProjectLinkState` replaces `active: bool` with `state`, an enum serialized as `active`, `revoked` or `expired`. A boolean `expired` next to `active` was the alternative, but it allows the meaningless pair `active: false, expired: true` and makes every reader combine two fields. The client of Adunata is the only reader, so renaming the field breaks no one outside.
14. **Revoked wins.** A link without a secret is `revoked`, also in a past project, because the organizer's act is the stronger fact and "Invite again" is not offered there anyway.
15. **Order of the status line.** The new part stands last, after the lapsing acceptances.
16. **Only working links count.** The new part counts members ticked for removal whose state is `active`. A revoked or expired link loses nothing. The page of one member likewise leaves out "The link to the project stops working then." for an expired link.
17. **Choice by hand stays.** An organizer who opened or folded the section "Asked" by hand keeps that state when the line-up loads later.
18. **Heading without count.** While the asked members fail to load, the heading reads "Asked", in German "Angefragt", from a new key `asked-heading`, because no count is known.
19. **One alert in "Line-up".** When the asked members fail while the section "Line-up" shows its error, because the line-up or the sections fail, the section "Asked" is missing and the alert of the section "Line-up" stands alone. Its "Try again" refetches the asked members too.

Decisions of this design:

20. **One home of the expiry rule.** A SQL expression in `project_links.rs` decides whether a row of `project_links` works by its secret and the last day of the last gathering of its project, and both `resolve` and `link_state` use it, together with the line-up read. The membership condition of `resolve` (asked or in the line-up) stays in `resolve`, because `link_state` is only read for such a member. Keeping the rule in Rust after the query was the alternative, but the read of the line-up needs it per row in SQL.
21. **Flag in the read of the line-up.** `LineUpMember` gains `linkActive: bool`, filled as `remindable` is, because the page "Edit line-up" needs the state per member and has no other read that holds it. The full `ProjectLinkState` with the mail was the alternative, but the page needs only the boolean.
22. **Clearing the ticks after a send.** After a successful POST the page replaces the state of the entry of the step "Choice" with an empty choice before it opens the page of the project, so the history keeps no ticks of a sent invitation. When the step "Check" was opened without a choice before it, there is no such entry and nothing to clear. The builder chooses the router calls. The behaviour is pinned by the scenario "Back after a send".
23. **Skipped count in `ChoiceStep`.** `ChoiceStep` keeps the set of asked members of the latest render in a ref beside `latestEligible` and counts the skipped members from it when a preselection resolves. The prop `skipped` turns into the text for a count, so the page no longer closes over its own `askedIds`.
24. **Open state of the section "Asked".** `ProjectAsked.tsx` controls `open` itself. It starts as `undefined` and turns open once the line-up has loaded empty and no read of it runs, so a stale empty line-up from the cache does not open it and a later member of the line-up never folds it. The organizer's choice by trigger stays.
25. **Read again after the addition.** `add()` calls `onDone` after the POST and the check whatever they did, with the notice only when both succeeded. Both buttons stay disabled until that read ends, so no second addition and no "Stop asking" can start meanwhile. A `finally` is out, because React Compiler skips a component with one.

Architectural significance: none of these decisions is significant as ADR 0001 defines it. The third state changes a field of an organizer route that only the client of Adunata reads, and the rest are pages and tests, so no operator and no running instance notices a difference beyond the pages. The change drafts no record.

Affected arc42 sections:

- `docs/arc42/08-cross-cutting-concepts.md`, section "Personal links": the paragraph on links to projects says that the state an organizer sees, works, revoked or expired, follows the same rule that refuses the link.

## Risks / Trade-offs

- [The client reads the old field `link.active` somewhere the builder misses] → the generated types drop `active`, so `pnpm run build` fails at every reader.
- [The expiry rule diverges again] → one SQL expression with a server test per edge: last day today, yesterday, cancelled last gathering, no gathering, revoked in a past project.
- [Clearing the history entry races the navigation to the page of the project] → the scenario "Back after a send" in a browser-level integration test catches it.
