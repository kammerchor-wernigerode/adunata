# Design

## Context

`cmd_review` in `factory/bin/job` writes `comments-code.json` without a call of the code review in two cases. In the first the round is a text round, it changed a file, it changed the file of every blocking item of `earlier-comments.json` that concerns a code file and the lines changed outside text files since `review_since` stay at most `SMALL_TASK_LINES`. The list then carries the key `unreviewed_lines`. In the second nothing changed since `review_since` and no earlier item blocks. The list then carries no such key. This design calls both a review without a call.

`advance` writes `earlier-comments.json` of a round on the way from `gate` to `review`. `earlier_comments` fills it from two sources. The first is every `comments-*.json` of `newest_comment_round`, the newest earlier round that has such a file. The second is `newest_remote`, the newest earlier `review-remote.md` when it says CHANGES. Each item carries `blocking` and the reply that `replies.json` held at that moment. An item that does not block and has a reply is settled. A comment that raises a settled item again never blocks.

`open_before_merge` asks for a reply to each comment of `round_comments`, which reads the `comments-*.json` of the round itself, and to each thread of the newest `review-remote.md`.

A round whose review made no call has a `comments-code.json` with an empty list. So `newest_comment_round` and `round_comments` both find a review that found nothing.

`replies_json_problems` accepts a reply only for an id that `earlier_comments` lists. A builder of a later round therefore removes replies to older ids. The field `reply` in `earlier-comments.json` is the record that stays.

`REVIEW_PROMPT` tells the review to raise an earlier item again only when it blocks and the changes leave it open. A review never has to raise an item that does not block and has no reply.

Evidence from the run that merged #360 to #388. Nine reviews were skipped.

|Job of|Round|What happened|
|-|-|-|
|#375|4|The review was skipped. Two comments of round 3 that do not block had no reply. The check before the merge named none of them. The blocking comment of round 3 concerns a text file, so the skip did not ask whether the round changed that file.|
|#375|3|The review ran with an empty `earlier-comments.json`, because the review of round 2 was skipped. Round 2 had settled seven comments of round 1.|
|#364|5|The round changed only text. The review ran, because a blocking thread of the remote review of round 3 concerns a code file. Round 4 had fixed it and its review had judged it.|
|#360|5|The same, with a thread of the remote review of round 1.|
|#388|5|The same, with two threads of the remote review of round 3.|

In the other skipped rounds every earlier item that does not block had a reply.

## Goals / Non-Goals

**Goals:**

- After a review without a call, no comment of a local review that does not block reaches the merge without a reply. The threads of the newest remote review stay covered as today.
- A text round that leaves the file of a blocking item unchanged gets a review.
- A comment that an earlier round settled stays settled after a review without a call.
- A thread that a review already judged forces no further review.

**Non-Goals:**

- A comment of a round whose review made a call and that a later review with a call follows. The check before the merge covers the last review that made a call, as it does today.
- A judgment whether the change to the file of a blocking item fixes it. The lines outside text files reach the next review through `unreviewed_lines` as today.
- A thread of a remote review that a newer remote review replaced. The check before the merge covers the threads of the newest remote review, as it does today.
- The reviewers `ui` and `openspec`. They run in a text round as before. The rules below read their earlier comments like those of the code review.
- Jobs that are merged today and the lines that `job summary` prints for them.

## Decisions

### Every review without a call marks its list

The branch of `cmd_review` for an empty range writes `"unreviewed_lines": 0` too. A `comments-code.json` without that key then always shows a call. `code_left_unreviewed` asks for a count above zero, so the key changes nothing there.

A `comments-code.json` that an older version wrote for an empty range has no key. The script reads it as a call. That keeps a job in progress as it is today.

Not architecturally significant, because it changes only how the factory reviews its own rounds.

### A thread counts for the skip until a review judged it

The skip reads the blocking items of `earlier-comments.json` of the round. A comment of a local review always counts. A thread or remark of a remote review counts only while no code review that made a call ran in a round after that remote review.

The reviewer still gets every item of `earlier-comments.json`, so a thread stays settled for it. A thread that a later review raises again becomes a comment of that review. That comment counts.

Round 4 of the job of #364 follows the remote review of round 3 directly. Its thread counts. The review runs to judge the reply, as today.

Not architecturally significant, for the same reason.

### The skip asks for a change to the file of every blocking item

`cmd_review` skips the call only when the round changed the file of every blocking item that counts. A text file is no exception any more.

