# Notice

The software factory in this repository is a modified copy of the "Software Factory for Claude Code (v2)" by ZazenCodes, taken from <https://github.com/zazencodes/zazencodes-season-3/tree/main/src/software-factory-claude-code-v2> on 2026-11-21. It is licensed under the GNU General Public License version 3, whose text is in [LICENSE](LICENSE).

These files come from it, and each one was changed for Adunata from 2026-11-21 on:

- `factory/config.json`, `factory/checks.sh`, `factory/dashboard.html`
- `factory/bin/job`, `factory/bin/gate`, `factory/bin/route`
- `.agents/skills/factory/SKILL.md`
- `.claude/agents/intake.md`, `spec-writer.md`, `builder.md`, `reviewer-ui.md`

The main changes:

- The checks are Adunata's checks up to integration, with and without Nix.
- A feature becomes an OpenSpec change on the job branch, which replaces the spec of the original. The reviewers check the code against it.
- The role `approver` of the original is removed. No agent decides about a merge. After CI and the review bots pass, `factory/bin/job merge` sends a branch that changes a path of `human_paths` in `config.json` to a person and merges every other one once each comment of the last local review has a reply. A failing check or an open remark sends the job back to the builder.
- The factory runs in coding agents other than Claude Code too.
- `factory/bin/job` keeps the job state out of Git through `info/exclude`, holds no lock while it waits for CI and prices long prompts of Haiku 5.5 at their own rate.
- `factory/bin/job` opens a new pull request ready, so no draft run exists. It marks an existing draft ready only after CI has started a run for the pushed commit. It also starts a missing ready run of CI, so the wait does not hang on a check that never comes.
- A pull request stays ready once it is open.
- `factory/bin/job review` reviews the branch before the push with the skill `code-review` of Claude Code. A later round reviews only what changed since the last reviewed commit. The level of the skill falls with each review of the job that made a call, along the list `review.levels` in `factory/config.json`. A review of the whole branch and the review of a round after feedback of a person use the first level of the list. `reviewer-ui` runs while a round changes the client, and `reviewer-openspec` runs unless the round follows a remote CHANGES without feedback.
- Reviewers write Conventional Comments as JSON, and `factory/bin/job` renders each review from them. A comment with the decoration `blocking`, or with the label `todo`, `chore` or `typo`, sends the job back to the builder, unless it raises again an earlier comment that did not block and has a reply. The builder decides about every other comment, also when the review passed. Before a merge every comment of the last local review and every thread of the last remote review but a praise needs a reply, which may name an issue. After a code review without a call, that holds also for each comment that does not block of the last review that made one. So `factory/bin/job merge` refuses until a builder has settled them. That holds also for a job that a person approves in the chat. The settle run files at most one issue. It holds only the comments and threads that show a fault of Adunata and the comments that block and hold. The script then posts the replies on the threads and resolves them.
- When every blocking comment or thread of a round concerns a text file or is a small task and nothing else objects, the next round is a text round. Its builder fixes the texts and changes in code files only what a small task or a fault of the change asks for. `factory/bin/job review` then writes no comments without calling Claude while the changes stay within a limit. `builder.md` says what a text file and a small task are and names the limit.
- `factory/bin/job feedback` also sends a job in approve or merging back to the builder, with the person's feedback as the decision. A job in remote stays there until `job publish` has written `review-remote.md`, then goes to the builder.
- The dashboard is fixed for keyboard use and for answers that arrive out of order.
- The dashboard has a new layout. Jobs that wait for a person come first with the reason and the next step, then the running jobs with a map of their rounds, then the last five finished jobs. It polls the one file `jobs/overview.json`, which `factory/bin/job` writes on every change of a job, so finished jobs add no requests. It fetches the files of a job only while a person has it open. It shows no costs, which `factory/bin/job summary` prints.
- `factory/bin/job queue` lists the jobs that can go on by the time they started, the oldest first. A job that waits for CI and the review bots holds no place, and a younger job pauses between two steps while older ones can go on. `stash` in `factory/config.json` limits how many jobs are open beyond `concurrency`. While more jobs than that wait for GitHub, a place for work stays empty.
- A job has up to five rounds instead of three. A text round after a normal round does not count.
- The builder has no Stop hook. It runs single checks while it works and `factory/checks.sh` as its last step. The gate confirms that run.
- Two steps follow the reviews. `factory/bin/job publish` waits for pending checks, syncs the base branch, pushes once per round and opens the pull request ready. A second run waits for CI and the review bots and writes `round-N/review-remote.md`, so the orchestrator learns of the free place as soon as the push is done. `factory/bin/job merge` then decides by the changed paths and merges the verified head.
- The builder commits and never pushes. Only the scripts push.
- The builder starts fresh in every round. It writes its replies to comments and threads into replies.json. The next review reads them with the threads of the last remote review and raises again what stays open. A blocking comment that raises an answered blocking comment again sends the job to a human. After the push the script posts the replies on the threads and resolves every thread of the last remote review.
- `.claude/agents/reviewer-openspec.md` is written for Adunata on the pattern of the other review lenses. This reviewer verifies the OpenSpec change with the workflow `verify`, and it replaces the check of the code reviewer in the original. Routing therefore runs a second time after the spec step, because `spec.md` names the change.
