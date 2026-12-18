## Context

The scenario "Main action" under the requirement "Primary colour" in `openspec/specs/user-interface/spec.md` reads "every button that acts on a list ... has the page colour and an edge". The requirement "Controls of a list on the page colour" in the same file names search, filters and sorting with "such as", and it keeps the surface colour for the same controls inside a form. `client/src/components/Paging.tsx` renders "Previous" and "Next" with the button variant `outline`, which has the surface colour and an edge.

## Goals / Non-Goals

**Goals:**
- The scenario and the requirement agree about which controls of a list stand on the page colour.
- The paging buttons match both texts as they are.

**Non-Goals:**
- The colour of a chosen chip.
- Other buttons that stand on the page colour today.
- Any change of a colour or of code under `client/src`.

## Decisions

- The scenario "Main action" names search, filters and sorting with the words of the requirement "Controls of a list on the page colour", so both texts name the same controls. It refers to that requirement for their colour and does not repeat it, and it keeps their edge. Every other button that is no control of a list in the sense of that requirement has the surface colour and an edge, including "Previous" and "Next". The requirement then stays the one home of the colour rule, with its exceptions for controls inside a form and for a chosen chip. Stating the page colour in the scenario again would contradict both exceptions, for example on the page "Edit line-up".
- The scenario keeps the trigger "More filters", in German "Weitere Filter", as its example, because the requirement and its scenarios name it as a control of a list on every page with filters.
- The requirement "Controls of a list on the page colour" keeps its open list with "such as" and names "Previous" and "Next" as buttons that keep the surface colour. Closing the list to search, filters and sorting would move other controls, such as the select "Group by", out of the requirement and change what it asks of them.
- The buttons that turn the pages keep the surface colour. Moving them to the page colour would change a page, and no colour of a page changes.
- A new scenario "Paging buttons on the surface colour" and an end-to-end test on the member list check the colour of the paging buttons, as the requirement checks its other controls.
- None of these decisions is architecturally significant, because neither an operator nor a running instance notices a change of wording in a spec. The change drafts no decision record.

## arc42

No section of `docs/arc42/` changes. None of them repeats the wording of the scenario.

## Risks / Trade-offs

- [A reviewer reads "filters" narrowly and misses a filter control such as a chip] → The scenario "Main action" points to the requirement "Controls of a list on the page colour", whose scenarios list each control by page.
