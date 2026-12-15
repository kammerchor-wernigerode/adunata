# Proposal

## Why

`AGENTS.md` asks that links between Markdown files resolve, but no check enforces it. A check of the repository found 29 broken links. Archiving had moved 8 changes one directory deeper. 28 of their relative links still had the old depth. The architecture documentation linked to a main spec that does not exist yet. Every archive repeats the first kind of break. An archive pull request touches only `openspec/`, where CI checks nothing but `editorconfig`.

## What Changes

- A script `dev/markdown_links.py` checks every link from a tracked Markdown file to another file or heading of the repository. It prints each broken link to stderr and nothing when all resolve. It skips links with a scheme, so it never reaches the network.
- The flake check `markdownLinks` runs the script in the target `lint`. `factory/checks.sh` runs it without Nix, so the gate of the software factory fails on a broken link.
- A skill `markdown-links` in `.agents/skills/` tells any coding agent how to run the script and repair a link. `.claude/skills/` links to it.
- `AGENTS.md` requires that the script prints nothing after an archive of OpenSpec changes. The OpenSpec skills stay as `openspec update` generates them.
- The broken links of the repository are repaired.

## Capabilities

### New Capabilities

None. The change concerns tooling for development and changes no behaviour of Adunata, so `.openspec.yaml` sets `skip_specs: true`.

### Modified Capabilities

None.

## Impact

- `dev/markdown_links.py` and `dev/test_markdown_links.py` are new. The gate verifies the code of Adunata, so it runs the script but not its tests.
- `flake.nix`: the check `markdownLinks` and `python3` among the tools and in the development shell, under the license Python-2.0.
- `factory/checks.sh`, `CONTRIBUTING.md`, `AGENTS.md` and `docs/maintenance/ci.md`.
- `.agents/skills/markdown-links/` and `.claude/skills/markdown-links`.
- Archived changes in `openspec/changes/archive/` and `docs/arc42/08-cross-cutting-concepts.md` get repaired links.
- CI keeps running only `editorconfig` for a pull request that changes only documentation or OpenSpec artifacts. For such a pull request the link check runs only locally and in the gate.
