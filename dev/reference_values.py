#!/usr/bin/env python3
import argparse
import json
import os
import re
import runpy
import subprocess
import sys
import tempfile
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from statistics import mean, median

ROOT = Path(__file__).resolve().parent.parent
FACTORY_SCRIPT = ROOT / "factory/bin/job"
RISKS = ("low", "medium", "high")
FACTORY, BY_HAND, ALL = "Factory", "By hand", "All"
COLUMNS = (FACTORY, *RISKS, BY_HAND, ALL)
REPLACED_LINES_THAT_COUNT = 3
PROBED_FILE = "server/roster/domain/src/text.rs"
RUNS_PER_QUERY = 50
JOBS_QUERY = """query($suites: [ID!]!) { nodes(ids: $suites) { ... on CheckSuite {
    checkRuns(first: 100, filterBy: {checkType: ALL}) { nodes { name conclusion completedAt } } } } }"""

BUILD_JOB = re.compile(r"Build .*\((?:x86_64|aarch64)-linux\)")
ARCHITECTURE = re.compile(r"x86_64|aarch64")
FAILED_CHECKS = re.compile(r"^- \d+ checks finished, [1-9]\d* failed", re.M)
TEST_PATH = re.compile(r"(?:^|/)(?:tests?|testing|e2e|playwright|integration|test_[^/]*)(?:/|\.\w+$)|\.(?:test|spec)\.\w+$")
DOCUMENTATION_PATH = re.compile(r"^(?:docs|openspec)/|\.md$")
GENERATED_PATH = re.compile(
    r"(?:^|/)generated/|\.gen\.ts$|\.lock$|-lock\.(?:yaml|json)$|^client/openapi\.json$|^dev/comments-baseline\.json$"
)
CODERABBIT_MARKER = re.compile(r"<!--[^>]*coderabbit", re.I)
FAILURES = {"failure", "timed_out", "startup_failure"}
REMOVED_LINES = re.compile(r"^@@ -(\d+)(?:,(\d+))? ", re.M)
RUST_TEST_MODULE = re.compile(r"^( *)#\[cfg\(test\)\]\n(?: *#\[[^\n]*\]\n)*\1(?:pub(?:\([^)\n]*\))? )?mod \w+ \{\n.*?^\1\}$", re.M | re.S)

WAIT = "wait after a push"
WAIT_BEFORE_RETURN = "wait after a push that came back"
WAITS = (WAIT, WAIT_BEFORE_RETURN)
RETURN = "VERDICT: CHANGES"

FAILED_CHECK = "a failed check"
BLOCKING_THREAD = "a thread with the decoration `blocking`"
CODERABBIT_THREAD = "a thread of CodeRabbit"
REMARK = "a remark outside a thread"
BLOCKING_LABEL = "a thread of Claude whose label blocks"
OTHER_THREAD = "a thread of Claude that does not block"
UNLABELLED_THREAD = "a thread of Claude without a label"
CAUSES = (FAILED_CHECK, BLOCKING_THREAD, CODERABBIT_THREAD, REMARK, BLOCKING_LABEL, UNLABELLED_THREAD, OTHER_THREAD)
CAUSES_WITHOUT_FAILED_CHECK_AND_BLOCKING_THREAD = (CODERABBIT_THREAD, REMARK, BLOCKING_LABEL, OTHER_THREAD)


def command(*arguments, cwd=ROOT, environment=None):
    result = subprocess.run(arguments, cwd=cwd, env=environment, capture_output=True, text=True, errors="replace")
    if result.returncode != 0:
        raise SystemExit(f"`{' '.join(arguments[:6])}` failed: {result.stderr.strip()}")
    return result.stdout


def git(*arguments, cwd=ROOT, environment=None):
    return command("git", *arguments, cwd=cwd, environment=environment)


def moment(text):
    return datetime.fromisoformat(text)


def minutes_between(start, end):
    return (end - start).total_seconds() / 60


class Period:
    def __init__(self, first, last):
        self.start = datetime(first.year, first.month, first.day, tzinfo=timezone.utc)
        self.end = datetime(last.year, last.month, last.day, tzinfo=timezone.utc) + timedelta(days=1)

    def holds(self, text):
        return self.start <= moment(text) < self.end


