# Tasks

## 1. Rule in `factory/bin/job`

- [x] 1.1 Add a function without I/O that takes a comment and the items of `earlier_comments` and says whether the comment blocks, as the section "A settled comment" in design.md describes. Add asserts to `self_check` for four cases: a blocking comment without `reraises` blocks, one that raises an earlier comment that did not block and has a reply does not, one that raises an earlier comment that did not block and has no reply blocks, one that raises an earlier blocking comment with a reply blocks.
- [x] 1.2 Let `sync` use the function for the verdict of `code` and `ui` and for the text of `review-<r>.md`, as the section "What the review file shows" describes. Assert in `self_check` that a round whose only blocking comment raises a settled comment again gives `VERDICT: PASS` and holds the line `Does not block. The earlier comment did not block and has a reply.`
- [x] 1.3 Let `earlier_comments` write `blocking` with the function. Assert in `self_check` that a comment which the rule kept from blocking in round 2 is an earlier comment with `"blocking": false` in round 3.
- [x] 1.4 Let `disputed_comments` use the function. Assert in `self_check` that a job whose blocking comment raises an earlier blocking comment with a reply still goes to `needs-human`, and that a job whose only blocking comment raises a settled comment again goes to `publish`.

## 2. Reviewers and documentation

- [x] 2.1 Add the sentence of the section "What the reviewers read" to step 3 of `REVIEW_PROMPT` and to the step for `earlier-comments.json` in `.claude/agents/reviewer-ui.md`.
- [x] 2.2 Describe the rule in `.claude/agents/builder.md` and in `.agents/skills/factory/SKILL.md`, where they describe when a comment blocks and when a job goes to `needs-human`. `docs/maintenance/software-factory.md` lists only the tools of the factory.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`. Both pass.
- [x] 3.2 Copy `round-4/` and `round-5/` and `replies.json` of job `056-filter-the-member-list` from `factory/jobs/` of the main checkout into a job folder under `/tmp`, with `FACTORY_JOBS` set to it. Run the rendering of round 5 there and record in this task that `r5-ui-1` and `r5-ui-2` do not block. Never write to `factory/jobs/` and never run `job review`. Result: `job sync` gives `ui:PASS` for round 5, `review-ui.md` counts 2 comments, 0 of them blocking, and both `r5-ui-1` and `r5-ui-2` carry the line `Does not block. The earlier comment did not block and has a reply.`
