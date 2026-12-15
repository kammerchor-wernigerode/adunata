# Tasks

## 1. `factory/bin/job`

- [x] 1.1 Let `job merge` accept a job in `needs-human` with a pull request, as the section "`job merge` for a job in `needs-human`" in design.md describes. Assert these cases in `self_check`. Such a job merges at the head of its pull request without the check of `human_paths`. An open comment that blocks refuses with `settle first`. A pending check, a failed check, a worktree at another commit, a conflict with the base and a refusal by GitHub each leave it in `needs-human`. A job in `needs-human` without a pull request is refused.
- [x] 1.2 Let the settle check and the posting of replies of such a job use the threads of the newest `review-remote.md` of the job. Assert in `self_check` that the threads of an earlier round are answered and resolved when the last round has no remote review.
- [x] 1.3 Post the comment on the pull request as the section "A merge on GitHub" describes and name such a job in `job summary`. Assert in `self_check` the comment and that an invalid `replies.json`, a missing file and a refusal by GitHub leave `job queue` running.

## 2. Builder, orchestrator and documentation

- [x] 2.1 Update the section "Settle run" of `.claude/agents/builder.md` as the sections "The settle run of an approved job" and "One issue per settle run" describe.
- [x] 2.2 Update `.agents/skills/factory/SKILL.md`, `AGENTS.md` and `factory/NOTICE.md` as the section "Documentation" describes. Search each file for other places that describe a merge by a person or the issues of a settle run.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`.
- [x] 3.2 Copy the folders of the jobs 066 and 072 from `factory/jobs/` of the main checkout to a folder under `/tmp` and set `FACTORY_JOBS` to it. Never write to `factory/jobs/` of the main checkout and call no command that writes to GitHub. Check that the settle check of a job in `needs-human` names `r5-code-1`, `r5-code-3`, `r5-code-4`, `r5-code-5` and `r5-code-6` for job 066 and one thread for job 072. `r5-code-2` raises the settled `r4-code-1` again, so it needs no reply. Name the result in the pull request without local paths.
