# Proposal

## Why

The first three jobs with the review loop before the push needed a person four times. Two of those stops were disputes, in jobs 056 and 057. Both followed one pattern. A reviewer wrote a comment that did not block. The builder left the code as it was and gave its reason in `replies.json`. The next review raised the same point again, this time as a blocking comment, and the job went to `needs-human`.

In job 056 the reviewer had written in round 4 that its point "does not block this change". In round 5 the same reviewer blocked the job with it. Nothing in the code had changed in between that concerned the point.

A comment that does not block is the builder's decision. The builder may fix it, decline it with a reason or file an issue. A reviewer that turns the declined comment into a blocking one takes that decision back. The rule for disputes then sends the job to a person, although the first review had already said that the point holds up nothing.

## What Changes

- A comment that raises an earlier comment again never blocks when that earlier comment did not block and `replies.json` answers it. Its label and its decorations do not change that.
- `review-<r>.md` shows such a comment as not blocking and says why.
- A job goes to `needs-human` for a dispute only when the earlier comment blocked. That part of the rule stays as it is.
- The prompt of `job review` and the role `reviewer-ui` tell the reviewer that an earlier comment that did not block and has an answer is settled.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: the verdict of a review, the text of `review-<r>.md`, `earlier-comments.json`, the dispute check and the prompt of `job review`.
- `.claude/agents/reviewer-ui.md`.
- `.claude/agents/builder.md` and the skill `factory`, which describe when a comment blocks and when a job goes to `needs-human`.
- No change to a job in progress is needed. `job sync` reads the files of a round again and applies the rule.
