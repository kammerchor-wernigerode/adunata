# Tasks

## 1. Decision by paths in `factory/bin/job`

- [x] 1.1 Add `human_paths` to `factory/config.json` as the section "The paths that wait for a person" in design.md gives it. Add a function without I/O that returns the changed paths that match, with `fnmatch` as `factory/bin/gate` uses it. Assert in `self_check` that `.github/workflows/ci.yaml`, `flake.nix`, `nix/module.nix`, `deploy/systemd/adunata.service` and `docs/operating/installation.md` match and that `server/src/main.rs`, `flake.lock` and `docs/arc42/README.md` do not.
- [x] 1.2 Let `cmd_merge` decide for a job in `approve`, as the section "`job merge` decides" describes. Assert two cases in `self_check`, on a repository and a job in folders under `/tmp` and with the calls to GitHub replaced. A branch that changes `server/src/main.rs` writes `decision.md` with `APPROVE` and merges. A branch that changes `.github/workflows/ci.yaml` goes to `needs-human` with a `decision.md` that starts with `ESCALATE` and names the path.
- [x] 1.3 Let `advance` check the paths for the step from `approve` to `merging`, in place of the first line of `decision.md`. Assert in `self_check` that it refuses `merging` for a branch with a matching path, accepts `needs-human` for a branch without one and that `job feedback` still sends a job in `approve` to `build`.

## 2. Role, orchestrator and documentation

- [x] 2.1 Delete `.claude/agents/approver.md`. Change the branch `remote PASS`, remove the step **approve** and the row of the approver in `.agents/skills/factory/SKILL.md`, as the section "The orchestrator" describes. Search the skill for `approve` and update each place that assumes a step of an agent, among them resuming a job and the list of what waits on a person.
- [x] 2.2 Update `AGENTS.md`, `factory/NOTICE.md` and `factory/dashboard.html` as the section "Documentation and dashboard" describes. Search the repository for `approver` and update every other file that names the role, except the archived changes under `openspec/changes/archive/` and the artifacts of other changes.

## 3. Integration

- [x] 3.1 Run `factory/bin/job self-check` and `factory/checks.sh`. Both pass.
- [x] 3.2 For the merged pull requests of jobs 052 to 058, list the changed paths with `git diff --name-only` between the merge commit's first parent and the merge commit on `main`. Record in this task which of the seven would have waited for a person and by which path. The expected result is the pull requests of jobs 055 and 057, each by a guide under `docs/operating/`. Never write to `factory/jobs/`. Result: the pull requests of jobs 055 (#246) and 057 (#249) would have waited, by `docs/operating/configuration.md` and `docs/operating/installation.md`. The other five change no path of `human_paths`, also after the instructions of agents joined the list.
