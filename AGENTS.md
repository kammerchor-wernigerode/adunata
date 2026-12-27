# Adunata

This file routes. It names where things live and the rules that apply everywhere. Content belongs in the files it points to.

## Where things live

|Path|Content|
|-|-|
|`openspec/specs/`|Current behavior as requirements|
|`openspec/changes/`|Proposed and in-progress changes|
|`openspec/config.yaml`|Rules for OpenSpec artifacts|
|`openspec/README.md`|OpenSpec skills in use and the profile they need, read before running `openspec update`|
|`site/`|The product site, two German pages for people outside the project, with a build of its own|
|`factory/`|The software factory: its configuration, checks, scripts and dashboard|
|`.agents/skills/factory/`|The orchestrator of the factory|
|`.claude/agents/`|The roles of the factory, one file each|
|`docs/decisions/`|Architecture decision records, in the format of [ADR 0001](docs/decisions/0001-record-architecture-decisions.md) and for the decisions that [ADR 0029](docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md) names|
|`docs/arc42/`|Architecture documentation, see the [entry page](docs/arc42/README.md)|
|`docs/operating/`|Documentation for operators who install and run an instance|
|`CONTRIBUTING.md`|Settings, tests and checks for contributors|
|`docs/maintenance/`|Releases, dependency updates, CI and repository settings for maintainers|

## Workflow

- Work starts as a GitHub issue labeled `factory`, which the [software factory](#software-factory) builds. By hand, new features start with `/openspec-propose <name>`. Open ideas start with `/openspec-explore`.
- A person may have a change reviewed before its tasks with `/review-change [change] [model] [effort]`. Agents never start it on their own.
- Small fixes need no change proposal.
- A decision about the architecture lives in the section of `docs/arc42/` that holds its subject, as [ADR 0029](docs/decisions/0029-records-for-decisions-without-a-place-in-arc42.md) and the skill `arc42` say. A decision that fits no section gets a record in `docs/decisions/`, and so does a decision that changes an existing record. Tooling for development, tests and CI is no architecture and gets neither, even where a record mentions it. The development environment is not architecture. `README.md`, `CONTRIBUTING.md` and `docs/maintenance/` document it. The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) is a concept of the architecture documentation and no decision.
- Plan each change from its own problem and the current code. Archived changes are no template.
- Archive merged OpenSpec changes together in a pull request of their own, once every change of a piece of work is merged or whenever a maintainer chooses. After the move, `python3 dev/markdown_links.py` must print nothing, as the skill `markdown-links` describes. Nobody pushes to `main` directly. CI runs only the few checks that read them for a pull request that touches only files that no build and no test of server or client reads, such as `openspec/`, `factory/` or the documentation without `docs/operating/installation.md` and `docs/operating/configuration.md`. A change to `site/` also runs the job that builds the product site. `.github/scripts/ci-paths.mjs` lists them.
- When an agent repeats a mistake, prefer a check that catches it, in `factory/checks.sh` or in a script under `dev/`. Where no check can, put the rule into the file that owns the subject. Add it here only when it applies everywhere.

## Software factory

`/factory run` builds every open GitHub issue labeled `factory` through intake → spec → build → gate → review → publish → remote → merge, one pull request per issue. The skill `factory` describes each step and how it runs in coding agents other than Claude Code. Before each push the factory reviews the branch with the skill `code-review` of Claude Code, and a blocking comment sends the job back to the builder. A job that escalates without a pull request stays local. A person sends it on with feedback through `/factory` or rejects it, because there is no pull request to merge. State lives in `factory/jobs/`, and `factory/bin/job` is its only writer. Git ignores the folder through `.git/info/exclude`, where `factory/bin/job` adds it, so that a second repository on the same work tree can keep the state. A test of the factory sets `FACTORY_JOBS` to a folder under `/tmp`, so it never touches the jobs in `factory/jobs/`. The checks are in `factory/checks.sh`. For the dashboard, run `python3 -m http.server --bind 127.0.0.1` in `factory/` and open <http://localhost:8000/dashboard.html>.

Each job works in its own worktree at `.worktrees/<job-id>`, which Git ignores. A tool run from the root of the repository that does not read `.gitignore` sees those copies too, so exclude `.worktrees/` in its configuration.

A job's worktree gets its own ports and services when git-worktree-init with the plugin of the contributing guide is set up, as [Parallel worktrees](CONTRIBUTING.md#parallel-worktrees) describes. An agent then starts the services with `docker compose up --detach --wait` and Adunata as [Run Adunata](README.md#run-adunata) describes, with the ports from the files the plugin wrote. Without the plugin, a job's worktree shares the services of the main checkout, so an agent starts no services there and judges pages from the code.

## Pull requests

CI runs the checks up to `integration` on every push to a pull request that changes a file that a build or a test of server or client reads. Pull requests that are ready for review and pushes to `main` also run the jobs that take much longer. The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) says what each level of tests proves. [Continuous integration](docs/maintenance/ci.md) describes the jobs.

