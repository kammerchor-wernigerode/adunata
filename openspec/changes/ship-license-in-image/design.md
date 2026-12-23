# Design

## Context

See proposal.md for the motivation. In `flake.nix`, `imageNotices` fills `share/licenses`, and `image` copies that directory into the image. `release` copies `LICENSE` from the root of the repository into the release archive. The VM test in `nix/test.nix` mounts the image and checks files in `/share/licenses` in the subtest "Image ships the notices of its system packages". It receives `release` as an argument and already compares files with it through `cmp`.

## Goals / Non-Goals

**Goals:**

- One source for the license text, the file `LICENSE` in the root of the repository.

**Non-Goals:**

- The running instance does not serve the license of Adunata over HTTP.
- The content of the release archive and the OCI annotations stay as they are.

## Decisions

**`imageNotices` copies `LICENSE` to `share/licenses/LICENSE`.** The file keeps the name it has in the release archive and in the repository. A folder `adunata/` like those of the system packages was rejected, because those folders pair a license with a reference to a source, and the notices of the binary also lie at the top of the directory. This needs no record, because section 7 of arc42 holds the content of the artifacts. ADR 0017 covers third-party code and stays correct.

**A subtest of its own in `nix/test.nix` compares the file with `${release}/LICENSE` through `cmp`.** It fails when the file is missing, empty or different. `test -s` was rejected, because it accepts any text. A check at build time was rejected, because it would inspect the derivation and not the finished image. This is a test and needs no record.

**The requirement keeps its name.** "Third-party notices in the OCI image" describes the directory as a whole, and a second requirement for one file in it would split one subject. This is no architecture and needs no record.

### Affected arc42 sections

- Section 7, `docs/arc42/07-deployment-view.md`: the sentence on `/share/licenses` also names the license of Adunata.

## Risks / Trade-offs

- [The VM test belongs to the target `nixos` and not to `integration`, so `factory/checks.sh` does not run it] → The tasks verify it with a Linux builder where one is available. CI runs it before the merge.
