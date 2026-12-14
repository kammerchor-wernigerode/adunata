# Proposal

## Why

A comment of a local review that does not block has an owner only when the same review also blocks. The job then goes back to the builder, who fixes the comment, declines it with a reason or files an issue. When no comment of the round blocks, the job goes to the push and no builder reads the review of that round again.

Two cases follow from that. Jobs 056 to 059 show both.

- A round follows anyway, because CI or a review bot objected after the push. The builder of that round reads `review-remote.md` and leaves the local reviews of the round before unread. That happened in five rounds with 24 comments. They are round 4 of job 056, rounds 4 and 8 of job 057, round 3 of job 058 and round 1 of job 059. In job 059 the review bot then raised one of those comments again on the same line, a wrong end date in a project mail.
- No round follows, because CI and the review bots raised nothing that blocks. The job merges with the comments of its last review unread. Job 058 merged that way with six comments.

A comment that nobody reads is lost. No fix follows and no issue records the debt.

## What Changes

- The builder of every round decides about each comment of the reviews in the round before, also when those reviews passed. That includes the round after a remote review that objected.
- A job never merges while a comment of its last local review has no reply. `factory/bin/job merge` refuses and names the comments.
- The orchestrator then starts the builder once more to settle them. The builder declines each comment with a reason or files an issue for it. It changes no file of the branch, so no gate, review or push follows.
- That holds for a comment about a text too. A text comment that shows up earlier in a job is still fixed at once, by the text round.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: the command `job merge` and the check of `replies.json`.
- `.claude/agents/builder.md`: the rule for comments of a review that passed and the settle run.
- `.agents/skills/factory/SKILL.md`: the prompts of the builder after a remote review and the step **merge**.
- `AGENTS.md` and `factory/NOTICE.md`, where they describe what happens to a comment that does not block.
- A job in progress needs no migration. A job that waits in `approve` with open comments is refused by the next `job merge` and settles then.