- The factory verifies its own pull requests. Its gate runs the checks up to integration. Before the push its review runs the skill `code-review` of Claude Code, and its routed reviewers check the change against the OpenSpec change and the capability `user-interface`. A blocking comment sends the job back to the builder. A script then publishes the branch. Once CI and the review bots have raised nothing that blocks, each comment of the last local review and each thread of the last remote review that does not block and is no praise gets a reply from the builder, which may name an issue. A script posts the replies on the threads and resolves them. A script then merges the pull request, unless it changes a path of `human_paths` in `factory/config.json`. Such a pull request waits for a person. A failing check, a blocking comment of Claude, a comment without a label and the remarks of a review bot outside a thread still send it back to the builder.
- A person reviews only the pull requests that the factory labels `factory:needs-human`. Merging one approves it. A person who approves one in the chat lets the factory merge it through its script, which settles the comments and threads without a reply first.
- A pull request stays a draft until its change has passed every local check. Readiness starts the long jobs and the review bots.
- Work done by hand gets a code review of the whole branch with the review command of the agent and `factory/checks.sh` before its pull request goes ready.
- Before each push, run `factory/checks.sh` in the root of the checkout. With Nix it builds the target `integration`. Without Nix it runs the checks of that target that need no Nix one by one, with the services running. Never push a state that fails them.
- Push once per round of feedback. Collect every remark of a review, decide about each and then push. Fix a remark that blocks. In work done by hand, a remark that does not block gets a fix only when the fix is small and adds no new mechanism. Otherwise it gets a short reply with the reason and no issue. A builder of the factory decides about such a remark as `.claude/agents/builder.md` says.
- After a review, add the fixes as new commits. The review workflow then reads only what changed since its last review, lowers its level with each review and skips a small push. A push that rewrites the history costs a review of the whole pull request at the highest level, because the commit that the workflow reviewed is no longer part of the branch.
- Before a push that answers a review, review the changes since the last push with the review command of the agent and fix what it finds. A fix that adds code is new code, and the review bots read it again.
- The review workflow in `.github/workflows/review.yaml` lets Claude review every pull request once it is ready for review. After a later push it reviews only what changed since its last review, once those changes add and remove more than 20 lines. It reviews a pull request of the factory only once, because the factory reviews every round before the push. It comments on the changed lines. [Continuous integration](docs/maintenance/ci.md#workflow-review) lists the pull requests it skips. CodeRabbit reviews a pull request once, when it first is ready for review, as long as its free limit allows and the exceptions of the next point do not apply. The review workflow and CodeRabbit are the review bots. A remark that does not hold up against the code is worth a short reply rather than a change.
- A pull request that changes at most 100 files gets the review of CodeRabbit as a second reader, unless `.coderabbit.yaml` excludes its title, as it does for the archive of OpenSpec changes, or its description holds the line `@coderabbitai ignore`. The factory writes that line for a job of low risk, as the skill `factory` says. CodeRabbit counts the files that `.coderabbit.yaml` does not exclude and skips a pull request above that number. Such a pull request then has one review bot less, and a finding that a second reader would have caught reaches `main`. Work that grows past 100 files gains that review back as two or more pull requests that each pass the checks, for example the plan under `openspec/changes/` first and the code after it, or one group of tasks after the other.
- An approval covers the commit the reviewer saw. A push after it needs a new review, so mention in the pull request what changed and why.
- Dependabot opens its pull requests ready for review without the local checks above. Such a pull request may fail its checks, for example after an update of `flake.lock`. A maintainer then pushes the fix to its branch.

## Tests

The [testing concept](docs/arc42/08-cross-cutting-concepts.md#testing) says what each level of tests proves. These rules hold at every level.

- Every test needs a reason a reviewer can see in seconds. Valid reasons: a regression of a real bug, a rule with edge cases that is easy to get wrong, or a contract other code relies on. Getters, delegation, framework behavior and wiring are not reasons. Drop a test you are writing if its name does not say what breaks without it, or if its setup hides what it checks. Existing tests stay unless the developer agrees to remove them. Coverage is an anti-goal. A test written to raise it costs maintenance and proves nothing.
- A change tests more than the happy path. The refusals and the edges are where a later change breaks a rule unnoticed.
- A bug fix normally comes with at least one regression test that fails without the fix. Without it nobody knows whether the fix works or whether the bug returns.
- A test that is meant to fail fails on an assertion. A failure by timeout is slow and says nothing about what broke.
- A test waits for a state and not for a time. It decides its result without a timer, a delay or a timeout, because such a test is slow when it passes and fails under load, and then nobody trusts a red build. Three cases have no other way. A state without a signal is polled through one shared helper. `database::testing::until_requests_wait` does that for a request that waits for a lock in PostgreSQL and `client/e2e/mailpit.ts` for a mail that arrives in Mailpit. A test that proves that a request does not wait sets an upper limit for it. A test that needs a request in flight, such as `stop_during_a_request` in `server/src/serving.rs`, waits a short time for it and sets an upper limit for what follows.
- The end-to-end tests run with reduced motion, which `client/playwright.config.ts` sets for all of them. So no test waits for an animation or fails in the middle of one. A test of an animation turns motion on for itself.

## Code style

- Every file follows `.editorconfig`.
- Code holds no comments. `python3 dev/comments.py` fails when a file holds more comment lines than `dev/comments-baseline.json` allows. The skill `delete-comment` says what counts and where a fact goes instead.
- Every dependency of server, client and product site, including fonts, icons and tools for build and test, has a license approved by the OSI. A package that only tools for build and test use may have another license if [`client/license-exceptions.json`](client/license-exceptions.json) or, for the site, [`site/license-exceptions.json`](site/license-exceptions.json) names it with a reason. Adunata meets the conditions of each license, such as shipping a notice or license text with the artifacts that contain the dependency. The commit that adds a dependency names its license.

### Rust

Rust code stays plain, so that it is easy to read and to change.

- Write no macros of your own. Derive macros from dependencies are fine.
- Prefer owned data. Clone a value rather than add a lifetime parameter to a struct or an enum.
- Every new dependency needs a reason. The commit that adds it says what the dependency does and why the project cannot do without it.
- Keep a string literal on one line. A backslash continuation keeps its leading spaces, which breaks the indentation rule of `.editorconfig`.
- The server consists of bounded contexts, each with the rings domain, application and adapters, as the [building block view](docs/arc42/05-building-block-view.md#white-box-server) and the [concept](docs/arc42/08-cross-cutting-concepts.md#structure-of-a-context) describe. A crate of the domain or of the application depends on no crate of another context and on no library for HTTP, the database or mail. Only an adapter crate crosses the border of a context. `dev/structure.py` checks these borders and names the way that works when a change breaks one, so a fix takes one round instead of a review. What the HTTP adapters of several contexts share, such as the field error, lives in the crate `web`, which only adapter crates and the binary use. A type near HTTP in the kernel or in a domain would make every context change with the web framework.

### TypeScript and React

- The capability `user-interface` in [`openspec/specs/user-interface/spec.md`](openspec/specs/user-interface/spec.md) holds the rules for colour, type, edges, widths and spacing of every page.
- Each route has its own folder under `client/src/routes/`. Code that only one route and the routes below it use sits next to it in a folder or file with the prefix `-`. Code that belongs to one bounded context and that routes of two parts of the tree share lives in the domain module of that context, together with the other parts of its flow. The domain modules are `client/src/access/`, `client/src/participation/`, `client/src/planning/` and `client/src/roster/`. Code that belongs to no single context lives in `client/src/components/`, `client/src/hooks/`, `client/src/lib/` or `client/src/l10n/`. The frame around every page lives in `client/src/app/`. The [white box of the client](docs/arc42/05-building-block-view.md#white-box-client) gives the levels and the reasons. The lint rule `structure/imports` in `client/scripts/structure.mjs` fails on an import from a lower level to a higher one and on an import of a file with the prefix `-` from outside its route. Each failure names the way that works, so a fix takes one round instead of a review.
- Use what TanStack Router offers before writing a component for it. Layout routes wrap pages, `beforeLoad` guards them and loaders redirect with `redirect`.
- Build every control from a shadcn component. If one is missing, add it with the command line tool of shadcn instead of styling a native element.
- A file holds one component. Props and other object shapes are a `type`, never an `interface`, unless a library demands one.
- `pnpm run build` and `pnpm run lint` finish without a warning. Fix a warning instead of raising a limit or silencing a rule.

## Language

- Code, comments, commit messages, specs, agent files, documentation and domain terms are English.
- The pages of the product site are German and use the words of the people they address.
- A spec quotes an interface text in English, as the English catalog holds it. It may add the German translation after it, as in `"Save & add another", in German "Speichern & Weiter"`, and never quotes a German text alone.

## Documentation

- Documentation describes the current state and, where planned, the target state. It never describes the past.
- Documentation is not a changelog. Git records changes. Specs and plans are exempt, because they capture a target state at a point in time. Architecture decision records are exempt too, because they keep superseded decisions next to the ones that replace them.
- Each fact has one home. Documentation links to it instead of copying it. Links are relative and must resolve. `python3 dev/markdown_links.py` checks them. The skill `markdown-links` says how to repair one.
- Documentation, issues and pull requests name no maintainer or contributor.
- Architecture documentation lives in `docs/arc42/` and follows the skill `arc42`. It holds concepts. Commands, jobs of CI and values of settings live in the guides it links to.
- Markdown has no hard line breaks. A paragraph is one line. Tables use minimal padding (`|-|-|`).

## Local setup

Tracked files hold nothing specific to one machine or person. Absolute paths, user-scope skills and personal preferences go in a gitignored local file such as `CLAUDE.local.md`. The file `.worktreeinclude` copies it into new worktrees.
