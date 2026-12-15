# Design

## Context

`factory/bin/job` decides in `text_round_follows` whether the next round is a text round. After a local review it collects the paths of the blocking comments. After a remote review it collects the paths of the blocking threads and of the remarks. It passes them to `is_text_round`. That function is true when something blocks, every path is a text file, `reviewer-openspec` raised nothing, no counted check failed and no feedback waits.

`job review` skips the call of Claude in a text round when every file that changed since `review_since` is a text file. It then writes an empty list of comments at cost 0.

`blocks` says that a comment blocks with the decoration `blocking` or with a label of `BLOCKING_LABELS`, which holds `todo`, `chore` and `typo`, unless it carries `non-blocking`. The prompt of the code review defines `todo` as a small change that is necessary and needs no thought, such as a comment or a document that the changes leave out of date.

A job has `round_limit` rounds. `advance` and `await_remote` send it to `needs-human` when a round at the limit ends with an objection. `next_round` starts every round, also a text round.

The review workflow in `.github/workflows/review.yaml` reviews a later push only when its changes add and remove more than 20 lines.

Evidence from the run of the factory that merged the pull requests #300 to #343, counted from `factory/jobs/` of the run:

|Reviews that blocked only with `todo`|Rounds|
|-|-|
|Followed by a text round without a code review|11|
|Followed by a normal round, because a `todo` concerned a code file|6|
|Followed by a normal round for another reason|2|

The six rounds of the second row are round 2 of #313, rounds 4 and 5 of #300, rounds 1 and 2 of #317 and round 3 of #329. In round 2 of #317 and round 5 of #300 the review found a fault in the sentence that the round before had written.

## Goals / Non-Goals

**Goals:**

- A `todo`, `chore` or `typo` on a code file is fixed in a text round, so that its fix starts no new code review.
- A code change of a text round that is larger than a small task still gets a code review.
- A text round after a normal round uses up none of the rounds of a job.

**Non-Goals:**

- The first `todo` of a job. Six of the 19 reviews were the review of the first build. One text round fixes them, which this change keeps.
- A rule that keeps the builder from leaving a text out of date. The builder already revises the artifacts in a text round and still misses single spots.
- The labels of Conventional Comments and what blocks. A `todo` blocks as before.
- A merge that a person approves in the chat. It bypasses `job merge` today and with it the check for comments without a reply. That needs a change of its own.
- The number of issues that the builder files.
- Conflicts with the base branch, which stopped three jobs of the run.

## Decisions

### A small task

A small task is a blocking comment or thread whose label is in `BLOCKING_LABELS`. The decorations do not matter, so `todo (blocking, documentation)` is one too. The label alone decides, because it is the reviewer's statement that the change needs no thought.

A thread of a remote review counts by the label of its first comment. A thread without a valid label, as CodeRabbit writes it, is no small task.

Alternative: count only a `todo` with the decoration `documentation`. Rejected, because the reviewers set that decoration on some comments about texts and not on others.

### When a round is a text round

`is_text_round` is true when something blocks and every blocking comment, thread and remark either concerns a text file or is a small task. The other conditions stay: `reviewer-openspec` raised nothing, no counted check failed and no feedback waits.

`text_round_follows` therefore passes the label with each path. A remark of a review bot outside a thread has no label and counts by its path as before.

### What the builder may change

In a text round the builder changes text files, as before. It may also change a code file to fix a small task that concerns it. It then changes only what the comment asks for, such as the doc comment or the name. Every other comment about code still gets a reply or an issue and no change.

When a small task shows a fault in the behaviour, the builder fixes the code, as it does today for a comment about a text. The size of that fix then decides whether the review runs.

### When `job review` skips the call

`job review` skips the call of Claude in a text round when three things hold. The round changed the file of every earlier blocking comment about code and no other code file. The changes to code since `review_since` add and remove at most 20 lines in total. Something changed at all. A file left unchanged brings the call back, so that the review judges the reply of the builder or the missing fix. The files of the round are those changed since the commit that the gate of the round before checked, so that a file of an earlier skipped round does not count as fixed. Generated files count neither as code nor as lines, with the same paths that the review workflow leaves out. It counts with `git diff --numstat --no-renames`, so a moved file counts with all its lines. An empty range still reaches the call when an earlier comment blocks, as today. A binary file outside the text files counts as more than 20 lines. A text round that changed text files only has 0 such lines and behaves as today.

A skipped review keeps its count as `unreviewed_lines` in `comments-code.json`. When that count is above 0, `advance` leaves `reviewed_head` at the commit that the last call saw. The next `review_since` then covers the skipped lines too, so a chain of rounds cannot pass more than 20 lines without a code review and a later call reviews every skipped line.

The limit is a constant in `factory/bin/job` next to `BLOCKING_LABELS`. It is no setting, because nothing needs another value yet.

The gate runs in every round, so a change of up to 20 lines still compiles and passes the linters and tests up to integration. The other reviewers run under their present rules.

Alternative: skip the call only when the changed lines of code files are comments. Rejected, because it needs a parser per language and a renamed identifier or a moved catalog entry is a small task too.

Alternative: run the code review with a prompt that only checks the fixes. Rejected, because the call still costs about 1 USD per round and a prompt cannot reliably keep the reviewer from raising new comments.

### The round limit

`next_round` raises `round_limit` by one when it starts a text round and the round that just ended was no text round. The round numbers and the folders stay as they are, so a job may show `round 6 of 6`.

`advance` checks the limit before it calls `next_round`. A normal round at the limit that ends with small tasks only therefore still sends the job to `needs-human`.

A second text round in a row counts against the limit. A reviewer that still runs in a text round, such as `reviewer-ui`, may raise a small task again and again. Such a chain then ends at the limit like any other. A job therefore runs at most twice as many rounds as its limit allowed at the start.

Alternative: count rounds in a second field. Rejected, because every check of the limit would need both fields.

### Dashboard and documentation

- `factory/dashboard.html` shows the chip `text` as today. Its title names small tasks too.
- `.claude/agents/builder.md`, section "Text round": the definition of a text round, what the builder may change and that a change of more than 20 lines outside text files brings the code review back.
- `.agents/skills/factory/SKILL.md`: the places that describe a text round or the round limit.
- `factory/NOTICE.md`: the sentence on the text round and the one on the round limit. `AGENTS.md` has no sentence on the text round and stays as it is.
- No section of arc42 changes, because the factory is tooling for development.

### Significance

No decision of this change is architecturally significant. No operator and no running instance of Adunata notices how the factory counts or reviews its rounds. The change drafts no decision record.

## Risks / Trade-offs

- A code change of up to 20 lines merges without a code review. → The gate checks it, the builder may only fix what a small task names and the review workflow accepts the same limit for a push.
- A reviewer labels a real fault as `todo`. → The fix is then code of more than a few lines in most cases and the review runs. A smaller fix passes the gate only.
- The builder widens a text round with other fixes of code. → The line count then exceeds the limit and the review runs, as a change to another file brings it back today. The round keeps its raised limit and its chip `text`, because `next_round` sets both before the build. The doubled limit bounds this.
- A job runs more rounds than `max_rounds`. → Only a text round after a normal round adds to the limit, so the number of rounds at most doubles.

## Migration Plan

None. A job in progress keeps its `round_limit`. Its next text round raises it.
