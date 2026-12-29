# Reference values of checks

`dev/reference_values.py` measures how long checks and review rounds take. Compare its values before and after a change of the checks or of the factory. It only measures and fails no build.

## Values of a period

```sh
python3 dev/reference_values.py table 2026-11-17 2026-12-28 --jobs <main checkout>/factory/jobs
```

The command prints one Markdown table. Both days belong to the period and are days in UTC. Without `--jobs` it reads the folder that `FACTORY_JOBS` names, or `factory/jobs` of its own checkout. It needs Python 3.11 or newer, the [GitHub CLI](https://cli.github.com) `gh`, signed in, and the commits of `main` up to the end of the period, so run `git fetch` first. It stores nothing. The job folders and GitHub keep the data, so it computes an earlier period again.

The columns `Low`, `Medium` and `High` split the factory by the risk that the intake gave. A pull request from a `factory/` branch without a job folder has no known risk, so it counts only under `Factory` and `All`. `By hand` leaves out the pull requests of bots such as Dependabot. `All` holds them too. For the runs it holds every run of the period, also those on `main`, those started by hand and those of pull requests that are open or closed without a merge.

|Value|Method|
|-|-|
|Factory jobs|Jobs whose pull request was merged in the period. The merge ends the duration of a job|
|Rounds per job|Folders `round-<N>` that hold `checks.md`|
|Duration of a step|Times at which the files of the job were last changed. A job whose `issue.md` is newer than the merge was copied and gives no duration. The build of a later round starts at the end of the round before, so it holds the time a job waited for a person|
|Duration of wait after a push that came back|The same wait, only of rounds whose `review-remote.md` has the verdict `CHANGES`. The builder starts as soon as the reviews object, so this value falls with the early start. It overstates the gain, because the next push first waits for the rest of the earlier CI run, and that time counts in the next round. The median of every push shows less of it, because a push that passes waits for every check. A round that pushed nothing counts in neither value|
|Returns after the push|Each `review-remote.md` with the verdict `CHANGES`, counted once under the first cause that applies in the order of the table. A label that blocks is one that the factory treats as blocking without the decoration `blocking`. A check that fails after the early start of the builder counts as no cause, because `review-remote.md` was written before|
|Returns without a failed check and without a blocking thread|Returns for a thread of CodeRabbit, for a remark outside a thread or for a thread of Claude without the decoration `blocking`. Returns for a thread of Claude without a label are left out, because it does not say whether it blocks|
|CI runs per pull request|Runs of the workflow `CI` between the start and the merge of a pull request that was merged in the period|
|Duration of a CI run with a build|First attempt of each run in which the build ran, without cancelled runs|
|Failed CI runs|Runs that failed, timed out or did not start and runs that passed on a later attempt|
|Sign of a false alarm|A pass on a later attempt, or a job that fails on one architecture while the other passes. It is a sign and no proof|
|Code that a later bug fix replaced|A pull request fixes a bug when the issue of its factory job has the label `bug` or its branch starts with `fix/`. The value counts a pull request once one bug fix merged by the end of the period replaced three of its lines outside tests, documentation, lock files and generated code. A Rust file that holds only tests counts as code unless its name says so. A recent pull request had less time to be fixed, so compare periods of the same length|

## Time of one changed line

```sh
python3 dev/reference_values.py time-line
```

The command adds one test to one crate in a commit that no branch holds and builds the flake target `integration` for it. It first builds the current commit, so that the next build holds only the changed line. Then it builds one changed commit alone and three at once. `--alone` leaves out the three builds at once, which take about 40 minutes. The checkout stays as it is.

Run it only while no other build runs. The table names the load of the machine before and after each run, so that a disturbed run shows.
