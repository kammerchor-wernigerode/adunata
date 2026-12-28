# Dependency updates

Dependabot opens pull requests once a week for the crates in `server/`, the packages in `client/` and in `site/`, the inputs of the flake, the images in `compose.yaml` and the GitHub actions, as [`.github/dependabot.yml`](../../.github/dependabot.yml) configures. Minor and patch updates come grouped. Each update waits seven days after its release. For the crates Dependabot also updates transitive ones. For npm packages it [updates only those](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference#allow--) that a `package.json` names. To move the transitive packages too, run `pnpm update` in `client/` or `site/` when you merge the weekly pull requests. Dependabot opens its pull requests ready for review, so CI runs every job that [reads the changed paths](ci.md#workflow-ci).

An update of `flake.lock` can bring new versions of Rust, pnpm, `editorconfig-checker`, `cargo-deny` or `cargo-about`. The lint checks that compare the pins for work without Nix then fail and name the version of nixpkgs. A new pnpm also changes the hash of the client dependencies, and the build names the new one. Push one commit to the Dependabot branch that sets `channel` in `server/rust-toolchain.toml`, `packageManager` and `EC_VERSION` in `client/package.json`, the hash in `client/pnpm-deps.hash` and the versions of `cargo-deny` and `cargo-about` under [Tests and lints](../../CONTRIBUTING.md#tests-and-lints) to those versions, together with fixes for new Clippy lints. Dependabot no longer rebases a branch with commits of someone else. If `main` moves before the merge, rebase the branch by hand or comment `@dependabot recreate`, which drops your commit.

Besides the revisions in `flake.lock`, Dependabot raises the branch of `nixpkgs` and the tag of `crane` in `flake.nix`. A new branch of `nixpkgs` is a new release of NixOS, so read its release notes before you merge.

Dependabot leaves out version 0.2.10 of the crate `email_address`. It accepts invisible characters before the at sign of a mail address, and mail to such an address does not arrive. A test in [`members.rs`](../../server/roster/adapters/src/members.rs) fails with that version. Remove the entry under `ignore` once the server refuses these characters itself.

Dependabot leaves out new major versions of PostgreSQL in `compose.yaml`, because a new major version cannot read the data of the old one. Raise the major version by hand, together with `postgresql_17` in `flake.nix` and the image in the [installation guide](../operating/installation.md). From version 18 on, the image expects the volume at `/var/lib/postgresql` instead of `/var/lib/postgresql/data`, so change the path in `compose.yaml` and in the guide too. The VM test runs the PostgreSQL that nixpkgs chooses by default, because an operator on NixOS gets the same. The check `oldestPostgresqlTests` stays on the oldest supported version, which rises as [Choose the version](releases.md#choose-the-version) says.

A new major version of Vite or Tailwind CSS can raise the oldest browsers that the client is built for. Compare the default of [`build.target`](https://vite.dev/config/build-options#build-target) and the [compatibility page of Tailwind CSS](https://tailwindcss.com/docs/compatibility) with the [requirements](../operating/installation.md#requirements) in the installation guide. The guide names the higher version for each browser. An update of another library in the bundle of the client can raise them too, when the library calls a newer function of the browser without a check for its presence. No check finds such a call, and the end-to-end tests run in Chromium only. Look in the release notes of the library for the browsers that it needs.

[`client/pnpm-workspace.yaml`](../../client/pnpm-workspace.yaml) lets pnpm install only releases older than seven days, also those already in `pnpm-lock.yaml`. Only the packages under `allowBuilds` may run build scripts, and pnpm fails on a new package with a build script until it gets an entry there. To take a security fix younger than seven days, add its exact version to `minimumReleaseAgeExclude`, such as `picomatch@4.0.8`, then update it. `pnpm update` also moves a package that comes in through another one, as long as the fixed version fits the range that the other package requires. A version update whose fetch fails on a young release waits instead. Comment `@dependabot recreate` once the release is old enough.

```sh
cd client
pnpm update <package>
```

If the fix lies outside that range, add the fixed version under `overrides` in `client/pnpm-workspace.yaml`.

An entry under `overrides` later holds a package on a version that the other packages no longer expect. The daily run of the workflow [`advisories`](../../.github/workflows/advisories.yaml) therefore fails once an entry of `client/` or `site/` is obsolete. On a pull request it only prints the entry. [`check-overrides.mjs`](../../client/scripts/check-overrides.mjs) decides that:

- An entry under `overrides` is obsolete if its package has no advisory in the newest versions that pnpm resolves without this entry and the obsolete ones before it. Remove the entry and run `pnpm update` and `pnpm audit`. `pnpm install` alone keeps the locked version of the other package, which can bring the vulnerable version back.
- An entry under `minimumReleaseAgeExclude` is obsolete once its release is older than seven days. Remove the reported version and run `pnpm install`. The check also reports an entry without an exact version, because it would exclude every later release too. Replace such an entry with the exact versions that are still younger than seven days, or remove it if there are none. It reports a version that the registry does not know as well.

The check compares only the names of packages. It reports an override that exists for another reason than an advisory of its own package. It misses an obsolete override as long as another version of the same package has an advisory.

To run the check by hand:

```sh
cd client
node scripts/check-overrides.mjs
cd ../site
node ../client/scripts/check-overrides.mjs
```

nixpkgs has no pnpm with the fix for [GHSA-jg5c-8mvg-5wph](https://github.com/advisories/GHSA-jg5c-8mvg-5wph) yet, so `fixedPnpm` in [`flake.nix`](../../flake.nix) takes the binaries that pnpm publishes on npm. To raise their version, set `packageManager` in `client/package.json`, run `pnpm install --lockfile-only` in `client/` and copy the version and the `integrity` of the three `@pnpm/exe` packages from `client/pnpm-lock.yaml` to `flake.nix`. Once an update of `flake.lock` brings a fixed pnpm, the flake uses that one and the check `pnpmVersion` fails until you follow its message.

The Nix build fetches the client dependencies once for `pnpm-lock.yaml` and checks them against the hash in [`client/pnpm-deps.hash`](../../client/pnpm-deps.hash). Every change of `pnpm-lock.yaml` or `pnpm-workspace.yaml` makes the build fetch the dependencies anew, which also checks the release age. If the fetched packages differ, the build fails with `got: sha256-…`. Write that value to the file. Without Nix, the job `build` of CI shows the same error. On pull requests of Dependabot, the workflow [`client-dependencies`](../../.github/workflows/client-dependencies.yaml) writes the hash and pushes it with the token of the GitHub App `adunata-client-dependencies`, so the push starts CI on the pull request. `[dependabot skip]` in its message lets Dependabot keep rebasing the branch.

The [product site](../../CONTRIBUTING.md#product-site) in `site/` has a lock file of its own that no Nix build reads, so its updates need no hash. [`site/pnpm-workspace.yaml`](../../site/pnpm-workspace.yaml) sets the same release age. Its `overrides` name fixed versions of packages that come in through Astro and had an advisory. The site pins pnpm in `packageManager` of `site/package.json`. Update this pin by hand. It need not match the flake. `pnpm audit` checks the pinned pnpm too, so an advisory of pnpm of severity high or critical fails the scan of the site until you pin a fixed version.

The workflow [`advisories`](../../.github/workflows/advisories.yaml) checks the lock files against the advisory databases every day and on pull requests that change them. It fails on any advisory of a crate and on an advisory of severity high or critical of a package of the client or of the site. If such an advisory of a client package has no fix yet, add it to `client/audit-exceptions.json` with its GHSA ID, the reason and an expiry date. The run fails once the date has passed and, outside pull requests, once the exception matches no advisory. GitHub notifies only the person who last changed the schedule of a failed scheduled run, so check the workflow in the Actions tab. For a crate, add `{ id, reason }` to `ignore` under `[advisories]` in `server/deny.toml`.
