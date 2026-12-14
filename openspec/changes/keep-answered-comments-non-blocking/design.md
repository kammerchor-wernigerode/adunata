# Design

## Context

`blocks(c)` in `factory/bin/job` decides from the label and the decorations of one comment whether it holds up the job. `sync` renders `review-<r>.md` with it and sets the verdict. `earlier_comments(job)` writes for each earlier comment and thread whether it blocked and what the builder replied. `disputed_comments(job)` lists the blocking comments of the round whose `reraises` names an id that `replies.json` answers. `cmd_advance` sends a job with such a comment to `needs-human`.

None of these looks at whether the earlier comment blocked. A reviewer can therefore raise a declined comment that did not block as a blocking one. That happened in round 5 of job 056, for the comment `r4-ui-1` and for a thread of the review workflow, and in round 5 of job 057, for `r4-code-1`.

## Goals / Non-Goals

Goals:

- A comment that did not block and that the builder answered never holds up the job later.
- A person decides a dispute only about a comment that blocked.

Non-Goals:

- No change to the labels and decorations that make a new comment block.
- No state per comment. The files of the rounds stay the only source.
- No change to how the review workflow or CodeRabbit comment on a pull request.

## Decisions

### A settled comment

An earlier comment or thread is settled when it did not block and `replies.json` holds a reply for its id. A comment of the current round that names a settled id in `reraises` does not block.

The check needs the earlier comments, so it cannot live in `blocks(c)`, which sees one comment. `earlier_comments(job)` already holds what the check needs: the id, `blocking` and `reply` of each earlier comment, thread and remark. A function without I/O takes a comment and those items and says whether the comment blocks. `sync` uses it for the verdict and for `review-<r>.md`, and `disputed_comments` uses it too.

The items come from `round-<r>/earlier-comments.json`, which `advance` writes when the round enters review. The builder rewrites `replies.json` in every round, so the live file no longer holds the replies of an older round. Computing the items again would also recurse through every earlier round. A round without the file has no settled comment.

Whether an earlier comment blocked is the result of the same rule in its own round. A comment of round 5 that the rule kept from blocking is an earlier comment that did not block in round 6. `earlier_comments(job)` therefore writes `blocking` with the rule and the `earlier-comments.json` of that round, and not with `blocks(c)` alone. A comment that raises a settled comment again takes over its reply when the builder gives it none. It then stays settled in every later round, and the builder need not answer the same point twice.

Alternative considered: reject a `comments-<r>.json` that blocks with a settled comment, so that the reviewer has to write it again. A second run of the code review costs about 1 USD and can fail the same way. Reading the comment as not blocking costs nothing.

Alternative considered: protect every earlier comment that did not block, with or without a reply. A comment without a reply may be one that the builder never read. The builder's reply is what shows that it decided.

### What the review file shows

`review-<r>.md` lists the comment with its label and decorations as the reviewer wrote them. Below the line `Raises <id> again.` it adds the line `Does not block. The earlier comment did not block and has a reply.` The summary counts it among the comments that do not block.

`comments-<r>.json` stays as the reviewer wrote it. The record of what the reviewer asked for is kept, and `sync` gives the same result on every run.

### Disputes

`disputed_comments(job)` uses the new function. A comment that raises a settled comment again does not block, so it is no dispute. A blocking comment that raises again an earlier blocking comment with a reply still sends the job to `needs-human`.

### What the reviewers read

Step 3 of the prompt of `job review` gains one sentence: an earlier comment that did not block and has a reply is settled, and a finding that raises it again carries no `blocking` and no label that blocks. `reviewer-ui.md` gains the same sentence in its step for `earlier-comments.json`. `builder.md` tells the builder that its reply settles a comment that did not block.

The script enforces the rule. The sentence only saves the reviewer from writing a comment that the script then reads differently.

### Significance

The change touches tooling for development only. It needs no architecture decision record and no change to `docs/arc42/`.

## Risks / Trade-offs

- A reviewer leaves `reraises` empty and writes the declined point as a new blocking comment. The job then goes back to the builder instead of to a person. The next jobs show how often that happens. No check is added now, because matching two comments by their meaning needs a model.
- A point that should have blocked from the start stays open when the first review did not let it block. It reaches a person as an open comment on the pull request or as an issue of the builder, never as a stop of the job.

## Migration Plan

None. The rule applies with the next `job sync` of a round.
