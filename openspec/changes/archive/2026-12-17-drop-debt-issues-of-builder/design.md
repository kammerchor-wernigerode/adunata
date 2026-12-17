# Design

## Context

Four texts let a builder file an issue or tell it not to fix code.

- Point 5 of the reading list in `.claude/agents/builder.md` says about a comment that does not block: "Fix it, decline it with a reason in `replies.json` or file an issue for debt worth keeping with `gh issue create` and no label".
- The section "Text round" of that file says that a comment about code gets a reply "which may name an issue, as point 5 says".
- The section "Settle run" of that file lets the builder keep a comment "in the issue of the job" and says that the issue "collects every comment and thread worth keeping".
- The prompt of a text round in `.agents/skills/factory/SKILL.md` says "never change code for any other comment about code" and asks for a reply "also to one that you fixed or moved into an issue".

No text says what is worth keeping. A review at the level `xhigh` finds something in every change. Most of what it finds holds in a narrow sense. A test can always be stricter. So nearly every comment is worth keeping and the builder keeps it.

Point 6 of the reading list covers the threads and remarks of a remote review. It names no issue. It says "fix the code or reply on the thread with the reason" and for a remark "fix what holds and answer the rest".

A review that passes sends the job on without a builder. Its comments that do not block reach a builder only in the settle run, which changes no file of the branch. A fault that such a comment shows can therefore not be fixed in its pull request without another round.

The code review drops a finding about code that the branch did not change. The review bots and the reviewer of the user interface have no such filter.

The section "Settle run" replaces every other section of `builder.md` except "Where you work".

Evidence from the run that merged #414 to #432.

|Where the issue was filed|Issues|
|-|-|
|A round that builds|8|
|A settle run|5|

|Kind of point|Points|
|-|-|
|Fault that a user or an operator notices|about 6|
|Test, text, name, structure or an input no caller sends|about 47|

Two of the thirteen issues, #416 and #422, come from a settle run and name such a fault.

No arc42 section changes. No decision below is architecturally significant, because each changes only instructions for the agents of the factory, which neither an operator nor a running instance notices.

## Goals / Non-Goals

**Goals:**

- A run of the factory leaves fewer issues than it builds.
- An issue of the factory names faults of Adunata. The one exception is a comment that blocked and that a person approved past.
- Every comment and thread still gets a reply before the merge.

**Non-Goals:**

- The open issues. Nobody closes, labels or rewrites them here.
- The level of the review and what a reviewer raises or marks as blocking.
- A new step, a new round or a change to the behaviour of `factory/bin/job`.
- A place outside the job folder for the replies to comments of the local reviews. The replies to threads are on the pull request, as today. A comment that holds and gets neither a fix nor an issue is meant to leave no other record.

## Decisions

### One term decides what a fault is

`builder.md` gets one definition in the section "Where you work", because that section also applies to a settle run. It stands next to the paragraph about the text of an issue. The other sections refer to it.

A fault is a wrong behaviour of the running Adunata. One of these holds for it.

- A person who uses or operates Adunata can see it. Examples are a wrong text, a wrong state, a wrong answer of the API, a broken layout, lost input or a control that stays disabled.
- It lets someone read or change what they must not. It may also lose or expose data. Examples are a missing check of a permission, a secret in a log or in a link and data that outlives its retention.
- It blocks a person who uses a keyboard, a screen reader or another assistive technology. A contrast that breaks a rule of the capability `user-interface` counts too.

No fault is a test that could pass while the behaviour breaks, a missing test, a text of a spec or of the documentation, a name, the structure of code, a tool for build and test and code that fails only on a value that no code of Adunata passes to it. The descriptions in the API document are documentation, while a wrong answer of the API is a fault. A contrast that meets every rule of the capability `user-interface` is no fault, even when it looks weak. A value that arrives through the API, a link, a setting or a file counts as sent, whoever sends it.

The alternative lets the builder judge what is worth keeping. That is the rule of today and it keeps nearly everything.

### A round that builds fixes the faults of its change

Points 5 and 6 offer the same answers to a comment and a thread that does not block and is no praise.

- Fix it. The builder fixes one that holds and shows a fault in behaviour that the change added or changed, whatever the size of the fix. It fixes any other one that holds only when the fix is small and adds no new mechanism. That covers a fault outside the change too, so a missing check of a permission next to the change needs no public issue.
- Keep it in the issue of the round, when it holds and shows a fault in behaviour that the change neither added nor changed. Such a fault goes there whenever the round does not fix it. The next section describes that issue.
- Decline it with a reason in `replies.json`. A reason may say that the comment holds and that the change does not need it.

