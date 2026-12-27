# Design

## Context

See `proposal.md` for the motivation.

- Releases are tags on commits of `main`. A patch release therefore holds everything that `main` gained since the release before it. [Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) rejects release branches for patches.
- `.github/scripts/release-predecessor.mjs` compares `server/migrations/*` of a patch release with the tag of the first release of its minor version. It checks nothing for a release with the patch version 0. The workflow `release` calls it for a tag, and the workflow `CI` calls it for a pull request that raises the version.
- The table under `## Settings` in `docs/operating/configuration.md` names table, key, variable, required and default of each setting. `server/src/configuration.rs` holds the same facts in `SETTINGS`, in `default_of` and in the problems it reports for an empty environment. No check compares the two. `dev/test_nixos_module.py` compares the table with the options of the NixOS module.
- Adunata refuses to start with a table or key in the configuration file that it does not know and names it. It ignores a variable `ADNT_*` that it does not know. The NixOS module and the container examples set variables.
- `serve` checks most settings before it connects to the database. It builds the delivery from the settings of the mail server after the migrations and exits with status 78 there if they are unusable.
- The source that Nix hands to the tests of the server has the root `server/`. The integration tests get `client/openapi.json` through the variable `ADUNATA_OPENAPI_DOCUMENT`.
- A pull request that changes only files under `docs/` runs no test of the server. `.github/scripts/ci-paths.mjs` excepts `docs/operating/installation.md`.
- The binary embeds its migrations and applies the pending ones in the order of their numbers, together or not at all, in one transaction. The architecture documentation says that a released migration never changes, and the start refuses an applied migration whose content differs. No check of a release compares the migrations with those of an earlier release. No rule says that a release must not convert stored data in its code.
- `.github/scripts/release-create-draft.sh` creates the release with `--generate-notes` and the job publishes it in the same run. Nobody can add text before the release is public. If a draft exists, the script only uploads files.
- The Compose file of the installation guide runs the image with the tag `latest`.
- The capability `service-operation` already requires the same migrations in every patch release, the return by one minor release and an update across several minor releases that applies every pending migration.

## Goals / Non-Goals

**Goals:**

- One rule that an operator can read in a sentence. A patch release needs no action.
- An instance that follows `latest` hears of a removal one minor release before it happens, and a start that still needs an action keeps the database for the earlier release.
- A check for each part of the rule that a machine can read from two commits.
- A short list of questions for the parts that need a person.

**Non-Goals:**

- No tool and no workflow chooses the version. A maintainer does.
- No labels on pull requests and no changelog fragments.
- No snapshot of the commands and no comparison of the options of the NixOS module between releases. The list of questions covers them until a mistake shows that a check pays off.
- No code for deprecations in this change. Nothing is deprecated today. The change that deprecates the first setting adds the code that keeps the old name working and warns, together with its requirement.
- No tag of the image per minor version.
- No release branches and no fixes for older releases.
- The files that hold the version and the script that raises them. They belong to the change `raise-version-in-one-step`.

## Decisions

### A patch release keeps what exists and may add

A minor release is a release with the patch version 0. A patch release removes and changes nothing that an operator set up. It may add an optional setting, a command, a flag, a page or a feature. A minor release may do anything and names the action in its notes.

|Part of the instance|Forces a minor release|Checked by|
|-|-|-|
|Schema|A migration that the release would run|`release-predecessor.mjs`, exists|
|Settings|Removed, renamed, no longer optional, changed default, new required setting|`release-predecessor.mjs`, new|
|Settings|A new setting that is required only together with another one|`release-predecessor.mjs` warns, the maintainer judges|
|Settings|A value that the release no longer accepts, a changed meaning|Question for the maintainer|
|Options of the NixOS module|Removed, renamed, changed default|Question for the maintainer|
|Commands and flags|Removed, renamed, changed exit status|Question for the maintainer|
|Links in mails|A link of an earlier release that no longer leads to its page|Question for the maintainer|
|Image, archive and host|Another port or user of the image, a newer glibc or PostgreSQL, another name of an asset, another path of the health endpoint, a variable outside the table of settings|Question for the maintainer|
|Features, dependencies, fixes|Nothing|None|