def modified(path):
    return datetime.fromtimestamp(path.stat().st_mtime, timezone.utc) if path.exists() else None


def rounds_of(folder):
    rounds = [path.parent for path in folder.glob("round-*/checks.md")]
    return sorted(rounds, key=lambda path: int(path.name.removeprefix("round-")))


def end_of_local_review(round_folder):
    reviews = [*round_folder.glob("comments-*.json"), *round_folder.glob("review-openspec.md")]
    return max(map(modified, reviews), default=None)


def steps_of(folder, ended, rounds_without_push=()):
    steps = {name: [] for name in ("intake", "spec", "build", "local review", *WAITS)}
    issue, intake, spec = (modified(folder / f"{name}.md") for name in ("issue", "intake", "spec"))
    if not issue or issue > ended:
        return steps

    def add(name, start, end):
        if start and end and end >= start:
            steps[name].append(minutes_between(start, end))

    add("intake", issue, intake)
    add("spec", intake, spec)
    previous = spec
    for round_folder in rounds_of(folder):
        checks, review = modified(round_folder / "checks.md"), end_of_local_review(round_folder)
        remote = modified(round_folder / "review-remote.md")
        add("build", previous, checks)
        add("local review", checks, review)
        previous = remote or review or checks
        if int(round_folder.name.removeprefix("round-")) in rounds_without_push:
            continue
        add(WAIT, review, remote)
        if remote and (round_folder / "review-remote.md").read_text(encoding="utf-8").startswith(RETURN):
            add(WAIT_BEFORE_RETURN, review, remote)
    return steps


def cause_of_return(text, factory):
    threads = [thread["text"] for thread in factory["remote_threads"](text)]
    labelled = [factory["parse_comment"](thread) for thread in threads if factory["thread_label"](thread)]
    unlabelled = [thread for thread in threads if not factory["thread_label"](thread)]
    if FAILED_CHECKS.search(text):
        return FAILED_CHECK
    if any("blocking" in comment["decorations"] for comment in labelled):
        return BLOCKING_THREAD
    if any(CODERABBIT_MARKER.search(thread) for thread in unlabelled):
        return CODERABBIT_THREAD
    if factory["remote_remarks"](text):
        return REMARK
    if any(factory["blocks"](comment) for comment in labelled):
        return BLOCKING_LABEL
    return UNLABELLED_THREAD if unlabelled else OTHER_THREAD


def causes_of(folder, factory):
    texts = [path.read_text(encoding="utf-8") for path in folder.glob("round-*/review-remote.md")]
    returns = [text for text in texts if text.startswith(RETURN)]
    return len(texts), Counter(cause_of_return(text, factory) for text in returns)


def read_jobs(jobs_folder, merged_at):
    factory = runpy.run_path(str(FACTORY_SCRIPT))
    jobs = []
    for path in sorted(jobs_folder.glob("*/job.json")):
        job = json.loads(path.read_text(encoding="utf-8"))
        if job.get("pr") not in merged_at:
            continue
        started, ended = moment(job["started"]), moment(merged_at[job["pr"]])
        pushes, causes = causes_of(path.parent, factory)
        jobs.append({
            "issue": job["issue"],
            "pull_request": job["pr"],
            "risk": job["intake"]["risk"],
            "ended": merged_at[job["pr"]],
            "minutes": minutes_between(started, ended),
            "cost": job["cost_usd"],
            "rounds": len(rounds_of(path.parent)),
            "steps": steps_of(path.parent, ended, job.get("unchanged_rounds", ())),
            "pushes": pushes,
            "causes": causes,
        })
    return jobs


def github(path):
    pages = json.loads(command("gh", "api", "--paginate", "--slurp", f"repos/{{owner}}/{{repo}}/{path}"))
    return [item for page in pages for item in page[next(key for key in page if key != "total_count")]]


def read_pull_requests():
    fields = "number,headRefName,author,createdAt,mergedAt,mergeCommit"
    return json.loads(command("gh", "pr", "list", "--state", "merged", "--base", "main", "--limit", "100000", "--json", fields))


