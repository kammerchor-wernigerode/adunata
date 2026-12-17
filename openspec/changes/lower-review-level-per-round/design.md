# Design

## Context

`cmd_review` in `factory/bin/job` fills `REVIEW_PROMPT` with `CONFIG["review"]["level"]`, which is `xhigh`. The prompt tells Claude to run the skill `code-review` with that level and the range `{since}..HEAD`. The first review of a job covers the whole branch. A later one covers the changes since the last reviewed commit. A review writes `round-<N>/comments-code.json`. A review without a call writes the key `unreviewed_lines` there. `code_review_skipped` reads it.

The workflow `review` names `xhigh` in its prompt. Its step `Pull request context` lists the earlier successful runs of the workflow for the branch, newest first. It takes the first run whose step `Claude` succeeded as the last reviewed commit and stops there. A run that skipped the review has no successful step `Claude`. A pull request of the factory gets only its first review.

The action refuses to run when `review.yaml` on the branch differs from `main`. So a pull request cannot change the review that runs on it.

`review_since` returns the merge base when the reviewed commit is no longer part of the branch. `cmd_review` then holds `whole` as true. The workflow reviews the whole pull request again in that case, as after a force push. It then sets no output `reviewed`.

`next_round` sets `job["feedback"]` for the round that follows the feedback of a person and clears it for every other round. Such feedback gives the job a new budget of rounds.

Every measured review ran at `xhigh`. Of the 25 later comments that held up a job, 5 carry the decoration `blocking` and 20 block through the label `todo`, `chore` or `typo`.

The skill `code-review` describes its levels as a range from few findings with high confidence to many findings of which some are uncertain.

No arc42 section changes. No decision below is architecturally significant, because each changes only tooling for development and CI, which neither an operator nor a running instance notices.

## Goals / Non-Goals

**Goals:**

- A later review reports fewer uncertain findings, so fewer rounds answer comments on a fix.
- Every round still gets a review under the rules of today.
- A later run shows what the lower levels found and cost.

**Non-Goals:**

- The model of a review, its limits of turns and time and the rules for when a review is skipped.
- The reviewers `reviewer-openspec` and `reviewer-ui` and CodeRabbit.
- A level that depends on the size of the changes.

## Decisions

### The level follows the number of earlier reviews with a call

`factory/config.json` holds `"levels": ["xhigh", "high", "medium"]` under `review` in place of `"level"`. A pure function `review_level(levels, earlier_calls)` returns `levels[min(earlier_calls, len(levels) - 1)]`. So the last entry holds for every later review.

`cmd_review` counts the earlier rounds of the job that hold a `comments-code.json` for which `code_review_skipped` is false. A review without a call does not count, because nothing ran. The count reads the round folders, so a job in progress needs no new field.

Two cases get the first level whatever the count. The first is a review of the whole branch, for which `cmd_review` holds `whole` as true. Count and scope come apart there, as after a rebase. The second is the review of a round whose `job["feedback"]` is set. A person can ask for new behaviour. A pull request of the factory gets no second review of the workflow. So that code would otherwise merge after one review at the lowest level.

The first alternative counts rounds. A job whose second round was a text round without a call would then get its second real review at `medium`. The second alternative chooses the level by the size of the changes. That is a second rule to tune. The data above does not ask for it.

### A review records its level

A `comments-code.json` of a review with a call gets the key `level`. A review without a call writes none. Nothing in the script reads the key. It serves the evaluation of a run, which so far cannot tell the level of a review.

### The workflow counts its earlier reviews

The step that lists the earlier runs keeps the first run whose step `Claude` succeeded as the last reviewed commit. It goes on through the list until it has found a second such run and then stops. With no such run the level is `xhigh`, with one it is `high` and with two it is `medium`. A review of the whole pull request gets `xhigh` whatever the count, so the count applies only when the step sets `reviewed`. The step writes the level as an output and names it in a notice, as it does for its other decisions. The prompt uses the output and falls back to `xhigh` when it is empty. A pull request of the factory still gets only its first review, at `xhigh`.

The loop asks GitHub for the jobs of one run at a time, as today. It stops at the second hit, so a long pull request costs few more requests than today.

The alternative lets the workflow read the levels from `factory/config.json`. A pull request could then lower the level of its own review, which the action prevents for `review.yaml`. So the workflow names its three levels itself and the ladder has two homes.

### The texts follow

`docs/maintenance/ci.md` says that Claude runs the skill "at the level `xhigh`" and describes that level. It then names the three levels of the workflow and says which review gets which. Its sentences about what `xhigh` checks and about the cost of one review stay as statements about a first review. About `high` and `medium` it says only that they report fewer findings with higher confidence. For the factory it points to `review.levels` in `factory/config.json`. `.agents/skills/factory/SKILL.md` describes the step `code` and `factory/NOTICE.md` describes `factory/bin/job review`. Each gets one sentence that the level falls with each review of a job and that `review.levels` holds the levels. Neither names a level.

### The check `Review` says whether a review ran

Today the job `Review` passes when it decides against a review inside its steps, as for small changes, a later push of the factory or an author who is no public member. It fails when the action refuses a pull request that changes `review.yaml`. So a green check does not say that anybody reviewed the changes.

GitHub reports a job as skipped only when its `if` is false. So a job `Review scope` makes every decision first. It holds the steps `Authors` and `Scope` and gives the outputs `review`, `reviewed` and `level`. The job `Review` needs it and runs only when `review` is true. It builds the commits for the range again from `reviewed` and runs Claude. The job `Review scope` also decides against a review when the pull request changes `review.yaml`, because the action would refuse. The job `Review` has the fixed name `Review`, because GitHub does not evaluate the name of a skipped job. It also runs and fails when the job `Review scope` failed, so a failed decision never reads as a skipped review. The steps `Comments` and `Completed review` stay and fail the check when Claude ran no review.

`factory/bin/job` counts a skipped check of `ci.wait_for` as passed and leaves out the finished checks of a draft run, so the factory needs no change.

The alternative keeps one job and ends it with a neutral conclusion. A job of a workflow cannot do that.

## Risks / Trade-offs

- A lower level misses a fault that a fix adds. In the data above the later reviews raised 25 blocking comments. Nobody knows how many of them `high` or `medium` would have found. The key `level` and the count of blocking comments per review show it after the next run. The list is one line to change back. Change it back when a review bot or CI raises a blocking comment on code that a review at `high` or `medium` passed, in more than one job of a run.
- The share of comments that hold up a job rises in later reviews, from 14 of 110 to 25 of 106. Most of them block through a label and not through the decoration `blocking`. Whether a lower level drops them or the uncertain suggestions is open.
- A round after a remote review can change much code and still gets the lower level. Those rounds mostly fix remarks of CI and of the review bots.
- The direct saving is small, because the later reviews are 12 % of the cost of a run. The gain lies in comments that no builder has to answer.
- The workflow reports a second check, `Review scope`, which passes whenever the decision itself worked.
- The ladder has two homes, `factory/config.json` and `review.yaml`. `docs/maintenance/ci.md` names both.
- No real review runs at `high` or `medium` before the merge, because the check `Review` cannot run on the pull request of this change. Only the word of the level in the prompt changes and the self-check covers that.

## Migration Plan

None. `review.level` goes in the same commit that adds `review.levels`.

## Open Questions

None.
