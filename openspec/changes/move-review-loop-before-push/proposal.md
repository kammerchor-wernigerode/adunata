# Proposal

## Why

A job of the software factory takes up to 16 rounds. Three jobs in parallel used 18 percentage points of a weekly usage limit in one day. The state of the 55 jobs in `factory/jobs/` and the transcripts of jobs 052 to 055 show two causes.

The first cause is where findings come from. Of 214 rounds, 86 ended because a review bot objected after the push. In 81 of them CI was green. The local reviewers rarely object. `reviewer-code` asked for changes in 2 of 206 reviews, `reviewer-security` in 0 of 91 and `reviewer-ux` in 3 of 125. The review workflow runs the skill `code-review` on the diff with no knowledge of the builder's account of its work. `reviewer-code` reads `build.md` first and then confirms it. Both use Sonnet. A finding of the review workflow therefore costs a whole round with a push, a run of CI and a wait. Each fix draws new findings. The review bots raised 2.5 threads per first push and 2.2 per later push.

The second cause is the builder. It is one conversation that lives through every round. In job 054 its context grew from 20,000 to 860,000 tokens over 466 turns. Writing cost 7.50 USD of API usage. Carrying the context cost 97 USD. The builder accounts for 82 percent of the cost of jobs 052 to 055. All local reviewers together account for 10 percent.

A trial on the first pushed commit of job 055 ran the same `code-review` call locally. It cost 2.49 USD, took 10 minutes and returned 7 findings. The review workflow had returned 7 findings on the same commit. Only 3 were the same. One local finding reached the job four rounds later through CodeRabbit. One pass finds about half of what there is to find, so "no findings left" is no usable end of a review loop.

`reviewer-ui` is the only local reviewer with an effect, with changes requested in 35 of 125 reviews. Its measure is the capability `user-interface`, which no file but its own names. The builder opened that spec in 8 of 96 sessions.

## What Changes

- A new command `factory/bin/job review` runs the skill `code-review` at the level `xhigh` on the job branch before the push, as the review workflow does after it. The first review of a job covers the whole branch. Each later review covers only what the builder changed since the last reviewed commit.
- Review comments follow [Conventional Comments](https://conventionalcomments.org/). Each comment has a label, optional decorations, a subject and an optional discussion. A comment blocks the job when it carries the decoration `blocking` or has the label `todo`, `chore` or `typo`. Every other comment leaves the decision to the builder as the author. A comment with the decoration `blocking` names the promise that the change breaks: a scenario of the OpenSpec change, behaviour that worked before or a rule of the repository.
- A review round ends the loop when it holds no blocking comment. It no longer has to hold no comment at all.
- The builder starts fresh in every round. It reads the comments of the last round and the change. It no longer carries the conversation of earlier rounds.
- `reviewer-code`, `reviewer-security` and `reviewer-ux` go away. `reviewer-ui` stays and writes its comments in the same form, with the decoration `ui`.
- The builder answers a comment that it does not fix in `replies.json`. A blocking comment that a reviewer raises again after the builder answered it sends the job to `needs-human`, so that two agents never argue over several rounds.
- The judgments `FIXED`, `HOLDS` and `OPEN` and the file `remote-replies.md` go away. After a remote review the local review reads the threads as earlier comments and raises again what the fix leaves open. `job publish` posts the replies and resolves every thread of that remote review.
- After the push a job goes back to the builder for a failed check, for a blocking comment of Claude or for a comment without a label, as CodeRabbit writes them. A comment of Claude that does not block stays open on the pull request and holds up nothing.
- The review workflow reviews a pull request of the factory once. A later push to a branch `factory/*` gets no second review of Claude. Its comments follow Conventional Comments on every pull request.
- `AGENTS.md` names the capability `user-interface` next to the rules for TypeScript and React.

## Capabilities

### New Capabilities

None. The change concerns tooling for development and changes no behaviour of Adunata, so `.openspec.yaml` sets `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `factory/bin/job`: the command `review`, the form of comments, the choice of reviewers per round, the end of the review loop, the handling of threads at publish and the self-check.
- `factory/config.json`: the level of the review, the reviewers per surface and the model of the code review.
- `.claude/agents/`: `reviewer-code.md`, `reviewer-security.md` and `reviewer-ux.md` are deleted. `reviewer-ui.md`, `builder.md` and `approver.md` change.
- `.agents/skills/factory/SKILL.md`: the steps build and review.
- `factory/dashboard.html`: the reviewers of a round.
- `.github/workflows/review.yaml`: one review per pull request of the factory and the form of the comments. The action refuses to run when `review.yaml` on a branch differs from `main`, so the check `Review` fails on the pull request of this change.
- `AGENTS.md`, `docs/maintenance/ci.md`, `docs/maintenance/software-factory.md` and `factory/NOTICE.md`.
- The review step needs the command line tool `claude` of Claude Code. The orchestrator still runs in other coding agents.
- Four later changes build on this one and stay out of its scope: questions about behaviour in the spec step, one pass over the artifacts with `openspec-update-change` after the review loop, fixup commits that a script folds before the first push and a list of paths that replaces the approver.
