# Tasks

## 1. Builder

- [x] 1.1 Add the definition of a fault to the section "Where you work" of `.claude/agents/builder.md`, as the section "One term decides what a fault is" of design.md describes.
- [x] 1.2 Reword points 5 and 6 of the reading list as the section "A round that builds fixes the faults of its change" describes. Describe the issue of a round that builds as the section "The issue of a round that builds holds faults outside the change" describes. Reword the sentences of the section "Replies" that name an issue.
- [x] 1.3 Reword the section "Text round" as the section "A text round fixes such a fault too" describes.
- [x] 1.4 Reword the section "Settle run" as the section "A settle run keeps faults and comments that blocked" describes. Describe the form of both issues as the section "The issue names what goes wrong" describes.
- [x] 1.5 Search `.claude/agents/builder.md` for every other sentence that names an issue a builder files, tells the builder to fix what holds or tells it never to change code. Bring each in line.

## 2. Other texts

- [x] 2.1 Reword the prompt of a text round in `.agents/skills/factory/SKILL.md` as the section "A text round fixes such a fault too" describes.
- [x] 2.2 Reword both sentences of `factory/NOTICE.md` that the section "The other texts follow" names.
- [x] 2.3 Search the rest of `.agents/skills/factory/SKILL.md`, the other files in `.claude/agents/`, the usage text and the docstrings of `factory/bin/job` and `docs/` for a text that lets a builder file an issue, says what the issue holds or contradicts the new rules. Bring each in line. Change no behaviour of `factory/bin/job`.
- [x] 2.4 Add the sentence about a builder of the factory to the rule of `AGENTS.md` for a remark that does not block. Reword the texts about a text round that the section "The other texts follow" names.

## 3. Integration

- [x] 3.1 Sort every point of the issues #416, #417, #418, #422, #423, #424, #426, #428, #429, #431, #433, #434 and #435 by hand under the final definition, as fault of the change, fault outside the change or no fault. Read the issues with `gh issue view` and change none of them. Sharpen the definition when a point stays unclear, such as the description of an answer in the API document in #429 and the contrast in #416. Name the counts in the pull request.
- [x] 3.2 Run `factory/bin/job self-check`, `python3 dev/markdown_links.py` and `factory/checks.sh`.
