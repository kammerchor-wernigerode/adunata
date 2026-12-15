# Tasks

## 1. Repair links

- [x] 1.1 Repair the links of archived changes that still have the depth of `openspec/changes/<name>/`. Point the link of `docs/arc42/08-cross-cutting-concepts.md` to the delta spec of `join-gathering-with-invited-members`, which states who leaves and when an old link exists.

## 2. Script and checks

- [x] 2.1 Add `dev/markdown_links.py` with the rules of design.md. Verify that it prints nothing and exits 0 in the root of the checkout.
- [x] 2.2 Add `dev/test_markdown_links.py` with three cases. The first has a missing file, a missing heading, a target outside the repository, a broken reference definition, links in code, a target with parentheses and a fragment in other case. The second has no broken link. The third links to an untracked file and to a tracked file that is gone from disk in a Git repository. A fourth runs the script from a subfolder. Verify that `python3 -m unittest discover --start-directory dev --pattern 'test_*.py'` passes.
- [x] 2.3 Add the check `markdownLinks` to `lintChecks` in `flake.nix` and `python3` to `toolsOf` and to the development shell. Verify that `nix build .#checks.<system>.markdownLinks` and `.#checks.<system>.toolLicenses` succeed.
- [x] 2.4 Run the script in `factory/checks.sh` without Nix. Keep its tests out of `factory/checks.sh` and the flake.
- [x] 2.5 List the check in `CONTRIBUTING.md` and in the target `lint`. Name it next to the rule on links in `AGENTS.md`.

## 3. Skill and rules

- [x] 3.1 Add the skill `markdown-links` in `.agents/skills/` and link it from `.claude/skills/`.
- [x] 3.2 Require in `AGENTS.md` that `python3 dev/markdown_links.py` prints nothing after an archive of OpenSpec changes.
- [x] 3.3 State in `AGENTS.md` and `docs/maintenance/ci.md` that CI does not run the link check for a pull request that changes only documentation or OpenSpec artifacts.
