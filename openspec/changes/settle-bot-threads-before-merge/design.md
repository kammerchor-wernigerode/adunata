# Design

## Context

`await_remote` writes `round-<N>/review-remote.md` after CI and the review bots finished. The file lists every open, current thread that a review bot started, with the id of the thread and its first comment. The verdict is CHANGES when a counted check failed, when a thread blocks or when a bot review holds remarks outside a thread. A thread blocks when its first comment has no label, breaks the rules of a comment or blocks by label or decoration. A remote review that says PASS can therefore list threads, and each of them has a label and does not block.

`settled_before_merge` runs in `job merge` for a job in `approve`. It refuses with `settle first` while a comment of the round's local reviews has no reply, counts its refusals in `settle_refusals` and sends the job to `needs-human` after `SETTLE_RUNS` of them. It accepts the ids of the round's comments as keys of `replies.json`, next to the ids that `earlier_comments(job)` lists.

`post_builder_replies` and `resolve_remote_threads` run in `job publish` after a push. Both read `newest_remote(job)`, the `review-remote.md` of an earlier round that says CHANGES. `pending_replies` skips a thread that already holds the text of the reply, so posting twice adds nothing.

## Goals / Non-Goals

Goals:

- Every review thread that the last remote review lists has a reply of the builder before the job merges, but a praise.
- The reply stands on the thread, where the reader of the pull request finds it.

Non-Goals:

- No fix in the settle run. It changes no file of the branch, as today.
- No new round and no new stage.
- No check for a thread that a bot opens after the remote review passed. `review-remote.md` is the list.
- No change to the verdict of a remote review. A thread that does not block still lets it pass.
- No change for a pull request that a person merges by hand.

## Decisions

### An open thread

A thread is open when `round-<N>/review-remote.md` of the current round lists it, its first comment has another label than `praise` and `replies.json` holds no reply under its id. A `praise` needs no reply, as for a comment of a local review. The list of open ids that `job merge` checks holds the open comments first and the open threads after them.

The function without I/O that returns the open comments stays as it is. A second one takes the threads of the remote review and the replies and returns the ids of the open threads.

### `job merge` refuses, posts and resolves

`settled_before_merge` adds the ids of the round's threads to the valid keys of `replies.json` and the open threads to the ids it refuses for. The refusal keeps its first words, so that the orchestrator matches it as before:

```text
<job-id>: settle first, <n> comments or threads have no reply: r1-code-2, PRRT_kwDOVtgRes7EDrwr
```

The count of refusals and the step to `needs-human` after `SETTLE_RUNS` stay as they are. The step from `approve` to `merging` in `advance` refuses for the same list of open ids as `settled_before_merge`.

A job that settled its threads can still start a new round, when it waits for a person and gets feedback. `replies.json` then holds ids of threads that `earlier_comments(job)` no longer lists. The builder rewrites the file in every round and drops them, as `builder.md` says. `check_replies` stays as it is.

Once nothing is open, `job merge` posts each reply on its thread and resolves every thread that `review-remote.md` of the round lists. It does so before it compares the paths with `human_paths`, so a pull request that waits for a person has its threads answered. A job that a person moved to `merging` by hand gets the same step, because posting skips a reply that the thread already holds. `job merge` fetches the open threads of the pull request once and posts and resolves only on those. The two functions that post and resolve take the `review-remote.md` to read as a parameter, so that `job publish` passes the newest one that says CHANGES and `job merge` passes that of the round.

`job merge` calls GitHub for this only when `review-remote.md` of the round lists a thread, so a job without threads cannot stop for a fault of the network there. A thread that the pull request no longer holds, or that a person resolved in the meantime, is skipped. That skip holds for `job merge` only. `job publish` keeps its refusal for a listed thread that the pull request lacks. A refusal by GitHub to post or to resolve sends the job to `needs-human` with the error, as a refused merge does.

### The settle run

The prompt of the settle run names `round-<N>/review-remote.md` next to the local reviews:

```text
Settle round <N>. Read round-<N>/review-*.md and the code each comment or thread points at, nothing else. Reply to each comment and thread that the refusal names: <ids>. Change no file of the branch and make no commit.
```

`review-remote.md` matches `review-*.md`, so the list of files needs no second name. The section "Settle run" of `builder.md` says that a thread of the remote review gets a reply under the id of the thread, and that the builder never posts a reply or resolves a thread itself, because the script does both.

### Documentation

`AGENTS.md` and `factory/NOTICE.md` name the threads of the last remote review next to the comments of the last local review, where they say what gets a reply or an issue before the merge. The step **merge** of `SKILL.md` describes the new refusal and that the script posts the replies and resolves the threads.

### Significance

The change touches tooling for development only. It needs no architecture decision record and no change to `docs/arc42/`.

## Risks / Trade-offs

- A settle run reads more. → It reads only the threads that the refusal names and the code they point at.
- A thread of a bot may repeat a comment of the local review. → The builder answers both with the same reason or the same issue.
- A bot may answer the reply of the builder after the merge. → Accepted. The pull request is merged. The issue keeps what is worth keeping.
