# Proposal

## Why

The first three jobs with the review loop before the push sent 15 rounds back to the builder. In 8 of them every blocking comment sat on a text, such as the architecture documentation, an architecture decision record, a guide or an artifact of the OpenSpec change. No check had failed and `reviewer-openspec` had not objected. The code had passed the review in those rounds.

Such a round still costs a full turn of the loop. The builder fixes the text and also works on comments that do not block. That touches code again, so the code review runs again, for 0.42 to 2.05 USD and finds new points. In job 057 the rounds 1 to 6 each ended that way. None of the 15 fix rounds of the three jobs changed text files only.

The fixes also left the texts out of step with one another. In job 057 one round corrected the architecture documentation. The next review then asked for the same correction in `design.md` and `tasks.md`. The skill `openspec-update-change` revises the artifacts of a change together. No role of the factory uses it.

After the first push the review workflow blocked each of the three jobs with one `todo` about a text. Each time the builder also changed code, so the whole local review ran once more. In job 056 that run ended in a dispute.

## What Changes

- A round whose blocking comments all concern text files ends the review of the code. The job gets one text round. Its builder fixes those comments and changes text files only.
- The builder of a text round also fixes the comments about texts that do not block. It answers each comment about code that does not block with a reply or an issue and changes no code for it.
- The code review does not call Claude in a text round, as long as the builder changed text files only. The gate runs. `reviewer-openspec` runs under its present rule, so it does not run after a remote review.
- The same holds after a remote review. When every check passed and every blocking thread concerns a text file, the job gets a text round and is pushed again without a new code review.
- In a text round the builder revises the artifacts of the OpenSpec change as the skill `openspec-update-change` describes, so that they stay in step with one another.
- A text round that changes another file is a normal round. Every reviewer of the round then runs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: the state of a job, the step from `review` and from `remote` to `build` and the command `job review`.
- `.agents/skills/factory/SKILL.md`: the prompt of the builder in a text round.
- `.claude/agents/builder.md`: what a text round is and how to revise the artifacts of the change.
- `factory/NOTICE.md` and `factory/dashboard.html`, where they describe or show a round.
- A job in progress needs no migration. A `job.json` without the new field is in a normal round.
