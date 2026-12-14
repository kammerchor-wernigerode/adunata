# Design

## Context

`advance` sends a job from `review` to `build` when a review says CHANGES. It does the same from `remote` after a remote review that says CHANGES, whether `await_remote` or a person calls it. `job publish` resolves every thread of the newest remote review, with or without a reply. The orchestrator then starts a builder with the prompt of the skill `factory`, which tells it to fix every blocking comment and to decide about the others. After the gate `reviewers(job)` names the reviewers of the round. `code` always runs. `job review` skips the call of Claude only for an empty range without an earlier blocking comment.

`holds_up(c, earlier)` says whether a comment blocks. `earlier_comments(job)` lists the comments of the newest review and the threads and remarks of the newest remote review, each with its path and whether it blocks. `review-openspec.md` holds only a verdict and prose, so a script cannot tell what a finding of `reviewer-openspec` concerns.

Job folders 056 to 058 in `factory/jobs/` show the rounds this change is about. Round 1 of job 057 had two blocking comments, both on files under `docs/arc42/`. Round 4 of job 056 and round 3 of job 058 ended with a remote review whose only blocking thread sat on `tasks.md` and on `CONTRIBUTING.md`.

## Goals / Non-Goals

Goals:

- A blocking comment about a text costs one cheap round, without a new review of the code.
- The texts of a job are corrected together, so that one correction does not draw the next comment.

Non-Goals:

- No change to which comments block. A `todo` about a text still blocks.
- No new role and no new stage.
- No change to the artifacts or the rules of OpenSpec.
- No change to the review workflow or to CodeRabbit.

## Decisions

### A text file

A text file is a file under `openspec/` or a Markdown file outside `.claude/` and `.agents/`. The files in those two folders instruct agents, so a change to them changes behaviour and gets a review of the code.

A function without I/O takes a path and says whether it is a text file. A comment, a thread or a remark without a path concerns no text file.

### When a round is a text round

The step to `build` decides it, in `advance` from `review` and from `remote`, before `next_round` resets the state of the round. It reads the files of the round only. The next round is a text round when all of these hold:

- At least one comment or thread blocks. Each one that blocks has the path of a text file. From `review` these are the comments of the round for which `holds_up` is true. From `remote` these are the threads and remarks of `review-remote.md` that block.
- No `review-openspec.md` of the round says CHANGES.
- From `remote`: no counted check failed. The summary of `review-remote.md` counts them. A file without that count gives a normal round.
- No feedback of the user waits for the round.

`next_round` stores the result in `job.json` as `"text_round": true` or `false`. A `job.json` without the field is in a normal round. The line that `job advance` and `job publish` print for the orchestrator names a text round, as `round <N>, text only`.

Alternative considered: let the builder fix a text comment in the round that raised it, without a new round. The fix is a commit and needs the gate, so it is a round in any case.

Alternative considered: skip the code review whenever a fix round changed text files only. None of the 14 fix rounds of jobs 056 to 058 did, because the builder also works on comments that do not block. The rule would never have applied.

### What the builder does in a text round

The orchestrator starts the builder with this prompt in a text round.

`Read round-<N-1>/. This is a text round. Fix every blocking comment of its review-*.md files and every blocking thread of its review-remote.md, fix every other comment about a text that you agree with, change text files only, answer every comment about code with a reply in replies.json or with an issue, commit, and update build.md for round <N>.`

`builder.md` says what a text file is. It also says that the builder revises the artifacts of the OpenSpec change as the skill `openspec-update-change` in `.agents/skills/` describes and that it corrects the same fact in every text that states it. A step of the skill that asks a person does not apply.

Every comment about a text is fixed in the text round, whether it blocks or not, unless the builder declines it with a reason. The texts are corrected while the job still knows why.

The comments about code that do not block stay the builder's decision. In a text round the builder has two of its three answers left for them. It declines a comment with a reason in `replies.json` or files an issue without the label `factory`. A fix in the code would start the review of the code again. After a remote review this matters most, because `job publish` resolves each thread, so a thread without a reply would close unread.

### The reviewers of a text round

`reviewers(job)` stays as it is. `code` remains a reviewer of every round, so `check_reviews_done` and the step to `publish` need no change. `ui` already runs only when the range touches `client/`, which a range of text files never does.

`job review` reads the range of the round. When `text_round` is true, the range is not empty and every changed path is a text file, it writes `comments-code.json` with an empty list and a cost of 0, as it does for an empty range. It calls Claude for no earlier comment, blocking or not. It prints why.

`reviewer-openspec` runs under its present rule. It runs in a text round after a local review. It does not run in a round after a remote review without feedback, so an edit of an artifact in that round gets no check.

When the builder changed another file, the round is a normal round. `job review` calls Claude. No error is raised, because a wider review is the safe result.

An empty range in a text round keeps the present rule of `job review`. The builder then declined the blocking comment, so the review judges its reply.

Alternative considered: no reviewer at all in a text round. `reviewer-openspec` costs about 0.13 USD and is the one check that the artifacts of the change still fit the code.

### After a text round

A text round with a passing `reviewer-openspec` goes to `publish`. After a remote review `job publish` posts the replies and resolves the threads as today. The review workflow reviews a pull request of the factory once, so the push of a text round draws no new review of Claude.

A text round whose `reviewer-openspec` says CHANGES goes to `build` as a normal round.

A text round counts against `round_limit` as every round does.

### Dashboard and documentation

`factory/dashboard.html` marks a text round where it shows the round of a job. `factory/NOTICE.md` and the skill `factory` describe the rule where they describe the review loop.

### Significance

The change touches tooling for development only. It needs no architecture decision record and no change to `docs/arc42/`.

## Risks / Trade-offs

- Nobody checks the corrected text against the comment. A wrong correction reaches the pull request. A person who reads it or a later job finds it.
- The comments of the last code review that do not block get no answer from the builder. That is the state of every job whose last review passes.
- A blocking comment about a text can hide a fault in the code, for example when the text is right and the code is wrong. The builder of a text round may then change the code. The round is then a normal round and the code review runs.
- A builder can decline a blocking comment about a text with a reply and change another text file. No review then judges the reply.
- The root `AGENTS.md` is a text file by this rule, although it instructs agents. A job of the factory rarely changes it.
- 8 of the 15 round ends of jobs 056 to 058 meet the conditions: round 4 of job 056, rounds 1 to 6 of job 057 and round 3 of job 058. How many rounds a job saves cannot be read from that, because a job takes another course once its first round ends differently. The next jobs show it.

## Migration Plan

None. The rule applies with the next step of a job to `build`.
