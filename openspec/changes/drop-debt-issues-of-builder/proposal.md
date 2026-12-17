# Proposal

## Why

A builder may answer a review comment that does not block with an issue. The issue costs the builder nothing, so it is the usual answer to a comment that holds. A person later labels such an issue `factory` and a job builds it. The reviews of that job leave new comments that become new issues.

The run that merged #414 to #432 shows it. Nine jobs filed thirteen issues, #416 to #435, with about 53 points. About six of those points name a fault that a user or an operator of Adunata notices. The others ask for stricter tests, other texts or code that survives an input no caller sends. At least six of the nine jobs already built an issue that earlier reviews had left. Each job leaves more than one issue, so the number of open issues never falls.

Eight of the thirteen issues come from a round in which the builder was free to change the code. Five come from a settle run, which changes no file.

For work done by hand `AGENTS.md` already says that a remark that does not block gets a small fix or a short reply with the reason and no issue.

## What Changes

- One term replaces "debt worth keeping". It is a fault of Adunata, as the design defines it.
- A builder that builds a round fixes a comment or thread that holds and shows a fault in behaviour that the change added or changed. That holds also when it does not block and also in a text round.
- A builder that builds a round files at most one issue. It holds only faults in behaviour that the change neither added nor changed and that the round does not fix.
- A settle run files at most one issue. It holds only faults and comments that block and hold.
- Every other comment and thread gets a small fix or a reply with the reason. A remark of a remote review outside a thread keeps the rule of today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `.claude/agents/builder.md`: the section "Where you work", points 5 and 6 of its reading list and the sections "Replies", "Text round" and "Settle run".
- `.agents/skills/factory/SKILL.md`: the prompt of a text round.
- `factory/NOTICE.md`: the sentences about the reply or issue before a merge, about the issue of a settle run and about the text round.
- `AGENTS.md`: one sentence that sends a builder of the factory to its role for a remark that does not block.
- `factory/bin/job` keeps its behaviour. Two docstrings and a tooltip of `factory/dashboard.html` follow the new text round.
- The change touches paths of `human_paths` and paths the gate protects, so a person or an agent in a session builds it by hand and its pull request waits for a person.
- A job in progress needs no migration. The open issues stay as they are.