def read_bugs():
    issues = command("gh", "issue", "list", "--state", "all", "--label", "bug", "--limit", "100000", "--json", "number")
    return {issue["number"] for issue in json.loads(issues)}


def read_runs(start, end):
    days = [start.date() + timedelta(days=day) for day in range((end - start).days + 1)]
    with ThreadPoolExecutor(8) as pool:
        listed = pool.map(lambda day: github(f"actions/workflows/ci.yaml/runs?per_page=100&created={day}"), days)
        return [run for runs in listed for run in runs if run["status"] == "completed"]


def jobs_of_single_attempts(runs):
    suites = [argument for run in runs for argument in ("-f", f"suites[]={run['check_suite_node_id']}")]
    answer = json.loads(command("gh", "api", "graphql", "-f", f"query={JOBS_QUERY}", *suites))
    return {
        run["id"]: [
            {"name": job["name"], "conclusion": (job["conclusion"] or "").lower(), "completed_at": job["completedAt"], "run_attempt": 1}
            for job in suite["checkRuns"]["nodes"]
        ]
        for run, suite in zip(runs, answer["data"]["nodes"])
    }


def jobs_of_attempts(run):
    return {run["id"]: github(f"actions/runs/{run['id']}/jobs?filter=all&per_page=100")}


def add_jobs(runs):
    single = [run for run in runs if run["run_attempt"] == 1]
    repeated = [run for run in runs if run["run_attempt"] > 1]
    batches = [single[start:start + RUNS_PER_QUERY] for start in range(0, len(single), RUNS_PER_QUERY)]
    jobs = {}
    with ThreadPoolExecutor(8) as pool:
        for found in [*pool.map(jobs_of_single_attempts, batches), *pool.map(jobs_of_attempts, repeated)]:
            jobs.update(found)
    return [{**run, "jobs": jobs[run["id"]]} for run in runs]


def has_build(run):
    return any(
        BUILD_JOB.fullmatch(job["name"]) and job["run_attempt"] == 1 and job["conclusion"] in ("success", "failure")
        for job in run["jobs"]
    )


def minutes_of_first_attempt(run):
    ends = [moment(job["completed_at"]) for job in run["jobs"] if job["run_attempt"] == 1 and job["completed_at"]]
    return minutes_between(moment(run["created_at"]), max(ends))


def passed_later(run):
    earlier_failures = [job for job in run["jobs"] if job["run_attempt"] < run["run_attempt"] and job["conclusion"] in FAILURES]
    return run["conclusion"] == "success" and bool(earlier_failures)


def has_failed(run):
    return run["conclusion"] in FAILURES or passed_later(run)


def failed_on_one_architecture(run):
    conclusions = {}
    for job in run["jobs"]:
        if ARCHITECTURE.search(job["name"]):
            key = job["run_attempt"], ARCHITECTURE.sub("", job["name"])
            conclusions.setdefault(key, set()).add(job["conclusion"])
    return any("success" in found and found & FAILURES for found in conclusions.values())


def runs_of_pull_request(pull_request, runs):
    created, merged = moment(pull_request["createdAt"]), moment(pull_request["mergedAt"])
    return [
        run for run in runs
        if run["event"] == "pull_request" and run["head_branch"] == pull_request["headRefName"]
        and created <= moment(run["created_at"]) <= merged
    ]


def columns_of_pull_request(pull_request, risks):
    if pull_request["number"] in risks:
        return {FACTORY, risks[pull_request["number"]], ALL}
    if pull_request["headRefName"].startswith("factory/"):
        return {FACTORY, ALL}
    return {ALL} if pull_request["author"]["is_bot"] else {BY_HAND, ALL}


def is_production_code(path):
    return not any(kind.search(path) for kind in (TEST_PATH, DOCUMENTATION_PATH, GENERATED_PATH))


def lines_of_rust_tests(text):
    return {
        line for module in RUST_TEST_MODULE.finditer(text)
        for line in range(text.count("\n", 0, module.start()) + 1, text.count("\n", 0, module.end()) + 2)
    }


