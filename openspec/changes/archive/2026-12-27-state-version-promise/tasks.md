# Tasks

## 1. Start that needs an action

- [x] 1.1 Log one warning for each variable that starts with `ADNT_` and that Adunata does not read, in every command, as `design.md` describes. Derive the known names from the list of settings. Add tests for a removed setting, a misspelled variable, `ADNT_CONFIG_FILE`, the variable of a secret file, a variable without the prefix and the value that never appears in the log. Verify that the tests pass and that each scenario of the requirement "Unknown variable with the prefix of Adunata" has one.
- [x] 1.2 Check the settings of the mail server before `serve` connects to the database. Add an integration test that starts with a pending migration and, in turn, an unknown key in the configuration file, a missing required setting and unusable settings of the mail server, and that expects status 78 and an unchanged table of applied migrations. Verify that the test fails before the move for the mail server and passes after it.
  No setting can make the mail client of this release fail, so no test fails without the move. The mail case uses a refused value of `ADNT_SMTP_ENCRYPTION`.
- [x] 1.3 Describe the warning in the section about the configuration file of `docs/operating/configuration.md`, next to the refusal of an unknown key. Verify the text against the requirement and with `python3 dev/markdown_links.py`, which prints nothing.

## 2. Configuration reference checked against the binary

- [x] 2.1 Add a test of the server, in a module named `integration`, that reads the table under `## Settings` of `docs/operating/configuration.md` and compares its rows with `setting_keys`, the variable of each key, `default_of` and the settings that an empty environment reports as missing, as `design.md` describes. Verify that it passes on the current table and that it fails and names the setting when a row is removed, when a row is added, when a default is changed and when a required row says `no`.
- [x] 2.2 Hand the path of the file to the integration tests in `flake.nix` through a variable, as `ADUNATA_OPENAPI_DOCUMENT` does for the API document, and let the test fall back to the path relative to the manifest. Verify with `factory/checks.sh` that the test runs in the Nix build and passes, and with `cargo test` that it passes without the variable.
- [x] 2.3 Add `docs/operating/configuration.md` to `exceptionsWithBuild` in `.github/scripts/ci-paths.mjs`, add a case to `.github/scripts/plan-ci.test.mjs` and name the file next to `docs/operating/installation.md` in `docs/maintenance/ci.md` and in the sentence of `AGENTS.md` about pull requests that run only a few checks. Verify that `node --test .github/scripts/*.test.mjs` passes.
- [x] 2.4 Name the test in the section of `CONTRIBUTING.md` about settings, so that a contributor who adds a setting knows why the build fails. Verify with `python3 dev/markdown_links.py` that it prints nothing.

## 3. Checks of a release against earlier releases

- [x] 3.1 Add the comparison of settings to `.github/scripts/release-predecessor.mjs` as a command of its own and as a part of `raise`, with the outcomes of the table in `design.md` and a warning as an annotation of the workflow. Add tests to `.github/scripts/release-predecessor.test.mjs` for a removed row, a changed table, key, variable and default, each row of the table about the column "Required", a reworded meaning, a setting that an earlier patch release added and this one removes, a side without rows, a side without one of the columns, a pipe in the meaning, a minor release and a patch release whose first release has no tag. Verify that the tests pass and that each refusal names the setting.
- [x] 3.2 Add the comparison of released migrations for every release to the same script and to `raise`, as `design.md` describes, with tests for a changed migration, a deleted one, an added one in a minor release, an added one in a patch release and a first stable release. Verify that the tests pass and that each refusal names the migration.
- [x] 3.3 Add steps to the job `check` of `.github/workflows/release.yaml` that run both comparisons after the existing one for migrations. Verify with zizmor through `factory/checks.sh` and by reading the workflow that each step gets the version and the commit like its neighbour.
- [x] 3.4 Describe both checks in `docs/maintenance/releases.md` next to the one for migrations, with the command that names what stands against a patch release, and add them to the list of reasons for which the workflow stops. Verify that the command runs as written against `origin/main`.

## 4. What forces a minor release

