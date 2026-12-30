# Design

## Context

`JoinCheckStep.tsx` puts any title of a gathering into the text `join-check-opening`. Adunata does not know the grammatical gender of a title. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- One German sentence that is right for every title.

**Non-Goals:**

- Changes to the English texts, where "its" fits every title.
- Changes to the German form for one invited member, which holds no pronoun.

## Decisions

- The article replaces the pronoun, as in "For its 27 invited members this then holds:", in German "Für die 27 Eingeladenen gilt dann:". The sentence before it names the gathering, so the reference stays clear. The alternative of a pronoun for each gender needs a gender for each title, which nobody enters. This wording needs no decision record, because it is a text that the capability `projects` holds and no decision about the architecture.
- No section of `docs/arc42/` changes, because the change touches one text and no structure, flow or concept.

## Risks / Trade-offs

None.
