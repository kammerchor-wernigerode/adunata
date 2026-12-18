## Context

The scenario "Main action" under the requirement "Primary colour" in `openspec/specs/user-interface/spec.md` reads "every button that acts on a list ... has the page colour and an edge". The requirement "Controls of a list on the page colour" in the same file names search, filters and sorting. `client/src/components/Paging.tsx` renders "Previous" and "Next" with the button variant `outline`, which has the surface colour and an edge.

## Goals / Non-Goals

**Goals:**
- The scenario and the requirement name the same controls of a list.
- The paging buttons match the scenario as they are.

**Non-Goals:**
- The colour of a chosen chip.
- Other buttons that stand on the page colour today.
- Any change of a colour or of client code.

## Decisions

- The scenario names search, filters and sorting, as the requirement "Controls of a list on the page colour" does. This is a decision of the issue. Reusing the words of the requirement keeps one list of those controls in the capability.
- The buttons that turn the pages keep the surface colour, and the scenario names them as an example of every other button. This is a decision of the issue. Naming them stops a reviewer from counting them as controls of a list. The alternative of moving them to the page colour would change a page, which the issue rules out.
- No colour of a page changes. This is a decision of the issue.
- The example "More filters", in German "Weitere Filter", stays as an example of a filter, as intake's scope allows.
- None of these decisions is architecturally significant, because neither an operator nor a running instance notices a change of wording in a spec. The change drafts no decision record.

## arc42

No section of `docs/arc42/` changes. None of them repeats the wording of the scenario.

## Risks / Trade-offs

- [A reviewer reads "filters" narrowly and misses a filter control such as a chip] → The requirement "Controls of a list on the page colour" and its scenarios list each control by page, and the scenario points to the same set.
