# Releases

Every push to `main` that passes CI starts the workflow [`publish`](../../.github/workflows/publish.yaml). It publishes the image of that commit as `sha-<commit>` and moves `nightly` to the newest commit on `main` that has an image. A release promotes such a commit. The workflow [`release`](../../.github/workflows/release.yaml) builds nothing. It takes the archives, their SBOMs and the image that CI verified for the commit. Before it writes anything, it verifies that the workflow `publish` on `main` attested the build provenance and the SBOM of both archives and of the image of each architecture. [Continuous integration](ci.md#workflow-publish) describes these attestations.

|Job of `release`|Runs|Does|
|-|-|-|
|`check`|For tag and trial run|Checks commit, version, migrations, settings, text of a minor release, previous release, run of CI, attestations and checksums|
|`publish`|For tag, after `check`|Creates release as draft, tags image with version and publishes release|
|`latest`|After `publish`|Moves `latest` to highest stable release|
|`minor`|After `publish`, not for a pre-release|Moves tag of the minor version, such as `2027.0`, to highest stable release of that minor version|

A release runs the workflow and its [scripts](../../.github/scripts/) as the tagged commit holds them. A trial run takes both from the branch it starts on, so it can pass where the tag of an older commit fails.

## Choose the version

A version has the form `YEAR.MINOR.PATCH`, such as `2027.0.0`. A minor release is a release with the patch version 0. It may need an action from the operator. A patch release needs none. It may add an optional setting, a command, a flag, a page or a feature.

The first part is a year and promises nothing about compatibility:

- The first minor release that you raise in a year takes that year and the minor version 0, such as `2028.0.0`.
- If that version is never released, the next raise takes the next minor version of the same year, here `2028.1.0`.
- A patch release keeps the year of its minor version. A fix for `2027.3.0` is `2027.3.1`, also in January 2028.
- A stable release keeps the version of its pre-release, also in the next year, because what was tested is what ships. `2027.4.0-rc.1` of December becomes `2027.4.0` in January.

|Part of the instance|Forces a minor release|Checked by|
|-|-|-|
|Schema|A migration that the release would run|Workflow and checks of the pull request that raises the version|
|Settings|Removed, renamed, no longer optional, changed default, new required setting|Workflow and checks of that pull request|
|Settings|A new setting that is required only together with another one|Warning, you decide|
|Settings|A value that the release no longer accepts, a changed meaning|You|
|Options of the NixOS module|Removed, renamed, changed default|You|
|Commands and flags|Removed, renamed, changed exit status|You|
|Links in mails|A link of an earlier release no longer leads to its page|You|
|Image, archive and host|Another port or user of the image, a newer glibc that the release archive needs from the host, a newer PostgreSQL, another name of an asset, another path of the health endpoint, a variable outside the [table of settings](../operating/configuration.md#settings)|You|
|Features, dependencies, fixes|Nothing|Nobody|

A minor release removes or renames a setting, an option of the NixOS module, a command, a flag or a kind of link in mails only if an earlier minor release deprecated it. What is deprecated works as before until the release that removes it. The release notes name that release. The earliest removal is the minor release after the one that deprecates. You may wait longer. No check holds this rule, so check before each minor release that an earlier one deprecated everything that this one removes or renames.

The oldest supported version of PostgreSQL rises with the first minor release after the PostgreSQL project [ended its support](https://www.postgresql.org/support/versioning/) for that version. A patch release never raises it. The [requirements](../operating/installation.md#requirements) in the installation guide name the oldest version and the date on which its support ends. The release notes name the raise under "Before you update". Change these places in the pull request that raises the version of Adunata:

- the version and the date in these requirements
- the package of the oldest version in the list of tools in `nix/toolchain.nix` and in the check `oldestPostgresqlTests` in `nix/server.nix`
- the requirements on PostgreSQL in the capability [`service-operation`](../../openspec/specs/service-operation/spec.md), as a delta in an OpenSpec change under `openspec/changes/`. The spec itself follows when the change is archived.

No check answers the following questions. Answer them before each patch release. If one answer is yes, raise the minor version.

1. Is an option of the NixOS module removed or renamed, or does it have another default?
2. Is a command or a flag removed or renamed, or does a command exit with another status?
3. Does a link that an earlier release sent in a mail no longer lead to its page?
4. Does a setting accept fewer values, or did its meaning change?
5. Does the image, the archive or the host need something else, as the table above lists for them?

A fix of a package of the runtime in the image, such as glibc or the CA certificates, is a patch release. Open a pull request that updates `flake.lock` and raises the patch version, for example to `2027.0.1`. If `main` already holds the update, the pull request only raises the version. Nobody publishes another image under an existing version, so each version keeps one digest per architecture. A newer glibc inside the image comes with the image and needs no minor release. Only a newer glibc that the release archive needs from the host does.

The workflow [`patch-release-due`](ci.md#workflow-patch-release-due) checks the newest release every day and fails when such a patch release is due. When the newest release is a pre-release, the next pre-release is due instead. After `main` moves to a new branch of nixpkgs, most versions differ, so the workflow fails until the next release.

Before you start work on an urgent fix, run the commands below for the next patch version, because `main` may already hold a migration or a changed setting.

A patch release runs exactly the migrations of the first release of its minor version, so an operator can return to any of its patch releases. A [migration that waits](../../CONTRIBUTING.md#migrations-that-wait) does not count. This command, here for the version `2027.1.1`, names the migrations that stand against a patch release:

```sh
git fetch --tags origin main
node .github/scripts/release-predecessor.mjs migrations 2027.1.1 origin/main
```

A patch release also keeps every setting of the [configuration reference](../operating/configuration.md#settings) with its variable and default, makes none required that was optional and adds no required one. It is compared with every earlier stable release of its minor version, so a refused tag that stays hides no refusal. It can hide a warning, because warnings come from the comparison with the newest earlier tag alone. Delete a refused tag for that reason too. A minor release has to hold a table of settings that this comparison can read. A new setting that is required only together with another one, or a reworded condition passes with a warning on the run, so check that no instance has to set it now. This command names what stands against a patch release:

```sh
node .github/scripts/release-predecessor.mjs settings 2027.1.1 origin/main
```

Every release, also a minor one, keeps the migrations of every earlier stable release as they are. This command names those that changed or are missing:

```sh
node .github/scripts/release-predecessor.mjs released 2027.1.1 origin/main
```

## Publish a release

The first release of the project is the pre-release `2027.0.0-rc.1`. A trial run stops before the job `publish`, so the draft, its notes, the tag of the image and the publication run for the first time at a real release. A pre-release takes that path and leaves `latest` and the tag of its minor version alone. It also shows how long the generated notes are without an earlier release. The job `minor` runs for the first time at the first stable release.

1. On a branch with a clean work tree that holds the newest commit of `main`, run the script that raises the version with `minor`, `patch` or a version:

    ```sh
    node .github/scripts/release-raise.mjs minor
    ```

    `minor` and `patch` raise the version as [Choose the version](#choose-the-version) says, and `minor` takes the year from the clock of your machine in UTC. Neither starts from a pre-release. A version such as `2027.0.0-rc.1` overrules both, so name every pre-release and the stable release after it this way. Its first part is the year of the current version, the current year or the year after it. Around the turn of the year, name the version.

    The script needs Cargo, pnpm and Python 3.11 or newer, which the development shell of the flake provides. The remote `origin` has to be the main repository and no fork, because the script compares the tags of the clone with those of `origin`. It also needs a network for the tags of `origin`, the packages of the client and a build of the client in `client/dist`, because the server embeds it. Run `pnpm install` and `pnpm run build` in `client/` first.

    The script shows the new version. Before it edits anything, it checks `HEAD` for the migrations of a patch release, its settings, the released migrations and `nix/previous-release.json`. It then raises `version` under `[workspace.package]` in `server/Cargo.toml`, updates `server/Cargo.lock` and `client/openapi.json` and regenerates the client code. It commits nothing, pushes nothing and creates no tag. If it fails while it edits, it prints the command that takes its edits back.

    Three things stay for you. If the script ends by naming a migration that waits for this release, move or rename it as [Migrations that wait](../../CONTRIBUTING.md#migrations-that-wait) describes. The edits of the script stay. For a minor release, check whether support for the oldest version of PostgreSQL has ended and raise that version then, as [Choose the version](#choose-the-version) says. For the first stable release, also remove the paragraph on schema changes from [Updates](../operating/installation.md#updates), because the product site links the guide at the commit of the release.
2. Merge the change through a pull request. Wait until CI and `publish` passed for its commit on `main`.
3. Try the release without publishing anything. Under Actions, `Release`, Run workflow, enter the tag and that merge commit. The run checks the conditions, the archives and the attestations and stops before it writes anything.
4. Tag the commit on `main` that CI ran for, which is the merge commit of the pull request, not the commit inside it. For a minor release, also a pre-release, write the body of the section "Before you update" into a file. If the release fixes a known vulnerability, add the heading `## Fixed vulnerabilities` and its text to the end of that file, as [Name fixed vulnerabilities](#name-fixed-vulnerabilities) describes. Then make the file the message of an annotated tag:

    ```sh
    git tag --annotate --cleanup=whitespace --file before-you-update.md v2027.1.0 <commit>
    git push origin v2027.1.0
    ```

    The body names every action that the update needs from an operator or says that it needs none. It also names everything that the release deprecates, what replaces it and the release from which it is gone. The workflow writes the heading and puts the generated notes after the body. Git removes lines that start with `#` from a message unless you give `--cleanup=whitespace`. Use `--sign` instead of `--annotate` to sign the tag. A patch release needs no message, so `git tag v2027.1.1 <commit>` is enough. The workflow ignores a message that it has.
5. If a patch release fixes a known vulnerability, edit its notes on GitHub right after the workflow has published it. Put the heading `## Fixed vulnerabilities` and its text above the generated notes, as [Name fixed vulnerabilities](#name-fixed-vulnerabilities) describes. The mail that GitHub sends about the release goes out before this edit.

The workflow stops with a message when the tag is not on `main`, when the tag does not equal the version of both files, when the commit does not raise the version above its first parent, when a patch release brings another migration or removes, changes or newly requires a setting, when a release changes or lacks a released migration, when `nix/previous-release.json` does not name the [first release of the newest stable minor version](#after-a-stable-minor-release), when a minor release has no text for "Before you update", when `sha-<commit>` does not exist or when CI no longer keeps the archives of the commit. It also stops when an attestation is missing or cannot be verified and when the attested SBOM of an archive or an image differs from the SBOM inside it or, for an archive, from the file next to it. The message names the artifact and the kind of attestation. If a tag is refused and you do not release its commit, delete the tag with `git push --delete origin v2027.1.0` and with `git tag --delete v2027.1.0` in each clone that has it. The checks otherwise take it for the previous release. CI keeps the archives for 30 days. After that, a new commit that raises the version is needed. If a stable version that was not released has the patch version 0, raise the minor version, because a patch release needs the tag of its first release. A commit whose artifacts have no attestations cannot become a release and needs a new commit too. A version with a pre-release part, such as `2027.1.0-rc.1`, becomes a pre-release. It leaves `latest` where it is and neither moves nor creates the tag of its minor version. A new run deletes a draft of an earlier attempt and creates it again, so the notes always come from the tag that was pushed last. [Correct a mistake](#correct-a-mistake) says how to change the text or the files of a release before and after it is public. Two runs for the same tag publish one after the other. A failed run can run again within a day, because each step accepts what an earlier attempt left and the archives between its jobs last a day. Later, run all its jobs again. For `publish`, run all jobs again within a day, because CI keeps the images for a day. [Continuous integration](ci.md#workflow-publish) says why all of them. After that, a new run stops for a commit whose image has no index. The next push to `main` that passes CI then publishes its own commit.

### Name fixed vulnerabilities

The release notes name each known vulnerability that the release fixes, in Adunata or in a dependency that ships with it. The text stands under the heading `## Fixed vulnerabilities`. A release that fixes none needs no such section.

- For a dependency, name the package and the identifier of the vulnerability, such as its RUSTSEC, GHSA or CVE number, with a link.
- For a vulnerability in Adunata, name its identifier with a link. If it has none, say in a sentence what the vulnerability allowed.

Before you tag, compare the new release with the previous one. For a stable release, that is the stable release before it, so that its notes also name what its pre-releases fixed. Operators of stable releases do not read the notes of a pre-release. The first stable release has no stable release before it, so compare it with the pre-release before it.

These dependencies ship, and each kind needs its own comparison:

- **Crates in the binary and client packages with the scope `required` in the SBOM.** Scan the SBOM of both releases with the command under [SBOM](../operating/installation.md#sbom) in the installation guide. The scanner ignores the scope, so in both scans count only findings in crates and in client packages whose name and version have the scope `required` in that SBOM. Name a finding of the previous release if it no longer counts in the new one. An update can stop short of the fixed version, and then the finding still counts. CI built the SBOM of the new release together with the archive for the commit you tag. `gh run download <run-id> --name release-x86_64-linux --dir new` downloads both into the folder `new`, apart from the files of the previous release. The ID of the run is the number at the end of its URL.
- **System packages of the image.** The scan skips them. Copy the SBOM out of the image of the previous release and out of the image `sha-<commit>`, each into a file of its own:

    ```sh
    docker create --name adunata-previous ghcr.io/kammerchor-wernigerode/adunata:<previous version>
    docker cp adunata-previous:/share/licenses/sbom.cdx.json previous.cdx.json
    docker rm adunata-previous
    docker create --name adunata-new ghcr.io/kammerchor-wernigerode/adunata:sha-<commit>
    docker cp adunata-new:/share/licenses/sbom.cdx.json new.cdx.json
    docker rm adunata-new
    ```

    The entries with `pkg:nix` are the system packages. For each one with another version, read the security advisories of its project. nixpkgs can also patch a package without a new version. So compare the revision of `nixpkgs` in `flake.lock` of both releases. If it changed, read the commits in [nixpkgs](https://github.com/NixOS/nixpkgs) between both revisions that changed the folder of a system package, also of one with the same version. Name each vulnerability that the advisories or the commits say is fixed.
- **The Rust standard library.** The SBOM does not list it. Compare its version in `licenses.txt` of both archives. If it changed, read the [advisories for the standard library](https://rustsec.org/packages/std.html) and the [advisories of Rust](https://github.com/rust-lang/rust/security/advisories).
- **The code copied from shadcn.** The SBOM does not list it either. If the release changes that code, read the [advisories of shadcn](https://github.com/shadcn-ui/ui/security/advisories).

### Correct a mistake

The repository uses [immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases). Once a release is published, GitHub locks its tag and its files. This holds only for releases that are published while the setting is on, so it has to be on before each release. As long as the release exists, nobody can move or delete the tag. Nobody can add, replace or delete a file. The title, the notes and the marks as pre-release and as latest stay editable. A draft is not locked. The workflow therefore attaches all files to a draft and publishes it afterwards.

Before the release is published, first cancel the run of `Release` for the tag or wait until it ends. Otherwise it can still tag the image or publish the release while you clean up. Then check whether the release is public, because the last two rows apply in that case.

What to do depends on where the mistake is:

|Mistake|What to do|
|-|-|
|Only in the text, before the release is published|Delete the tag and push it again with the new text. The new run replaces the draft|
|In the tagged commit, before the release is published|Delete the tag, the draft and the image of that version, fix the mistake on `main` and release a commit that raises the version again|
|Only in the title or the notes of a published release|Edit the release on GitHub|
|In the files or the tagged commit of a published release|Fix it on `main` and publish a new release with a new version|

[Publish a release](#publish-a-release) names the commands that delete a tag and push it. The draft and the image exist only if the job `publish` got that far. No later run removes them, because it works on another version. Delete the draft on the releases page of the repository. Delete the image under Packages of the organization, `adunata`, as the package version with the tag of that version, such as `2027.1.0`. The image `sha-<commit>` stays, because it is a package version of its own.

Choose the new version as [Choose the version](#choose-the-version) says. After a pre-release, take the next pre-release version, such as `2027.0.0-rc.2` after `2027.0.0-rc.1`. Keep the faulty release and its tag, and add a link to the newer release to its notes. Deleting the release does not free its version, because GitHub never accepts the same tag name again. The checks of later releases also compare with the tag.

## After a stable minor release

CI runs the tests of the previous minor release on the schema of each commit, as [Tests on the schema of a newer release](../../CONTRIBUTING.md#tests-on-the-schema-of-a-newer-release) describes. The file `nix/previous-release.json` names that release. After each stable release with the patch version 0, open a pull request that writes its tag and commit into the file. This command prints the content, here for `v2027.1.0`:

```sh
git fetch --tags origin
printf '{ "tag": "%s", "commit": "%s" }\n' v2027.1.0 "$(git rev-parse 'v2027.1.0^{commit}')"
```

The file always names the first release of the minor version, because its code is the oldest that has to work. A patch release leaves the file as it is. The command also drops the list `skippedTests` of the earlier release. Before the first stable release the file does not exist.

CI refuses a pull request that raises the version while the file names another release or another commit than the tag. The workflow `release` checks the same again. If the raise is already on `main`, for example because the tag came later, that version cannot be released any more. Set the file and raise the version to the next minor release in one pull request. A migration that would then run together with its expand migration gets a later release in its name, as [Migrations that wait](../../CONTRIBUTING.md#migrations-that-wait) describes.