def removed_lines(repository, parent, commit):
    difference = git(
        "-c", "core.quotePath=false", "diff", "--unified=0", "--find-renames", "--no-ext-diff", "--no-textconv", "--no-color",
        "--src-prefix=a/", "--dst-prefix=b/", parent, commit, cwd=repository,
    )
    for part in re.split(r"^diff --git ", difference, flags=re.M)[1:]:
        path = re.search(r"^--- a/(.+?)\t?$", part, re.M)
        if path and is_production_code(path.group(1)):
            lines = {
                line for start, count in REMOVED_LINES.findall(part)
                for line in range(int(start), int(start) + int(count or 1))
            }
            if lines:
                yield path.group(1), lines


def authors_of_lines(repository, commit, path):
    blame = git("blame", "--porcelain", "--no-textconv", commit, "--", path, cwd=repository)
    return {int(line): author for author, line in re.findall(r"^([0-9a-f]{40}) \d+ (\d+)", blame, re.M)}


def replaced_by(repository, commit, pull_request_of):
    parent, replaced = f"{commit}^1", Counter()
    for path, lines in removed_lines(repository, parent, commit):
        if path.endswith(".rs"):
            lines -= lines_of_rust_tests(git("show", f"{parent}:{path}", cwd=repository))
        authors = authors_of_lines(repository, parent, path)
        replaced.update(pull_request_of.get(authors[line]) for line in lines)
    return {number for number, count in replaced.items() if number and count >= REPLACED_LINES_THAT_COUNT}


def pull_requests_of_commits(repository, merges):
    found = {}
    for number, commit in merges:
        for own in git("rev-list", f"{commit}^1..{commit}", cwd=repository).split():
            found.setdefault(own, number)
    return found


def replaced_by_bug_fixes(repository, pull_requests, fixes):
    ordered = sorted(pull_requests, key=lambda pull_request: pull_request["mergedAt"])
    merges = [(pull_request["number"], pull_request["mergeCommit"]["oid"]) for pull_request in ordered]
    pull_request_of = pull_requests_of_commits(repository, merges)
    commits = [commit for number, commit in merges if number in fixes]
    with ThreadPoolExecutor(8) as pool:
        return set().union(*pool.map(lambda commit: replaced_by(repository, commit, pull_request_of), commits))


def share(part, whole):
    return f"{100 * part / whole:.0f} % ({part} of {whole})" if whole else "–"


def share_of(items, condition):
    return share(sum(map(condition, items)), len(items))


def middle(values, unit):
    return f"{median(values):.1f} {unit}".strip() if values else "–"


def row(name, groups, value):
    return name, {column: value(items) for column, items in groups.items()}


def rows_of_jobs(jobs):
    groups = {FACTORY: jobs, **{risk: [job for job in jobs if job["risk"] == risk] for risk in RISKS}}

    def total(items, cause):
        return sum(job["causes"][cause] for job in items)

    def returns(items):
        return sum(sum(job["causes"].values()) for job in items)

    def without_need(items):
        labelled = returns(items) - total(items, UNLABELLED_THREAD)
        return share(sum(total(items, cause) for cause in CAUSES_WITHOUT_FAILED_CHECK_AND_BLOCKING_THREAD), labelled)

    yield row("Factory jobs", groups, lambda items: str(len(items)))
    yield row("Rounds per job, mean", groups, lambda items: f"{mean(job['rounds'] for job in items):.1f}" if items else "–")
    yield row("Jobs with one round", groups, lambda items: share_of(items, lambda job: job["rounds"] == 1))
    yield row("Duration of a job, median", groups, lambda items: middle([job["minutes"] for job in items], "min"))
    for step in ("intake", "spec", "build", "local review", *WAITS):
        per = "" if step in ("intake", "spec") else " per round"
        yield row(
            f"Duration of {step}{per}, median", groups,
            lambda items, step=step: middle([value for job in items for value in job["steps"][step]], "min"),
        )
    yield row("Cost of a job, median", groups, lambda items: middle([job["cost"] for job in items], "USD"))
    yield row("Returns after the push", groups, lambda items: share(returns(items), sum(job["pushes"] for job in items)))
    for cause in CAUSES:
        yield row(f"Returns for {cause}", groups, lambda items, cause=cause: str(total(items, cause)))
    yield row("Returns without a failed check and without a blocking thread", groups, without_need)


