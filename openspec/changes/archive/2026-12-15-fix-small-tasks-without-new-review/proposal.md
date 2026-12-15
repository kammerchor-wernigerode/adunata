# Proposal

## Why

One run of the factory merged the ten pull requests #300 to #343 in 42 rounds. After the first build came 32 more rounds. In 19 of them the local review blocked only with comments that carry the label `todo`. None of these 19 reviews found a fault in the behaviour. Of the 44 blocking comments of all local reviews, 34 were such a `todo` about the wording of a spec, a document or a doc comment.

The text round handles 11 of these 19 cases well. Every blocking comment concerned a text file, so the next round fixed the texts and the code review did not run again.

It does not handle the other cases. In 6 rounds a `todo` concerned a doc comment or a comment in a code file, for example in `members.rs` or `project.e2e.ts`. A code file is no text file, so the next round was a normal round. The code review ran again on a change of a few lines and found the next `todo` in the new sentence. The job of #317 needed the rounds 1 to 3 for one doc comment. The job of #300 spent the rounds 4 and 5 that way and then stopped for a person, because the review raised its own wording again.

Each text round also uses up one of the five rounds of a job, although it runs no code review and costs about 0.50 to 1.00 USD. The job of #329 had two text rounds among its five rounds. It reached the limit with one open thread of CodeRabbit and stopped for a person.

## What Changes

- A text round also follows when a blocking comment or thread carries a label that blocks by itself, which is `todo`, `chore` or `typo`, whatever file it concerns. Such a comment asks for a small change that is necessary and needs no thought.
- The builder of a text round may change a code file for such a comment. It changes only what the comment asks for.
- The code review does not call Claude in a text round, as long as the changes outside text files add and remove at most 20 lines in total. That is the limit below which the review workflow skips a push too. The count adds up over text rounds in a row that skipped the call. A larger change gets the code review.
- A text round after a normal round does not count against the round limit of a job.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory is tooling for development and has no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: when a text round follows, when `job review` skips the call and how the round limit counts.
- `.claude/agents/builder.md`: what a text round is and what its builder may change.
- `.agents/skills/factory/SKILL.md`, `factory/NOTICE.md` and `factory/dashboard.html`, where they describe or show a text round or the round limit. `AGENTS.md` does not describe the text round.
- A job in progress needs no migration.
