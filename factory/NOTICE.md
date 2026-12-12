# Notice

The software factory in this repository is a modified copy of the "Software Factory for Claude Code (v2)" by ZazenCodes, taken from <https://github.com/zazencodes/zazencodes-season-3/tree/main/src/software-factory-claude-code-v2> on 2026-11-21. It is licensed under the GNU General Public License version 3, whose text is in [LICENSE](LICENSE).

These files come from it, and each one was changed for Adunata from 2026-11-21 on:

- `factory/config.json`, `factory/checks.sh`, `factory/dashboard.html`
- `factory/bin/job`, `factory/bin/gate`, `factory/bin/route`
- `.agents/skills/factory/SKILL.md`
- `.claude/agents/intake.md`, `spec-writer.md`, `builder.md`, `reviewer-code.md`, `reviewer-security.md`, `reviewer-ux.md`, `reviewer-ui.md`, `approver.md`

The main changes:

- The checks are Adunata's checks up to integration, with and without Nix.
- A feature becomes an OpenSpec change on the job branch, which replaces the spec of the original. The reviewers and the approver check the code against it.
- CI and the review bots speak before the approver decides. A failing check or an open remark sends the job back to the builder, and an approved pull request merges at once.
- The factory runs in coding agents other than Claude Code too.
- `factory/bin/job` keeps the job state out of Git through `info/exclude`, holds no lock while it waits for CI and prices long prompts of Haiku 5.5 at their own rate.
- `factory/bin/job` opens a new pull request ready, so no draft run exists. It marks an existing draft ready only after CI has started a run for the pushed commit. It also starts a missing ready run of CI, so the wait does not hang on a check that never comes.
- A pull request stays ready once it is open. A round right after a remote CHANGES runs only `reviewer-code`, which judges the remarks of the review bots, unless it answers feedback. Then every routed reviewer runs.
- `factory/bin/job feedback` also sends an approved job back to the builder, with the person's feedback in place of the approver's decision. A job in remote stays there until `job publish` has written `review-remote.md`, then goes to the builder.
- The dashboard is fixed for keyboard use and for answers that arrive out of order.
- The dashboard fits small screens. Its board scrolls sideways. A round that does not fit shows its passed checks as a count. The Done column folds every earlier day. It fetches only the files of a round that exist.
- A job has up to five rounds instead of three.
- The builder has no Stop hook. It runs single checks while it works and `factory/checks.sh` as its last step. The gate confirms that run.
- Two steps follow the reviews. `factory/bin/job publish` waits for pending checks, syncs the base branch, pushes once per round, opens the pull request ready and writes `round-N/review-remote.md` from CI and the review bots. `factory/bin/job merge` then only merges the verified head.
- The builder commits and never pushes. Only the scripts push.
- `reviewer-code` judges every reply of the builder on a thread of a review bot as `FIXED`, `HOLDS` or `OPEN` with a reason. `factory/bin/job` fetches the replies as quoted data from the review bots and the operator. The builder writes its replies into replies.json, and the script posts them after the push and then resolves the thread when the reply holds or the code fixes the remark.
- `.claude/agents/reviewer-openspec.md` is written for Adunata on the pattern of the other review lenses. This reviewer verifies the OpenSpec change with the workflow `verify`, and it replaces the check in `reviewer-code`. Routing therefore runs a second time after the spec step, because `spec.md` names the change.