A builder that fixes a blocking comment in another file than the one it names then pays for one review. That review judges the fix.

The alternative was to keep the exception and to name the gap. A builder of a text round could then leave a blocking comment about a text unchanged. No review would notice.

Not architecturally significant, for the same reason.

### Earlier comments pass a review without a call

When the code review of `newest_comment_round` made no call, `earlier_comments` also returns the comments of local reviews in `earlier-comments.json` of that round that do not block, each with the reply that the file records. It returns no thread or remark of a remote review from that file. The threads of the newest remote review are in the list as today, and the check before the merge asks for their replies as today.

Each later round takes those items from the round before it in the same way, so they pass several reviews without a call in a row. A review that makes a call ends that. Its round is then the newest with comments. The next round reads only its list, as today.

It returns no item of that file that blocks. The skip asked that the round changed the file of such an item. The non-goal above says that nobody judges that change.

`replies_json_problems` then also accepts a reply to such an id, because it reads the ids from `earlier_comments`. The settle run needs that.

Not architecturally significant, for the same reason.

### The check before the merge reaches back past a review without a call

When the code review of the round made no call, `open_before_merge` also names each comment of a local review in `earlier-comments.json` of the round that does not block, is no praise and has a reply neither in that file nor in `replies.json`. It names no thread from that file, so a thread that the pull request holds resolved never holds up a job that a person approved.

`settled_before_merge` then refuses with `settle first` as for a comment of the round. The refusal ends with `. Earlier comments are in round-<N>/earlier-comments.json` when it names such an id. The orchestrator adds `Read round-<N>/earlier-comments.json too.` to the prompt of the settle run, as it does for the threads of an earlier round. The settle run writes the replies into `replies.json`.

The job of #375 would have been refused with `r3-code-2` and `r3-code-5`. The other jobs with a skipped review in their last round would have merged without a settle run for earlier comments.

One alternative was to let the review run when a reply is missing. The review does not have to raise such a comment again, so the comment could still reach the merge without a reply. The other alternative was a sentence in `REVIEW_PROMPT` that asks for it. That stays the judgment of a model and changes every normal round.

Not architecturally significant, for the same reason.

### The builder replies to a comment that it fixed

`builder.md` and the prompt of a text round in the skill say that every comment and thread that does not block and is no praise gets a reply in `replies.json`. That includes one that the builder fixed and one that it moved into an issue. The reply then names the fix or the issue. They say that the check before the merge asks for a reply that is missing.

Three places need a new wording.

- `builder.md` and the prompt of a text round say that a comment about code gets "a reply in `replies.json` or an issue". An issue alone now leaves the comment open.
- `builder.md` says that the code review also runs "when a blocking comment about code leaves its file unchanged". That now holds for every blocking comment and for a thread only until a review judged it.
- The step `code` of the skill names the limit for small tasks as the only condition of the skip.

Without the new sentence a builder that fixes a comment without a reply causes a settle run, as the job of #375 would have.

Not architecturally significant, because it changes only instructions for agents of the factory.

### Documentation

The docstrings of `cmd_review`, `earlier_comments` and `open_before_merge` name the new rules. The paragraph about the settle check in the skill names the earlier comments and the new end of the refusal. No arc42 section is affected, because the architecture documentation does not describe the factory.

## Risks / Trade-offs

- A builder that forgets one reply in a text round causes a settle run before the merge. → The settle run changes no file and costs less than a review. The instruction names the rule.
- A builder that fixes a blocking comment about a text in another file causes one review that the old rule skipped. → That review costs about one dollar and judges the fix.
- A comment that the builder fixed now has a reply, so it is settled. A later review that raises it again because the fix is incomplete does not block. → That is the rule for every settled comment today. The reviewer raises a new comment with `blocking` when it finds a defect that the earlier comment did not name.
- The skip reads the files changed since `review_since`. After a skipped review with lines outside text files that range reaches back past the round before. A file that the round before changed then counts as changed, also for a blocking thread that the remote review of that round raised. → The case needs a builder that leaves the file of that thread unchanged, with or without a reply. No review then judges the reply. The limit of `SMALL_TASK_LINES` bounds the lines outside text files of that range.
- A thread that a later review judged no longer forces a review, also when a later text round leaves its file unchanged. → The limit of `SMALL_TASK_LINES` and `unreviewed_lines` still bound what merges without a review.
