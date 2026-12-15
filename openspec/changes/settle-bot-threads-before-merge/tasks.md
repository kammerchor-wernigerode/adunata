# Tasks

## 1. Open threads in `factory/bin/job`

- [x] 1.1 Add a function without I/O that returns the ids of the open threads, as the section "An open thread" in design.md defines them. Assert in `self_check` that a thread without a reply is open and that a thread with a reply in `replies.json` or a `praise` is not.
- [x] 1.2 Let `settled_before_merge` accept the ids of the round's threads as keys of `replies.json` and refuse for open threads too, with the refusal that the section "`job merge` refuses, posts and resolves" gives. Let `job merge` post the replies and resolve the threads of the round once nothing is open, before it compares the paths. Give the two functions that post and resolve the `review-remote.md` to read as a parameter, and the open threads of the pull request, which `job merge` fetches once for both. Call GitHub for them only when the round lists a thread. Run the step for a job in `approve` and for one in `merging`. Send the job to `needs-human` when GitHub refuses to post or to resolve. Let the step from `approve` to `merging` in `advance` refuse for the same list of open ids. Assert in `self_check`, on a repository and a job in folders under `/tmp` and with the calls to GitHub replaced: a job whose passing remote review lists a thread is refused with `settle first` and the id of the thread, the same job posts the reply, resolves the thread and merges once `replies.json` answers it, a job whose branch changes a path of `human_paths` posts and resolves before it goes to `needs-human`, a thread that the pull request no longer holds is skipped, a job without a thread merges without a call for threads, the step from `approve` to `merging` refuses while a thread has no reply, a job moved to `merging` by hand posts and resolves before it merges and a refused post sends the job to `needs-human` without a merge.

## 2. Builder and orchestrator

- [x] 2.1 Update the section "Settle run" of `.claude/agents/builder.md` as the section "The settle run" describes.
- [x] 2.2 Update the step **merge** of `.agents/skills/factory/SKILL.md` with the new refusal, the new prompt of the settle run and the fact that the script posts the replies and resolves the threads. Search the skill for other places that describe the settle run and update each.
- [x] 2.3 Update `AGENTS.md` and `factory/NOTICE.md` as the section "Documentation" describes.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`. Both pass.
- [x] 3.2 With a copy of the job folder of job 063 under `/tmp` and `FACTORY_JOBS` set to it, call the function of task 1.1 for round 1 with the `replies.json` of the job. Record the ids in this task. The expected result is five open threads. Never write to `factory/jobs/` and never call GitHub for that job. Result: five open threads, `PRRT_kwDOVtgRes7EIddo`, `PRRT_kwDOVtgRes7EIdgY`, `PRRT_kwDOVtgRes7EIdjk`, `PRRT_kwDOVtgRes7EIdl2` and `PRRT_kwDOVtgRes7EIdoz`.
