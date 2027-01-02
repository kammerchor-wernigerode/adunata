# Continuous integration

The workflows live in [`.github/workflows/`](../../.github/workflows/). A workflow shows what runs, when and in which order. The workflows `CI`, `publish`, `release`, `advisories` and `patch-release-due` keep their longer procedures in [`.github/scripts/`](../../.github/scripts/).

|Workflow|Starts|Result|
|-|-|-|
|[`CI`](#workflow-ci)|Pull request, push to `main`, by hand|The check `Verdict` and, for server or client, a release archive and an image|
|[`review`](#workflow-review)|Pull request|Comments of Claude|
|[`publish`](#workflow-publish)|After `CI` on `main`|The image of the commit and the tag `nightly`|
|[`release`](releases.md)|Tag `v*`|A release on GitHub, the image of the version, the tag of its minor version and the tag `latest`|
|[`site`](#workflow-site)|Push to `main` that changes the product site, after `release` for a tag|The product site on GitHub Pages|
|[`client-dependencies`](#workflow-client-dependencies)|Pull request that changes the lock file of the client|The hash of the client dependencies for Dependabot|
|[`advisories`](#workflow-advisories)|Daily, pull request that changes a lock file|A failure for advisories of crates, for severe ones of npm packages and for obsolete overrides and exclusions from the release age|
|[`patch-release-due`](#workflow-patch-release-due)|Daily, by hand|A failure when a patch release is due, or the next pre-release when the newest release is a pre-release|

The [testing concept](../arc42/08-cross-cutting-concepts.md#testing) says what each level of tests proves. The [contributing guide](../../CONTRIBUTING.md#checks-before-a-push) lists the targets of the flake. [Reference values of checks](reference-values.md) says how to measure how long checks and review rounds take.

## Workflow `CI`

|Job|Runs|Does|
|-|-|-|
|`plan`|Always|Decides from changed paths which other jobs run and checks raised version against earlier releases|
|`quick-checks`|No build reads changed files|Checks documentation and configuration|
|`site`|Product site or its license check reads changed file|Builds and tests product site|
|`build`|Build or test of server or client reads changed file|Builds release archive and image. Outside pull requests it also runs every check up to `integration` and the VM test|
|`checks`|With `build` on a pull request|Runs every check up to `integration` and the VM test, spread over several machines|
|`e2e`|After `build` and without waiting for `checks`, except on drafts|Tests release archive in browser, starts image and tests update from newest release|
|`interface`|With `build` and without waiting for it|Tests interface of client in browser without server|
|`earlier-results`|No build reads files changed since previous commit that passed|Shows passed jobs of that commit on new one|
|`verdict`|Always, except in cancelled run of draft|Fails unless every planned job succeeded|

### Plan

[`plan-ci.mjs`](../../.github/scripts/plan-ci.mjs) compares the changed paths with the lists in [`ci-paths.mjs`](../../.github/scripts/ci-paths.mjs). An entry that ends with `/` stands for a folder. A path that no list names starts the full run, so a new folder is never skipped by accident. When the script cannot tell what changed, as on a new branch or a run by hand, `site`, `build` and `interface` run, on a pull request `checks` and, except on drafts, `e2e`.

A pull request counts with all its changes. After a push, the script compares only with the previous commit of the pull request when that commit is an ancestor of the new one and its check `Verdict` passed. A pull request whose base branch changed always counts whole, because the earlier run may have compared with another branch. So does a push without a changed file, so an empty commit still starts a full run again on a pull request with code. A push that changes only files that no build reads then starts only the quick checks, and one that changes `site/` also starts the job `site`. This saves the full run for code that already passed. The price is that such a push does not test the code again with the newest `main`. The run on `main` after the merge does. A push during a run cancels that run, so the next one counts all changes again and costs the full run. Pushing a change of texts after `Verdict` passed avoids that.

GitHub ties a check to its commit. So the job `earlier-results` sets a commit status for each passed job `build`, `checks`, `e2e` and `interface` of the previous commit. Its name ends with `(earlier run)`, and it links to the run that did the work. The skipped jobs stay listed next to them. The statuses only inform. `Verdict` does not wait for them, and a failure to set them fails nothing.

If a pull request raises the version, the job also runs [`release-predecessor.mjs`](../../.github/scripts/release-predecessor.mjs). It refuses a patch release with a new migration or a changed setting and every release that changes a released migration, as [Releases](releases.md#choose-the-version) describes. It also refuses an outdated `nix/previous-release.json`, see [after a stable minor release](releases.md#after-a-stable-minor-release). A version that is already on `main` could not be repaired without another raise.

|List|Holds|
|-|-|
|`pathsWithoutBuild`|Files that no build and no test of server or client reads|
|`exceptionsWithBuild`|Files inside those folders that start the full run anyway|
|`pathsOfSite`|Files that start the job `site`|

The exceptions have these reasons. The VM test runs commands from the [installation guide](../operating/installation.md). A test of the server compares the table of settings in the [configuration reference](../operating/configuration.md) with the binary. `ci.yaml` and its scripts change the build itself. The whole folder of scripts counts, also those of `release`, so nobody has to list a new script. A change to `publish.yaml` or its scripts needs an image, so that its push to `main` tries the changed workflow.

### Quick checks

The job `quick-checks` builds the target `quick` of the flake. It groups the checks that read files without a build. The target `integration` contains them too, so the full run needs no job of its own for them.

|Check|Reads of these paths|
|-|-|
|`editorconfig`|Every file|
|`markdownLinks`|Every Markdown file|
|`structure`|The building block view|
|`scriptTests`|The building block view, which the tests of `dev/structure.py` copy, and the configuration reference, which `dev/test_nixos_module.py` compares with the NixOS module|
|`workflows`|Every file in `.github/`|
|`comments`|Every script, Astro file and Nix file|
|`nixFormatting`|Every Nix file|
|`waitingMigrations`|None. It stands here because it needs no build|
|`cargoDenyVersion` and `cargoAboutVersion`|The versions that `CONTRIBUTING.md` pins|

### Build, checks and end-to-end tests

The jobs `build`, `checks` and `e2e` run for `x86_64-linux` and `aarch64-linux`, each on a native runner. A draft builds only `x86_64` without image and VM test and skips `e2e`.

The job `build` builds the release binary and the image of its architecture. It uploads the binary in a release archive and the image as artifacts of the run, each with its SBOM.

On a pull request the job `checks` runs these targets of the flake, each on a machine of its own:

|Target|Platform|Holds|
|-|-|-|
|`serverTests`|Both|The unit and integration tests of the server on every version of PostgreSQL and every schema|
|`otherChecks`|Both|Every other check of `integration`|
|`nixosVmTest`|`x86_64`|The VM test|

The flake derives `otherChecks` from the checks of `integration`, so a new check runs in one of the first two without a change of the workflow. The checks are spread because they slow each other down on one machine. The price is that most of these jobs compile the server again. A run also holds up to eight machines at a time, and one more when the job `site` runs. GitHub gives the organization 20, so a job may wait when three runs or more overlap. `plan-ci.mjs` names the targets.

On a push to `main` and in a run by hand the job `build` runs the target `integration` and the VM test too, in one call and in one Nix store, and `checks` is skipped. Nobody waits for the run on `main` before a merge, and a single job can save the whole store for the runs after it. The VM test there checks the bytes that the job uploads. On a pull request it checks a build of its own from the same sources. No pull request tries this single call, so start the workflow by hand on the branch after a change of the jobs.

The arm64 runner has no KVM, so the NixOS module and the example unit stay untested on `aarch64`.

The target `serverTests` runs the integration tests of the server with two versions of PostgreSQL. The check `serverIntegrationTests` uses the version of the development environment. The check `oldestPostgresqlTests` uses the oldest one that the [installation guide](../operating/installation.md#postgresql) names as supported. Both use the same compiled tests.

It also runs them on [the schema of a newer release](../../CONTRIBUTING.md#tests-on-the-schema-of-a-newer-release). The check `previousReleaseTests` compiles the previous release from its commit on GitHub. The cache keeps the result, so it compiles again only after a change of `nix/previous-release.json`.

The job `e2e` runs the end-to-end tests on both architectures against the uploaded archive. It then starts the uploaded image against PostgreSQL until `adunata healthcheck` succeeds inside the container. On `aarch64` this start and the test of the update are the only tests of the image.

The job then tests the update from the newest release, as [`patch-release-due`](#workflow-patch-release-due) defines it, with [`test-update.mjs`](../../.github/scripts/test-update.mjs). The script starts the published image of that release on an empty database and writes a member, a section, a project, a gathering and a response through the API. It then starts the uploaded image on the same database and compares the data. If the migrated schema still supports the release, the script also starts the release again and after it the uploaded image. The script sends the same requests to both images. A change to one of these requests in the API therefore needs a script that handles both forms until a release holds the new one. Before the first stable release, the job also fails for a change to a migration that the newest pre-release holds, because the image then refuses the database of that pre-release. The [contributing guide](../../CONTRIBUTING.md#test-of-the-update) says how to run the script.

The job `e2e` installs Chromium without system packages, because the runner already holds the libraries that Chromium needs. So no source of system packages can fail the job. When a new image of the runner lacks a library, Playwright names it. The job pulls the images of the services in a step of its own, which tries again when Docker Hub refuses or fails.

The job `interface` runs the [tests of the interface](../../CONTRIBUTING.md#tests-of-the-interface). They need no release archive, so the job starts at once, also on drafts. It runs on `x86_64` only, because the client consists of the same files on both architectures.

### Cache of the Nix store

A push to `main` saves the Nix store in the cache of GitHub. Every run starts from the newest saved store. A later run builds and tests only what its change affects, and a check whose inputs stayed the same does not run again. The server embeds the client, so a change to the client builds and tests the server again. The dependencies of the server compile without the client, so such a change keeps them cached. `clientTestFiles` in `nix/client.nix` names the files that only tests of the client read. A change to them runs the checks of the client, the end-to-end tests and the tests of the interface and leaves the server alone. The build of the client in the flake fails when the client imports one of them. `pnpm run build` sees these files and passes.

Before it saves, the action deletes paths without a garbage collector root until the store is below `gc-max-store-size-linux`. [`keep-results-in-nix-cache.sh`](../../.github/scripts/keep-results-in-nix-cache.sh) therefore registers the results of this repository as garbage collector roots, such as the compiled dependencies, the server and the results of the checks. These results stay even when they alone exceed that size, so watch the sizes that the step prints. The script finds the results by the names of their derivations, so give a new expensive derivation a name that starts with `adunata` or `check-`. It also runs on pull requests, in the job for `otherChecks`, so most mistakes in it show before the merge. That job holds only part of the results, and a run by hand holds all of them.

### Product site

The job `site` builds and tests the [product site](../../CONTRIBUTING.md#product-site) without Nix. It runs `pnpm run verify` and then builds and tests the pages a second time as they look before the first stable release. It runs on drafts too. A change to a guide in `docs/operating/` does not start it, because the pages only link the guides. A renamed or deleted guide that a page links fails the next build of the site.

The workflow `publish` needs a successful run of `CI`, so a failure of `site` on `main` holds back the image of that commit. If the fault was a passing one, run the failed job again within a day, as long as CI keeps the images. A fault in the site needs a fix. A push that fixes only `site/` builds no image, so the next push that changes server or client publishes one. If the failed commit raises the version for a release, the release needs a new commit that raises it again.

### Verdict

`Verdict` is the only check that the ruleset of `main` requires, so the other jobs can change without touching the ruleset. GitHub counts a skipped job as a pass for a required check. The job therefore also runs in a cancelled run and fails there. A draft run reports it as `Verdict (draft)`, so its result cannot stand in for the full run of the same commit. A newer run that cancels the run of a draft skips it, so no failed check stays behind.

## Workflow `review`

The workflow `review` lets Claude Sonnet review a pull request that is ready for review. In a first review Claude runs the skill `code-review` of Claude Code at the level `xhigh`. That level checks the changes from six angles in one context and starts no subagents. A first review of a pull request with 635 changed lines took 5 minutes and cost as much as 1.13 USD of API usage would. Claude drops findings about code the pull request did not change and findings that a linter or formatter checks. Claude reads the earlier threads with their replies and drops a finding that a thread already raised. It posts each remaining finding as a comment on a changed line. Each comment is a [Conventional Comment](https://conventionalcomments.org/). Its first line is `<label> (<decorations>): <subject>`, and the discussion with the failure scenario follows after an empty line. The decoration `blocking` marks a finding that breaks a scenario of the OpenSpec change, behaviour that worked before or a rule of `AGENTS.md`. It posts nothing when no finding is left. The step `Report posted comments and fail without review` reports how many comments Claude posted. It warns when GitHub refused a comment. It fails when Claude did not run the skill, so the next review does not treat the unreviewed changes as reviewed.

The first review covers the whole pull request. After a later push Claude reviews only what changed since the last commit it reviewed. Changes that a merge of the base branch brings in do not count. When that commit is no longer part of the branch, for example after a force push, Claude reviews the whole pull request again. The second review runs at the level `high` and every later one at `medium`. Both levels report fewer findings with higher confidence. A review of the whole pull request runs at `xhigh` whatever the number of reviews before it. The job `Review scope` finds the earlier reviews by the step named `Claude`, so a new name for that step starts every open pull request from the first review. The job names the level in a notice. Its count holds every earlier review of the branch, also those before a review of the whole pull request and those of an earlier pull request from the same branch. The workflow names its levels itself, so a pull request cannot lower the level of its own review. The software factory lowers the level of its own reviews too, along the levels of `review.levels` in [`factory/config.json`](../../factory/config.json). A first review needs changes that add and remove more than 10 lines in total, a later one more than 20. Generated files and archived OpenSpec changes do not count. The workflow adds smaller changes to the next review that passes the limit. A pull request of the software factory gets only its first review, because the factory reviews every round before its push. A later push to a branch `factory/*` gets no review.

The check is `Review`. It passes only when Claude reviewed the changes. It fails when a review started and did not finish, as on a usage limit, an expired token, after 100 turns or after 30 minutes. It also fails when Claude did not run the skill and when the job `Review scope` did not finish, for example because GitHub did not answer a query or listed too few commits. In every other case GitHub reports it as skipped. The job `Review scope` decides that before the review starts and names the reason in a notice. It skips the review of a draft, of pull requests from forks or of bots and of the pull request that archives OpenSpec changes. It skips the review unless the author of the pull request and the author and committer of each of its commits are public members of the organization. GitHub lists at most 250 commits of a pull request, so a larger one gets no review. It skips changes below the limits above and a later push of the software factory. The action refuses to run when `review.yaml` on the branch differs from the default branch, so a pull request cannot change the review that runs on it. The job `Review scope` skips the review of a pull request that changes `review.yaml`. When the action refuses for another difference, the check fails. The software factory waits for the check. When its comments send a job back, the builder starts without waiting for the rest of `CI`. A blocking comment of Claude and a comment without a label, as CodeRabbit writes them, send the job back to the builder. Any other comment of Claude stays open on the pull request and holds up nothing.

## Workflow `publish`

The workflow `publish` runs after each successful run of `CI` for a push to `main` and publishes the image of that commit, as [Releases](releases.md) describes.

|Job|Runs|Does|
|-|-|-|
|`check`|After successful run of `CI` for push to `main`|Looks for artifacts of that run and for image of commit|
|`image`|Run holds artifacts and commit has no image|Pushes and attests images and creates index|
|`nightly`|Run holds artifacts and no earlier job failed|Moves `nightly` to newest commit on `main` that has index|

The job `image` pushes the image of each architecture first. Then it attests the build provenance and the SBOM of both images and both release archives, each by its digest. It creates the index `sha-<commit>` last. An index therefore means that all attestations of its artifacts exist. When an attestation fails, the commit gets no index and `nightly` stays where it is. A new run attests again, and a second attestation of the same digest does no harm. Run all jobs of a failed run again and not only the failed ones, so that `check` looks again for the image and the artifacts. The attestations are stored on GitHub and not in the registry. They name `publish.yaml` as their signer, and the workflow `release` and the [installation guide](../operating/installation.md) check that name. So the steps that attest stay in this file.

GitHub gives a run by `workflow_run` the head of `main` at its start, which can be newer than the commit that `CI` built. The jobs take their scripts from that commit, and the provenance names it. The annotation `org.opencontainers.image.revision` of the index names the built commit.

## Workflow `site`

The workflow `site` publishes the product site to GitHub Pages. It runs on a push to `main` that changes `site/` or the workflow itself, and after each run of the workflow `release` for a tag. It follows a failed run too, because a release can be public before a later job fails. A trial run of `release` publishes nothing, so its run of `site` skips its jobs. It has a concurrency group of its own, because it would otherwise replace a waiting publication. A maintainer can start the workflow `site` by hand. The links to the guides for operators name the commit of the latest stable release, so they describe the version that a reader installs. Before the first stable release they name `main`. The workflow passes the commit to the build in `DOCS_REVISION`. It stops before the upload when that release lacks a linked guide. So link a new guide only once a stable release holds it. When you rename a guide, leave a short file under the old name that points to the new one. Once a stable release holds the new name, change the link and remove that file. The job `build` runs `pnpm run verify`, as the job `site` of the workflow `CI` does, and uploads the built pages. The job `deploy` publishes them in the environment `github-pages`. It runs only on `main`, so a run on another branch builds and uploads without publishing. One run at a time publishes. To publish again, start a new run on `main` instead of running an old one again, because a repeated run publishes the commit it first ran for. [Repository settings](repository-settings.md) lists what GitHub Pages needs.

## Workflow `client-dependencies`

The workflow `client-dependencies` writes the hash of the client dependencies to `client/pnpm-deps.hash` on pull requests of Dependabot, so the flake can fetch them. It pushes with the token of a GitHub App, so the push starts CI on the pull request. [Dependency updates](dependency-updates.md) describes what a maintainer does with the hash.

## Workflow `advisories`

The workflow `advisories` checks `server/Cargo.lock` with `cargo deny check advisories` and `client/pnpm-lock.yaml` as well as `site/pnpm-lock.yaml` with `pnpm audit` against the advisory databases. It needs network access, so it runs outside the flake with the tools of its nixpkgs. It runs daily and on pull requests that change a lock file or its configuration. It fails on an advisory of a crate and on an advisory of a client package of severity high or critical that `client/audit-exceptions.json` does not except until a date. It also fails on every advisory of severity high or critical of a package of the site, which has no file of exceptions. Outside pull requests it also fails on an [obsolete override or exclusion from the release age](dependency-updates.md) of the client or of the site. [Dependency updates](dependency-updates.md) describes how to except an advisory.

## Workflow `patch-release-due`

The workflow `patch-release-due` checks the newest release once a day. That is the highest stable version among the published releases. Without a stable one it is the highest pre-release. Without any release the run passes and says so in its log. A finding of one check does not stop the others.

|Check|Compares or scans|Fails on|
|-|-|-|
|`Runtime`|The packages from nixpkgs in the SBOM of the released image with those in the SBOM of `nightly`, for each architecture|A package of the release that `nightly` holds in another version or not at all|
|`Crates`|`server/Cargo.lock` of the release|The same advisories as [`advisories`](#workflow-advisories)|
|`Client packages`|`client/pnpm-lock.yaml` of the release|The same advisories as `advisories`|

The lock files come from the tag of the release. The scripts, the tools and the exceptions in `server/deny.toml` and `client/audit-exceptions.json` come from `main`, so an exception added after the release holds for it too. Only pnpm follows the release, because it switches to the version that `packageManager` in `client/package.json` of the release pins. An exception that matches no advisory of the release does not fail the run, because `advisories` reports it on `main`. The workflow does not check the packages of the site or obsolete overrides.

A failed run means that a [patch release](releases.md) is due, or the next pre-release when the newest release is a pre-release. A failed run of `advisories` means that a dependency on `main` needs an update. Read the log first, because a run also fails when GitHub, a registry or an advisory database did not answer.

The checks `Crates` and `Client packages` also cover packages that only build and test use. An advisory for such a package can still concern the release, because code generators, bundlers, procedural macros and build scripts write or change code that ships. So read in the advisory what the fault does. If it can affect the shipped binary or client, a release is due. If it cannot, as with a fault that only the development server has, no release is due and an [exception](dependency-updates.md) on `main` clears the run. An exception does not work for a client package that `main` has already updated, because the exception would match nothing there and fail `advisories`. Only the next release clears such a finding.

The check `Runtime` compares versions and scans nothing. The version of a package can hold a patch suffix of nixpkgs, such as `-79` in glibc `2.44-79`, and a new suffix counts as another version. A patch that nixpkgs adds to a package without a new version stays invisible. A package that `nightly` lacks is a finding, because the comparison can no longer show a fix for it. A package that only `nightly` holds is none. The standard library of Rust is part of the binary but in neither the SBOM nor `server/Cargo.lock`, so no check notices a fix for it.