The words "file an issue for debt worth keeping" go. The rule of the section "Build" against extras names such a fix as no extra. A thread that blocks keeps the rule of today. So does a remark of a remote review outside a thread, because `factory/bin/job` counts every remark as blocking. The builder fixes what holds and answers the rest. A reply to a remark that it fixed would send the job to a person once a review raises the remark again.

The alternative keeps the issue for a large fix. A fault in the behaviour that the change adds belongs to the pull request of that change, whatever its size.

### The issue of a round that builds holds faults outside the change

A builder that builds a round files at most one issue, with `gh issue create` and no label. It holds each fault in behaviour that the change neither added nor changed, that a comment or thread shows and that the round does not fix. It holds nothing else. A text round fixes no such fault that a comment or thread shows without blocking, so each of them goes there. Fixing such a fault would take the pull request beyond its issue. A round without such a fault files no issue. The builder names the issue in the Log of build.md and in each reply that refers to it.

The alternative lets the builder fix every fault. The pull request then grows beyond its issue and its spec.

### A text round fixes such a fault too

The last paragraph of the section "Text round" covers a blocking comment that shows a fault in the behaviour. It then covers every comment and thread that holds and shows a fault in behaviour that the change added or changed. The builder fixes the code. The size of the fix decides whether the code review runs, as today. Every other comment about code gets a reply with the reason and no change to the code. A fault outside the change that a comment or thread shows without blocking gets no fix in a text round, whatever the size of the fix. It goes into the issue of the round and its reply names that issue.

The prompt of a text round in `SKILL.md` follows. It no longer says "never change code for any other comment about code" without the exception for such a fault. It asks for a reply that names the fix or the issue of a fault outside the change.

The first alternative lets the text round only reply and leaves the fault to the issue of the settle run. That is one more issue for a fault of the change itself. The second forces the code review after each such fix, which needs a change to `factory/bin/job`.

### A settle run keeps faults and comments that blocked

The settle run files at most one issue, as today. It holds two kinds of points.

- A comment or thread that holds and shows a fault, in the change or outside it.
- A comment that blocks and holds. Such a comment reaches a settle run only after the approval of a person, so it must not vanish.

Each point kept gets a reply that names the issue. Every other comment and thread gets a reply with the reason. A settle run without such a point files no issue.

The alternative sends the job back for another round when a settle run finds a fault. That needs a new move in `factory/bin/job` and one more round with its reviews. Two issues in a run of nine jobs do not pay for it.

### The issue names what goes wrong

Both issues have the same form. Each point names its file and what goes wrong for whom. A comment that blocked names the promise it says the change breaks. The issue has no marks such as "Worth a fix" and no groups by kind, because every point in it is worth a fix. The paragraph in "Where you work" about the text of an issue stays.

### The other texts follow

`factory/NOTICE.md` says that the script merges "once each comment of the last local review has a reply or an issue". The check asks for a reply, so the words "or an issue" go. The file also says "The settle run files at most one issue, which collects every comment worth keeping". It then says what the issue holds. `AGENTS.md` says that a reply "may name an issue". That stays true. Its rule for a remark that does not block allows only a small fix and no issue. It gets one sentence that sends a builder of the factory to `builder.md`. The description of a text round in `factory/NOTICE.md`, two docstrings of `factory/bin/job` and a tooltip of the dashboard say that a text round fixes only texts and small tasks. Each then names the fault of the change too.

## Risks / Trade-offs

- A builder declines a comment that shows a fault, because it reads the fault as a matter of tests. The reply stays in `replies.json` of the job. The reply to a thread is on the pull request too. Nobody is told. The definition names examples of both kinds to keep that rare.
- A builder fixes more in a round, so a round can grow and the code review can run where it was skipped before.
- A text round fixes a fault in code. When the fix stays at most 20 lines outside text files, the code review is skipped and the gate is its only check. Today that holds only for a fault that a blocking comment shows.
- A builder uses the issue of a round that builds for a fault of its own change. The rule names the test, which is whether the change added or changed the behaviour.
- A comment about a test that holds gets a fix only when the fix is small and adds no new mechanism. Otherwise it gets a reply. That is intended. The weak test stays until a later change or a person notices it.

## Migration Plan

None. The texts apply to the next builder that starts.

## Open Questions

None.