def rows_of_pull_requests(pull_requests, runs, period_runs, risks, replaced):
    groups = {column: [] for column in COLUMNS}
    run_groups = {column: {} for column in COLUMNS}
    in_period = {run["id"]: run for run in period_runs}
    for pull_request in pull_requests:
        own = runs_of_pull_request(pull_request, runs)
        for column in columns_of_pull_request(pull_request, risks):
            groups[column].append({"number": pull_request["number"], "runs": len(own)})
            run_groups[column].update({run["id"]: in_period[run["id"]] for run in own if run["id"] in in_period})
    run_groups[ALL] = in_period
    run_groups = {column: list(found.values()) for column, found in run_groups.items()}
    failed = {column: list(filter(has_failed, found)) for column, found in run_groups.items()}
    builds = {
        column: [run for run in found if has_build(run) and run["conclusion"] != "cancelled"]
        for column, found in run_groups.items()
    }
    main = [run for run in period_runs if run["event"] == "push" and run["head_branch"] == "main"]

    yield row("Merged pull requests", groups, lambda items: str(len(items)))
    yield row("CI runs per pull request, median", groups, lambda items: middle([item["runs"] for item in items], ""))
    yield row("Duration of a CI run with a build, median", builds, lambda items: middle(list(map(minutes_of_first_attempt, items)), "min"))
    yield row("Failed CI runs", run_groups, lambda items: share_of(items, has_failed))
    yield row(
        "Failed CI runs with a sign of a false alarm", failed,
        lambda items: share_of(items, lambda run: passed_later(run) or failed_on_one_architecture(run)),
    )
    yield row("Failed CI runs that passed on a later attempt", failed, lambda items: str(sum(map(passed_later, items))))
    yield row(
        "Failed CI runs that failed on one architecture only", failed,
        lambda items: str(sum(map(failed_on_one_architecture, items))),
    )
    yield row(
        "Pull requests whose code a later bug fix replaced", groups,
        lambda items: share_of(items, lambda item: item["number"] in replaced),
    )
    yield row("Failed CI runs on `main`", {ALL: main}, lambda items: share_of(items, has_failed))


def table(rows):
    head = ["Value", *(column.capitalize() if column in RISKS else column for column in COLUMNS)]
    lines = [head, ["-"] * len(head), *([name, *(values.get(column, "") for column in COLUMNS)] for name, values in rows)]
    return "\n".join(f"|{'|'.join(line)}|" for line in lines)


def report(first, last, jobs_folder):
    if not jobs_folder.is_dir():
        raise SystemExit(f"{jobs_folder} is no folder. Name the folder of the factory jobs with --jobs or FACTORY_JOBS.")
    period = Period(first, last)
    merged = [found for found in read_pull_requests() if moment(found["mergedAt"]) < period.end]
    every_job = read_jobs(jobs_folder, {found["number"]: found["mergedAt"] for found in merged})
    jobs = [job for job in every_job if period.holds(job["ended"])]
    risks = {job["pull_request"]: job["risk"] for job in every_job}
    bugs = read_bugs()
    in_period = [found for found in merged if period.holds(found["mergedAt"])]
    fixes = {job["pull_request"] for job in every_job if job["issue"] in bugs}
    fixes |= {found["number"] for found in merged if found["headRefName"].startswith("fix/")}
    fixes &= {found["number"] for found in in_period}
    runs = read_runs(min([period.start, *(moment(found["createdAt"]) for found in in_period)]), period.end)
    period_runs = add_jobs([run for run in runs if period.holds(run["created_at"])])
    replaced = replaced_by_bug_fixes(ROOT, merged, fixes)
    return table([*rows_of_jobs(jobs), *rows_of_pull_requests(in_period, runs, period_runs, risks, replaced)])


