# Proposal

## Why

In a text round `job review` may skip the call of the code review. It then writes an empty list of comments. The rest of the script treats that empty list like the result of a review. That is wrong in three places. A fourth gap lies in the skip itself.

- The check before a merge asks for a reply to each comment of the round. After a skipped review the round has none, so the comments of the last review that made a call need no reply. In the run that merged #360 to #388, the job of #375 merged with two such comments without a reply. The builder had fixed both, so nothing was lost. The script did not check it.
- The next review reads the comments of the newest earlier review as earlier comments. After a skipped review that list is empty. The review of round 3 of the job of #375 knew none of the seven comments that round 2 had settled, so it could have raised each of them again as blocking.
- A blocking thread of a remote review stays in the earlier comments of every later round. The skip asks that the round changed the file of each of them. In the jobs of #364, #360 and #388 a thread that an earlier round had fixed and a review had judged forced a full review of a round that changed only text.
- The skip asks that the round changed the file of a blocking comment only when that file holds code. A builder of a text round can leave a blocking comment about a text unchanged. The review is skipped and nobody notices.

## What Changes

- After a review without a call, the check before the merge also asks for a reply to each earlier comment of a local review that does not block. It asks for the threads of the newest remote review as today.
- `job review` skips the call only when the round changed the file of every blocking comment, also of one about a text.
- A thread or remark of a remote review no longer counts for the skip once a code review that made a call ran in a later round.
- The earlier comments of the round after a review without a call hold the comments that do not block from the round before.
- The builder writes a reply for every comment that does not block, also for one that it fixed or moved into an issue.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: `job review`, the list of earlier comments and the check before a merge.
- `.claude/agents/builder.md`: the section "Text round" and the rule for replies.
- `.agents/skills/factory/SKILL.md`: the prompt of a text round, the step `code` and the settle run.
- A job in progress needs no migration.
