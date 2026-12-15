# Tasks

## 1. Open comments in `factory/bin/job`

- [x] 1.1 Add a function without I/O that returns the ids of the open comments, as the section "An open comment" in design.md defines them. Assert in `self_check` that a comment without a reply is open, that a comment with a reply in `replies.json` is not and that a comment that raises a settled comment again is not.
- [x] 1.2 Let `cmd_merge` refuse a job in `approve` with open comments before it compares the paths, as the section "`job merge` refuses a job with open comments" describes. Let it check `replies.json` with the ids of the current round as valid keys, and send a job to `needs-human` when its worktree has a `HEAD` other than the verified commit, when `replies.json` is invalid and after two settle runs. Assert in `self_check`, on a repository and a job in folders under `/tmp` and with the calls to GitHub replaced: a job with an open comment is refused with `settle first` and the id and stays in `approve`, the same job merges once `replies.json` answers the comment, a job whose branch changes a path of `human_paths` is refused for its open comment before it goes to `needs-human`, a job refused twice goes to `needs-human`, and a `replies.json` with an unknown id or a new commit sends the job to `needs-human` without a merge, an uncommitted change does not and feedback resets the count of refusals.

## 2. Builder and orchestrator

- [x] 2.1 Change point 5 of `.claude/agents/builder.md` so that it applies to the reviews of the round folder whether they asked for changes or passed, as the section "The builder reads a review that passed" describes. Add the section "Settle run" as the section "The settle run" gives it. The section says that it replaces every other section except "Where you work".
- [x] 2.2 In `.agents/skills/factory/SKILL.md`, name the local reviews in the prompts of the builder for `remote CHANGES` and for every feedback. Describe the refusal `settle first`, the prompt of the settle run and the limit of two runs, which `job merge` enforces, in the step **merge**. Search the skill for other places that say what happens after `remote PASS` or to a comment that does not block and update each.
- [x] 2.3 Update `AGENTS.md` and `factory/NOTICE.md` as the section "Documentation" describes.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`. Both pass.
- [x] 3.2 With a copy of the job folder of job 058 under `/tmp` and `FACTORY_JOBS` set to it, call the function of task 1.1 for round 4. Record the ids in this task. The expected result is six open comments. Never write to `factory/jobs/`. Result: six open comments, `r4-code-1` to `r4-code-6`.
