# Proposal

## Why

The server has no target architecture. Its feature modules depend on each other in circles, each module holds routes, rules and SQL in one file, and no document says how to cut the code or which direction a dependency may take. The quality goals name neither maintainability nor reliability, so no change to the structure can be judged against a goal.

This change derives a target architecture from Gernot Starke, "Effektive Softwarearchitekturen", 10th edition, the book behind the iSAQB CPSA-F certification. It follows the tasks of architecture work in the order of the book: clarify requirements, design the domain, design the structure, define concepts, communicate and evaluate. It replaces the direction sketched in issue #408.

## What Changes

- The architecture documentation in `docs/arc42/` describes the target architecture of the server: two new quality goals with their scenarios, five bounded contexts with a context map, the style ports and adapters inside each context and one concept for each cross-cutting topic.
- A table in the section on risks and technical debt says for each context, for the shared kernel and for the binary whether the code already follows the target. It shrinks with every later change and disappears at the end.
- Text of the documentation that describes the structure of feature modules and technical modules is deleted without a replacement where the target has no such thing.
- Two new decision records. ADR 0028 supersedes ADR 0007. ADR 0029 supersedes the rule of ADR 0001 for which decision gets a record and places a decision in the section of the architecture documentation that holds its subject.
- The rule for decisions in `AGENTS.md`, the rules for a design in `openspec/config.yaml` and the skills `delete-comment` and `review-change` follow ADR 0029.
- The skill `arc42` follows chapter 5 of the book in 14 points, such as the place of a decision, the levels of the building block view and the content of a black box.
- The rules for Rust in `AGENTS.md` get a new wording for traits and for modules, because ports are traits with one production implementation.
- This change builds no code. Each later step of the migration is a change of its own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The change sets `skip_specs: true`, because no behavior of Adunata changes. Where the target architecture implies behavior that people notice, such as an identifier on the message for a technical error, the change that builds it carries the delta.

## Impact

- `docs/arc42/`: sections 1, 2, 4, 5, 6, 8, 9, 10, 11 and 12
- `docs/decisions/`: two new records, ADR 0007 becomes superseded and ADR 0001 partly superseded
- `.agents/skills/arc42/SKILL.md`, and one rule each in the skills `delete-comment` and `review-change`
- `AGENTS.md`: the rules for Rust and the rule for decisions
- `openspec/config.yaml`: the rules for a design
- Issue #408, which this change answers, and issue #345, which the migration needs first
- No code, no API, no dependency and no setting changes
