# Tasks

Every task follows the skill `arc42` as task 1.1 leaves it. A task is done when `python3 dev/markdown_links.py` prints nothing and the named content is in the named file.

## 1. Skill and rules

- [x] 1.1 Change `.agents/skills/arc42/SKILL.md` in the 14 points of design.md, "Changes to the skill `arc42`", including its table of sections, its table of confusions, its table of diagrams and its checklist. Verify that the skill no longer asks for every module of `server/src/main.rs` on level 2 and that it names the four parts of a black box.
- [x] 1.2 Change the rules for Rust in `AGENTS.md` as design.md, "Changes to the rules for Rust in `AGENTS.md`", says. Verify that the rule for traits names ports, that a rule names crates and rings and that the rule about modules is limited to code that does not follow the target yet.
- [x] 1.3 Change the rule for decisions in `AGENTS.md` and the rules for a design in `openspec/config.yaml` to the rule of decision 9, and point the skills `delete-comment` and `review-change` to ADR 0029. Verify with a search that none of these files names ADR 0001 as the rule for what gets a record.

## 2. Quality goals and scenarios

- [x] 2.1 Write the seven quality goals in the order of decision 1 and a table of quantities for one instance into `docs/arc42/01-introduction-and-goals.md`. Take the quantities from `docs/arc42/02-architecture-constraints.md` and ADR 0006 and invent none. Verify that reliability has rank 3 and maintainability rank 4.
- [x] 2.2 Write the 20 scenarios of decision 1 into `docs/arc42/10-quality-requirements.md` under the headings reliability, maintainability and compatibility, with a column for the priority, and move the scenario "Change of the API" under maintainability. For each scenario name the test or check that verifies it today, or state that none exists yet. Verify that the heading "Changeability" is gone and that every scenario has an entry in the column "Verified by".

## 3. Decision record

- [x] 3.1 Write `docs/decisions/0028-one-process-and-one-database-for-all-contexts.md` from the draft in decision 8, following `docs/decisions/_decision_template.md`. If the number 0028 is taken, use the next free one everywhere. Verify that the record links to ADR 0007.
- [x] 3.2 Set the status of `docs/decisions/0007-modular-monolith.md` to "Superseded by" with a link to the new record and change nothing else in it. Add the new record to `docs/arc42/09-architecture-decisions.md` and show ADR 0007 as superseded there. Verify that the table lists both.
- [x] 3.3 Write `docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md` from decision 9, following `docs/decisions/_decision_template.md`. Keep ADR 0001 accepted and name in its status the rule that ADR 0029 supersedes, add the record to `docs/arc42/09-architecture-decisions.md` and link it from the conventions in `docs/arc42/02-architecture-constraints.md`. Verify that the table lists both records.

## 4. Structure

- [x] 4.1 Rewrite the white box of the server in `docs/arc42/05-building-block-view.md`. Level 2 shows the five contexts, the shared kernel and the binary with the two kinds of arrows, the reason for the cut and the rejected alternatives of decisions 2 and 3. Each context gets a black box with responsibility, interface, place in the source code and open points. Delete the diagram of all modules and the paragraph that explains each cycle. Leave level 1 and the white box of the client as they are, except for links that break. Verify that the diagram of level 2 has no more than twelve boxes and no cycle.
- [x] 4.2 Add level 3 for Participation to the same file, with the aggregates, their root entities, inner entities and value objects, the domain service and the domain events of decision 4, and mark the cut of the aggregates as an open point. Verify that no other context has a level 3.
- [x] 4.3 Change `docs/arc42/04-solution-strategy.md` as the table "Affected arc42 sections" of design.md says. Verify that no row links to ADR 0007 and that reliability and maintainability each have a row.

## 5. Concepts

- [x] 5.1 Write the concept "Context" with the four rings, the primary and secondary ports and the separation of commands and queries into `docs/arc42/08-cross-cutting-concepts.md`, with the reason and the rejected alternatives of decision 5 and how contexts connect from decision 6. Verify that the building block view links to it and repeats none of it.
- [x] 5.2 Write or rewrite one concept for each remaining line of the table in decision 7 in the same file. Delete the data model across all tables and the sentence that no decision covers reads of foreign tables. Keep every concept that the target does not touch. Verify that each line of the table of decision 7 has its concept under a heading in the file and that no concept names a feature module or a technical module.

## 6. Scenarios at run time, risks and terms

- [x] 6.1 Reduce `docs/arc42/06-runtime-view.md` to three scenarios of the target: one use case from an HTTP request to the commit, one domain event across two contexts with a refusal, and one technical error with rollback, log entry and identifier. Delete every other scenario. Verify that each participant of a sequence diagram is a building block of section 5, a ring or a port of the concept "Context" or PostgreSQL.
- [x] 6.2 Change `docs/arc42/11-risks-and-technical-debt.md`: add the table that says for each of the five contexts, for the shared kernel and for the binary that the code does not follow the target yet, add the risks of design.md, reword the risk about reads of foreign tables for the code of today and correct the mitigation that names checked module boundaries. Verify that the table has seven rows and that every row says "not started".
- [x] 6.3 Change `docs/arc42/12-glossary.md`: add the five context names and the terms bounded context, aggregate, entity, value object, domain service, domain event, repository, use case, port and adapter, add a column for the context of a term and delete "Feature module" and "Technical module". Verify with a search that no file under `docs/` or `openspec/specs/` still uses one of the two deleted terms.

## 7. Check of the whole

- [x] 7.1 Read sections 1, 2, 4, 5, 6, 8, 9, 10, 11 and 12 once against the checklist of the skill `arc42` and against design.md. Delete every sentence that describes the structure of today as if it were the target. Verify that `python3 dev/markdown_links.py` prints nothing and that `factory/checks.sh` passes.

## Workflow follow-up

- Comment on issue #408 that this change replaces its direction and name what differs.
- Each step of the migration is a change of its own. The first one is issue #345, the second one creates the Cargo workspace and the context Roster as the prototype.
- The prototype measures the job `Build (x86_64-linux)` and `factory/checks.sh` and reports the share of tests without a service. A limit for the duration is set before a second context starts.
- Three changes of the software factory, each built by hand: the role `reviewer-architecture`, the rule for a design in `openspec/config.yaml` and the metric of contexts per job on the dashboard.
- Archive the change after its pull request is merged.