Alternatives:

- Only fixes in a patch release. Rejected, because one merged feature on `main` would block every later patch release, and an urgent fix would then need a release branch.
- The same settings in both directions, so that a new optional setting forces a minor release. Rejected, because the update itself needs no action. Only an operator who sets the new setting and then returns has to remove it, and the refused start names the key. A minor release costs a pull request for `nix/previous-release.json` and moves the window for a return.
- Only the schema, as today. Rejected, because a patch release could then remove a setting and stop the start of an instance.

Documented in a new section "Versions" of [cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md), because the rule spans the schema, the configuration, the commands and mail. It needs no record. [ADR 0021](../../../../docs/decisions/0021-published-artifacts-their-tags-and-the-project-version.md) names where the version lives and which tag publishes what, and this decision changes neither.

### What a minor release removes was deprecated before

A removal takes the steps of an expand and a contract migration.

|Step|Migration|Setting, option, command or link|
|-|-|-|
|Expand|The new shape comes, the old one stays|A minor release deprecates the old one and brings what replaces it|
|In between|Both shapes work for one minor version|The old one works as before, and the release notes name the release from which it is gone|
|Contract|The next minor release removes the old shape|A later minor release removes the old one|

The rule covers settings, options of the NixOS module, commands with their flags and links in mails. The earliest removal is the minor release after the one that deprecates. A maintainer may wait longer.

An instance that follows `latest` then meets a removal only if it ran a whole minor version with a deprecated setting. Once code for deprecations exists, a warning at every start names the setting. Until then the release notes are the signal.

No check holds the rule, because no file marks a deprecation yet. `docs/maintenance/releases.md` asks the maintainer before each minor release whether everything that it removes was deprecated in an earlier one.

Alternatives:

- Remove in any minor release with a note. Rejected, because an instance that follows `latest` would learn of the removal from a refused start.
- Build the code for deprecated settings now, with an empty list. Rejected, because no setting is deprecated and the first real case will show what the code has to do, for example for a setting that splits into two.
- Never remove anything. Rejected, because every old name would stay in the code and in the guide for good.

Documented in the section "Versions" of the cross-cutting concepts. It needs no record, for the reason above.

### The year as first part

The version is `YEAR.MINOR.PATCH`. The first minor release that a maintainer raises in a year takes that year as first part and the minor version 0. If that version is never released, the next raise takes the next minor version of the same year. A patch release keeps the year of its minor version, also in January. A stable release keeps the version of its pre-release, also when it appears in the next year, because what was tested is what ships. The first part carries no promise, so nobody has to judge when a major version is due. The form stays valid for Cargo and npm.

The existing rules treat a higher first part as one minor step. The return by one minor release and the migrations that wait need no change.

Alternative: a major version as Semantic Versioning defines it. Rejected, because Adunata offers no interface to other services, and someone would have to decide for each release whether a major version is due.

Documented in the section "Versions" of the cross-cutting concepts. It needs no record, for the reason above.

### A start that needs an action stops before the database changes

An instance may follow `latest` or a flake input without a tag, so a minor release can arrive unread. Such a start either runs or exits before it applies a migration. The earlier release then starts on the same database, whatever its distance to the new one.

`serve` already checks the environment and the configuration file before it connects. The check of the settings of the mail server moves in front of the migrations. A test starts a release with a pending migration and an unusable setting of each kind and expects status 78 and an unchanged table of applied migrations.

A setting in the database can only be read after the migrations. A release that accepts fewer values for such a setting repairs the stored value in a migration, which the rule below about conversions already demands.