def with_added_test(source, number):
    body = source.rstrip("\n")
    if not RUST_TEST_MODULE.search(body) or not body.endswith("\n}"):
        raise SystemExit(f"{PROBED_FILE} does not end with a module of tests.")
    return f"{body[:-1]}\n    #[test]\n    fn probe_{number}() {{\n        assert_eq!({number}_u64.count_ones(), {number.bit_count()});\n    }}\n}}\n"


def commit_with_added_test(repository, base, number):
    source = with_added_test(git("show", f"{base}:{PROBED_FILE}", cwd=repository), number)
    with tempfile.TemporaryDirectory() as folder:
        changed = Path(folder) / "source"
        changed.write_text(source, encoding="utf-8")
        environment = {**os.environ, "GIT_INDEX_FILE": str(Path(folder) / "index")}
        blob = git("hash-object", "-w", str(changed), cwd=repository).strip()
        git("read-tree", base, cwd=repository, environment=environment)
        git("update-index", "--cacheinfo", f"100644,{blob},{PROBED_FILE}", cwd=repository, environment=environment)
        tree = git("write-tree", cwd=repository, environment=environment).strip()
    return git("commit-tree", tree, "-p", base, "-m", f"Probe {number}", cwd=repository).strip()


def load():
    return " ".join(f"{value:.1f}" for value in os.getloadavg())


def timed_builds(name, commits, target, logs):
    before, start = load(), time.monotonic()

    def build(numbered):
        number, commit = numbered
        with open(logs / f"{name.replace(' ', '-')}-{number}.log", "w", encoding="utf-8") as log:
            flake = f"git+file://{ROOT}?rev={commit}#{target}"
            result = subprocess.run(["nix", "build", "--print-build-logs", "--no-link", flake], stdout=log, stderr=log)
        return time.monotonic() - start, result.returncode

    with ThreadPoolExecutor(len(commits)) as pool:
        results = list(pool.map(build, enumerate(commits, 1)))
    after = load()
    for seconds, status in results:
        print(f"|{name}|{seconds / 60:.1f} min|{'passed' if status == 0 else 'failed'}|{before}|{after}|", flush=True)
    return all(status == 0 for _, status in results)


def time_changed_line(alone):
    system = command("nix", "eval", "--impure", "--raw", "--expr", "builtins.currentSystem")
    target = f"checks.{system}.integration"
    base, number = git("rev-parse", "HEAD").strip(), time.time_ns()
    changed = [commit_with_added_test(ROOT, base, number + offset) for offset in range(1 if alone else 4)]
    logs = Path(tempfile.mkdtemp(prefix="reference-values-"))
    print(f"The logs are in {logs}.", file=sys.stderr, flush=True)
    print("|Run|Duration|Result|Load before (1, 5, 15 min)|Load after|\n|-|-|-|-|-|", flush=True)
    passed = timed_builds("no change", [base], target, logs)
    passed = passed and timed_builds("one line alone", changed[:1], target, logs)
    return passed and (alone or timed_builds("one line in three runs at once", changed[1:], target, logs))


def main():
    parser = argparse.ArgumentParser(description="Compute the reference values of checks and review rounds.")
    commands = parser.add_subparsers(dest="command", required=True)
    values = commands.add_parser("table", help="print the values of a period as a table")
    values.add_argument("first", type=date.fromisoformat, help="first day in UTC, such as 2026-11-17")
    values.add_argument("last", type=date.fromisoformat, help="last day in UTC, which belongs to the period")
    values.add_argument(
        "--jobs", type=Path, default=os.environ.get("FACTORY_JOBS") or ROOT / "factory/jobs",
        help="folder of the factory jobs, by default FACTORY_JOBS or factory/jobs",
    )
    timing = commands.add_parser("time-line", help="time one changed Rust line through the flake target integration")
    timing.add_argument("--alone", action="store_true", help="leave out the three runs at once")
    arguments = parser.parse_args()
    if arguments.command == "time-line":
        sys.exit(0 if time_changed_line(arguments.alone) else 1)
    if arguments.last < arguments.first:
        parser.error("the last day is before the first day")
    print(report(arguments.first, arguments.last, arguments.jobs))


if __name__ == "__main__":
    main()
