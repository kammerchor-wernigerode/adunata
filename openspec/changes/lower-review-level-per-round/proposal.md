# Proposal

## Why

Every code review runs the skill `code-review` at the level `xhigh`, in the factory and in the workflow `review`. That level reports many findings, some of them uncertain. A later review reads only the changes since the review before, which are mostly small fixes. It still reports four to five comments each time. The answer to them causes the next review.

The two runs of the factory that merged #360 to #432 show it for 19 jobs.

|Code review of a job|Reviews|Cost in USD|Comments|Blocking|
|-|-|-|-|-|
|First|19|27.05|110|14|
|Second|11|10.51|50|12|
|Third|5|6.51|24|8|
|Fourth and later|6|5.72|32|5|

The later reviews cost 22.74 USD of 187.69 USD and left 106 comments, of which 81 did not block. Each of them needs a decision and a reply of a builder.

#437 shows it for work done by hand. It changed texts, two docstrings and one tooltip only. Its four reviews left 4, 4, 4 and 1 comments. Three of the four rounds answered comments on the fix of the round before.

## What Changes

- The first code review of a job runs at `xhigh`, the second at `high` and every later one at `medium`.
- A review of the whole branch and the review of a round that follows the feedback of a person run at `xhigh`, whatever their number.
- The workflow `review` does the same for the reviews of one pull request. A review of the whole pull request runs at `xhigh`. Each run names its level in a notice.
- `factory/config.json` holds the levels of the factory as a list in place of the one level.
- A code review of the factory records its level, so a later run can be measured.
- The check `Review` passes only when Claude reviewed the changes and fails only when a review started and did not finish. In every other case it is skipped.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The software factory and the workflows are tooling for development and have no capability in `openspec/specs/`.

## Impact

- `factory/bin/job`: `job review` and its self-check.
- `factory/config.json`: `review.levels` replaces `review.level`.
- `.github/workflows/review.yaml`: a job `Review scope` that decides whether and at which level the review runs, and the job `Review` that runs it.
- `docs/maintenance/ci.md`, `factory/NOTICE.md` and `.agents/skills/factory/SKILL.md`: the texts about the level.
- The change touches paths of `human_paths` and paths the gate protects, so a person or an agent in a session builds it by hand and its pull request waits for a person.
- The action refuses to review a pull request whose `review.yaml` differs from `main`, so the check `Review` fails on the pull request of this change until its last push and is skipped from then on. `Verdict` is the required check.
- A job in progress needs no migration. Its next review counts the reviews that its rounds already hold.