- [x] 4.1 Rewrite "Choose the version" in `docs/maintenance/releases.md` so that it gives the form `YEAR.MINOR.PATCH`, the rule for the year with the cases of a version that was never released and of a stable release after a pre-release of the year before, the table of what forces a minor release, the rule that a minor release removes only what an earlier one deprecated with the question for the maintainer, the five questions that no check answers and the advice to run the checks for the next patch version against `main` before an urgent fix, as `design.md` lists them. Replace the example versions of the guide by versions of the new form. Verify with `python3 dev/markdown_links.py` that it prints nothing.
- [x] 4.2 Say in "Publish a release" of the same guide that the first release of the project is the pre-release `2027.0.0-rc.1` and why. Verify that the text names what the trial run leaves untested.
- [x] 4.3 Replace the example versions in `CONTRIBUTING.md` that explain migrations that wait by versions of the new form where the text speaks of this project, and keep the case of a higher first part. Verify that `python3 dev/test_next_schema.py` still passes and that the text matches its cases.

## 5. Release notes name what needs action

- [x] 5.1 Add a step to the job `check` of `.github/workflows/release.yaml` that reads the type and the message of the tag from the API of GitHub and refuses a minor release, also a pre-release, whose tag is not annotated or whose message is empty, with a message that shows the command for an annotated tag. Let a trial run without a tag print a reminder. Pass the text on as a file or a variable of the environment and never inside a `run` line. Verify with a run of the workflow in a fork that an annotated tag passes, that a signed tag passes, that a lightweight tag and an annotated tag with an empty message are refused and that a lightweight tag of a patch release passes.
  Verified with a throwaway repository and a stub of `gh` only. The run of the workflow waits for `2027.0.0-rc.1`.
- [x] 5.2 Let `.github/scripts/release-create-draft.sh` write the heading "Before you update" and the message of the tag into a file of notes for a minor release and pass no notes of its own for a patch release. Let it delete a draft of an earlier attempt and create the release again. Verify with the same fork that the notes of a minor release start with the heading and the message, that they hold no signature, that the notes of a patch release hold only the generated part and that a second tag with another text replaces the notes of a draft.
  Verified with a throwaway repository and a stub of `gh` only. The run of the workflow waits for `2027.0.0-rc.1`.
- [x] 5.3 Change the step "Tag the commit" in `docs/maintenance/releases.md` to an annotated tag whose message is the body of "Before you update". Say what the section holds, which is every action and every deprecation with the release from which it is gone, that the workflow writes the heading, that a message with lines that start with `#` needs `--cleanup=whitespace` and that a patch release needs no message. Verify that the documented command creates a tag for which `git cat-file -t` prints `tag`.

## 6. Guides for operators

- [x] 6.1 Add to the section about updates in `docs/operating/installation.md` what a version promises, as the requirement "Documented meaning of a version" lists it, with the deprecation before a removal and with what the tag `latest` follows. Verify each scenario of that requirement against the text.
- [x] 6.2 Replace the advice of that section to compare the settings before every update by the advice to read "Before you update" of each minor release that the update reaches or skips, and say that an update may skip releases. Verify against the requirements "Documented update steps" and "Update across several releases".
- [x] 6.3 Add to "Return to an older release" how far a return reaches after an update across several minor releases, with the link to backup and restore, and write "year" where the text says "major version". Keep the statement that an update needs no backup. Verify against the requirements "Documented return by one minor release" and "Update without a backup".
- [x] 6.4 Replace the versions that explain the return in that section, such as `2.2.1`, `2.1.0` and `3.0.0`, by versions of the new form. Leave the example tags `v0.1.0` and `v0.2.0` to the change `raise-version-in-one-step`. Verify with `python3 dev/markdown_links.py` that it prints nothing.

## 7. Rules for contributors and architecture documentation

- [x] 7.1 Add the two rules for an update across several releases to the section about migrations in `CONTRIBUTING.md`, and say that a migration that changes rows gets a case in the tests that migrate a seeded database. Verify that the text names both rules and the tests and links the architecture documentation for the reason.
- [x] 7.2 Add the section "Versions" to `docs/arc42/08-cross-cutting-concepts.md`, the two rules with their rejected alternatives to "Persistence and migrations" and the warning and the order of the checks at the start to "Configuration", as the table in `design.md` says and as the skill `arc42` describes. Verify that the sections hold concepts and link the guides for commands and lists.
- [x] 7.3 Add the three scenarios to `docs/arc42/10-quality-requirements.md` and the two terms to `docs/arc42/12-glossary.md`. Verify with `python3 dev/markdown_links.py` that it prints nothing.

## 8. Integration

- [x] 8.1 Run `factory/checks.sh` in the root of the checkout and verify that it passes.
- [x] 8.2 Run `openspec validate state-version-promise --strict` and verify that it passes.