A release that needs something other than a setting, such as a newer PostgreSQL, has no check at the start. The section "Before you update" stays the only signal there, and the risk stands below.

Alternatives:

- Rely on the deprecation alone and let a late check stay after the migrations. Rejected, because the move of one check is cheap and an operator who missed a whole minor version of notes still keeps a database that the earlier release starts on.
- Only a text in the guide that warns about `latest`. Rejected, because an instance that updates by itself would then stop on a migrated database.

Documented in the section [Configuration](../../../../docs/arc42/08-cross-cutting-concepts.md#configuration) of the cross-cutting concepts, which holds when Adunata reads and checks its settings. It needs no record.

### An unknown variable gets a warning

Every command logs one warning for each variable that starts with `ADNT_` and that it does not read, and names the variable without its value. The known names are the variables of the settings, of the secret files and `ADNT_CONFIG_FILE`. The code derives them from the same list as the settings, so a new setting needs no second entry.

Alternatives:

- Refuse to start, as for the configuration file. Rejected, because a return to an earlier patch release would then need the removal of every newer variable, also on NixOS, where the module sets them.
- Document that only the file is checked. Rejected, because a renamed setting for a retention period would then change when personal data is deleted and no log would say so.

Documented in the section [Configuration](../../../../docs/arc42/08-cross-cutting-concepts.md#configuration) of the cross-cutting concepts. It needs no record.

### The comparison of settings reads the configuration reference

`release-predecessor.mjs` gains a comparison of the rows under `## Settings` of `docs/operating/configuration.md` between every earlier stable release of the same minor version and the commit. It reads the table of the commit for a minor release too, so that no minor release ships a table that its patch releases cannot read. The first release of the minor version is not enough as the other side, because a patch release may add a setting and a later one must keep it. A patch release whose first release has no tag is refused, as for the migrations. The comparison finds the columns table, key, variable, required and default by their header and ignores the meaning. It fails when either side has no row or lacks a column, so a moved table never passes as a table without changes.

|Column "Required"|Outcome|
|-|-|
|An existing row changes from `no` to anything else|Refused|
|An existing row changes from a condition to `yes`|Refused|
|A new row with `yes`|Refused|
|A new row with a condition, such as "with the mail address"|Passes with a warning that names the setting|
|An existing row whose condition is reworded|Passes with a warning that names the setting|
|A new row with `no`|Passes|

A warning is an annotation of the workflow, so it shows on the run of a pull request, of a trial run and of a release. The command `raise` for pull requests runs the comparison after the one for migrations, and the workflow `release` runs it as a step of its own.

Alternative: compare the output of the binary of both commits. Rejected, because the workflow `release` builds nothing and the script would need two builds.

Alternative: parse `SETTINGS` and `default_of` from the Rust source of both commits. Rejected, because the defaults are constants that the script would have to resolve.

Alternative: refuse every new or changed condition. Rejected, because an optional feature with two settings that belong together would then force a minor release.

This is tooling for releases and needs neither a section nor a record.

### Released migrations are compared at every release

For every release, each file under `server/migrations/*` of every earlier stable release has to exist in the commit with the same content. A minor release may add files. The existing rule for patch releases stays, which also refuses an added file. The command `raise` and the workflow `release` run the comparison.

The start of an instance already refuses a changed migration. The comparison moves that refusal from the instance of an operator to the release.

This is tooling for releases and needs neither a section nor a record.

### A test ties the configuration reference to the binary

The comparison of settings is only as good as the table. A test of the server reads `docs/operating/configuration.md` and compares its rows with `setting_keys`, the variable of each key and `default_of`. It loads the configuration from an empty environment and compares the settings that are reported as missing with the rows that say `yes`. It reads a file and therefore runs with the integration tests, in a module named `integration`. The flake hands the path to these tests in a variable, as it does for the API document, and the test falls back to the path relative to the manifest outside Nix.

A row with a condition stays outside the test, because the condition is prose. The question for the maintainer covers it.

`.github/scripts/ci-paths.mjs` gains `docs/operating/configuration.md` among the exceptions that run the build. A pull request that changes only that file otherwise skips the test, and a wrong row would fail the next unrelated pull request. The cost is a full run of CI for each edit of the file.

Alternative: generate the table from the binary. Rejected, because the meaning of each setting is prose that belongs to the guide.

This is a test and needs neither a section nor a record.

### Questions for what no check reads

`docs/maintenance/releases.md` lists, under "Choose the version", what forces a minor release, the question about deprecations before a minor release and five questions that a maintainer answers before a patch release. They ask about the options of the NixOS module, the commands and their exit statuses, the links in mails, a setting whose accepted values or meaning changed and what the image, the archive and the host need. The guide also says to run the checks for the next patch version against `main` before work on an urgent fix starts, because `main` may already hold a migration or a changed setting.

Alternative: a tracked snapshot of the commands, like `client/openapi.json`. Postponed. The binary has few commands and they change seldom.

### The text of "Before you update" comes from the tag

A maintainer writes the body of the section into the message of an annotated tag.

- **Source.** Both jobs read the type of the tag object and its message from the API of GitHub and not from the checkout. The checkout of the job `publish` is sparse and shallow, and a fetch can store an annotated tag as its commit. The API gives the message without the signature of a signed tag.
- **Refusal.** The job `check` refuses a minor release, also a pre-release, whose tag is not annotated or whose message is empty. Only an annotated tag has a message of its own. For any other tag Git returns the message of the commit, which never becomes the text.
- **Heading.** `release-create-draft.sh` writes the heading "Before you update" itself, puts the message under it and passes both as a file of notes. GitHub puts the generated notes after them. The script owns the heading, because `git tag` removes every line that starts with `#` from a message. The guide says that a message with such lines needs `--cleanup=whitespace`.
- **Patch release.** Its notes hold only the generated part. A message of its tag is ignored, so a maintainer who signs every tag needs no other command.
- **Trial run.** A trial run for a tag that exists checks the text. One without a tag prints a reminder.
- **Second attempt.** The script deletes a draft of an earlier attempt and creates the release again, so the notes always come from the tag that was pushed last. A draft is not public.

The text reaches the script as a file or a variable of the environment and never through an expression inside a `run` line, because it is free text.

Alternatives:

- Edit the release after the workflow published it. Rejected, because people who follow the releases get the mail before the text exists.
- A file in the repository that the raise replaces. Rejected, because the documentation holds no changelog, and Git would keep a file whose every version describes another release.
- Publish the release as a draft and let a maintainer publish it by hand. Rejected, because the job `latest` and the workflow `site` follow the publication.

This is tooling for releases and needs neither a section nor a record.

### Two rules keep an update across several releases safe

An update that skips releases runs the same migrations in the same order as one update per release. The first difference is the code of the skipped releases. Two rules make it harmless:

- A release converts stored data only in a migration. Its code neither rewrites stored values at the start nor relies on an earlier release having rewritten them.
- A migration that a stable release holds stays in every later release with the same content. Nobody merges or deletes old migrations.

The comparison of released migrations above holds the second rule. A review holds the first one, because no check can tell a conversion from other code.

A second difference stays. An update that skips releases applies all pending migrations in one transaction, and one update per release commits in between. A check of a deferred constraint that is still pending and a `SET` of an earlier migration therefore reach the later ones. [Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations) describes both effects and what a migration does about them. The tests in `server/src/database.rs` that migrate a seeded database from an old version to the newest one in one start exercise exactly this path. A migration that changes rows gets a case there.

Alternative: a test that restores the database of each earlier release and updates it step by step and at once. Rejected, because the seeded tests above cover the update at once with data, and the step by step update is the weaker case.

Alternative: allow an update only from the previous minor release. Rejected, because an ensemble that updates once a year would need every release in between.

Documented in [Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations), with the rejected alternatives. It needs no record, because that section holds the subject.

### Only the newest release gets fixes

A fix reaches operators with the next release from `main`. That release is a minor release if `main` holds a migration or another change from the table above.

Alternative: fixes for the previous minor version. Rejected with the release branches.

Documented in the section "Versions" of the cross-cutting concepts. It needs no record.

### The tag latest stays as it is

`latest` keeps following the highest stable release, as ADR 0021 says. The guide says what that means. The deprecation before a removal gives an instance behind `latest` one minor version of notice, and the start that stops before the database changes keeps its data usable for the earlier release.

Alternative: a moving tag per minor version. Rejected, because it changes ADR 0021 and the release workflow for a need that a version tag already meets.

Alternative: a version tag in the Compose example. Rejected, because the commands of the guide would then no longer update an instance.

### The first release is a pre-release

The trial run stops before the job `publish`, so the draft, the notes and the tag of the image run for the first time at a real release. The guide for maintainers asks for `2027.0.0-rc.1` before the first stable release. A pre-release uses the real path and leaves `latest` alone. It also shows how long the generated notes are without an earlier release.

Alternative: a full run in a fork. Rejected, because it needs a registry and attestations of its own.

This is the release process and needs neither a section nor a record.

### Affected sections of the architecture documentation

|Section|Change|
|-|-|
|[Cross-cutting concepts](../../../../docs/arc42/08-cross-cutting-concepts.md)|New section "Versions" with the form of the version, the rule for patch and minor releases, the deprecation before a removal, the fixes for the newest release only and the rejected alternatives. It links the guides for the list of what forces a minor release.|
|[Persistence and migrations](../../../../docs/arc42/08-cross-cutting-concepts.md#persistence-and-migrations)|The two rules for an update across several releases with their rejected alternatives. The sentence about patch releases links the new section.|
|[Configuration](../../../../docs/arc42/08-cross-cutting-concepts.md#configuration)|The warning for an unknown variable and the rule that a start refuses a setting before it changes the database, each with its rejected alternatives.|
|[Quality requirements](../../../../docs/arc42/10-quality-requirements.md)|A scenario for an update that skips releases, one for a patch release that needs no action and one for a start that needs an action, each with its check.|
|[Glossary](../../../../docs/arc42/12-glossary.md)|The terms "Minor release" and "Patch release".|

## Risks / Trade-offs

- A patch release can bring a visible feature, which readers used to Semantic Versioning do not expect. The guide for operators says so in the section about updates.
- A tool that updates by itself may treat a higher minor version as compatible. The guide warns about it.
- The deprecation before a removal rests on a question for the maintainer and on the release notes until the first deprecation brings its code. A removal without a deprecation can slip through.
- A warning in the log is easy to miss. A renamed variable then falls back to its default. The section "Before you update" names it, and the warning repeats at every start.
- A minor release that needs something other than a setting cannot stop at the start. An instance that follows `latest` then runs or fails after the migrations. The questions for the maintainer and "Before you update" are the only guards.
- The comparison of settings trusts the conditions in the column "Required", which no test ties to the code. A wrong condition lets a new requirement into a patch release. The warning and the question for the maintainer are the guards.
- A conversion of data in the code of a release would break an update that skips it, and only a review finds it. The rule stands in `CONTRIBUTING.md` and in the architecture documentation.
- A message of an annotated tag cannot change after the push without a new tag. Before the release is public, the maintainer deletes the tag and pushes it again. Afterwards the maintainer edits the release by hand.
- A missing text shows only after the push of the tag, because a trial run without a tag has none to read. Nothing is published then.
- A fix for a vulnerability can force an operator through a release that needs an action. The project accepts that as the price of releases from `main`.

## Migration Plan

No release exists, so nothing has to move. This change merges before the change `raise-version-in-one-step`, whose script runs the comparisons of this change and whose guide links the rule for the year.
