# Tasks

## 1. Text rounds in `factory/bin/job`

- [x] 1.1 Add a function without I/O that says whether a path is a text file, as the section "A text file" in design.md describes. Assert in `self_check` that `docs/arc42/05-building-block-view.md`, `CONTRIBUTING.md` and `openspec/changes/x/.openspec.yaml` are text files. `server/src/main.rs`, `.claude/agents/builder.md`, `.agents/skills/factory/SKILL.md` and no path are not.
- [x] 1.2 Add a function without I/O that takes the blocking comments and threads of a round, the verdict of its `review-openspec.md`, whether a counted check of its `review-remote.md` failed and the waiting feedback and says whether the next round is a text round, as the section "When a round is a text round" describes. Assert each condition in `self_check`. Only text comments give a text round. One comment on a code file, no blocking comment, a failing `reviewer-openspec`, a failed counted check and waiting feedback each give a normal round.
- [x] 1.3 Let `next_round` store `text_round`, from `advance` for the steps from `review` and from `remote`. Add the field to a new job in `cmd_create` as `false`. Let the lines for the orchestrator name a text round. Assert in `self_check` that a job without the field is in a normal round.
- [x] 1.4 Let `cmd_review` follow the section "The reviewers of a text round" and leave `reviewers(job)` as it is. Assert three cases in `self_check`. A text round that changed text files only gives an empty `comments-code.json` at a cost of 0 without a call of Claude, also when an earlier comment blocks. A text round that changed a code file calls the code review. A normal round that changed text files only calls it too.

## 2. Orchestrator, builder and dashboard

- [x] 2.1 Add the prompt of a text round to the branches `any CHANGES` and `remote CHANGES` of `.agents/skills/factory/SKILL.md`. Say there that the code review of a text round may write an empty list without a call.
- [x] 2.2 Describe the text round in `.claude/agents/builder.md`, with the use of the skill `openspec-update-change`, as the section "What the builder does in a text round" describes.
- [x] 2.3 Mark a text round in `factory/dashboard.html` and describe the rule in `factory/NOTICE.md`.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`. Both pass.
- [x] 3.2 Copy the job folders `056-filter-the-member-list`, `057-open-a-dialog-without` and `058-build-the-client-without` from `factory/jobs/` of the main checkout into a folder under `/tmp`, with `FACTORY_JOBS` set to it. Record in this task what the function of 1.2 says for each of their 15 round ends that sent the job back. The expected result is a text round for round 4 of job 056, rounds 1 to 6 of job 057 and round 3 of job 058. The other seven give a normal round. Never write to `factory/jobs/` and never run `job review`. Result: a text round for round 4 of job 056, rounds 1 to 6 of job 057 and round 3 of job 058. A normal round for rounds 1 to 3 of job 056, rounds 7 and 8 of job 057 and rounds 1 and 2 of job 058. Round 7 of job 057 has no blocking comment and round 8 a failed check.
