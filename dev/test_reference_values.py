import json
import os
import runpy
import subprocess
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import reference_values as values

PRODUCTION = "".join(f"fn line_{number}() {{}}\n" for number in range(5))
TESTS = "\n#[cfg(test)]\nmod tests {\n    fn one() {}\n    fn two() {}\n    fn three() {}\n}\n"


class Repository:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.git("init", "--quiet", "--initial-branch=main")
        self.git("config", "user.name", "Test")
        self.git("config", "user.email", "test@example.org")
        self.commit({"README.md": "Start\n"})

    def git(self, *arguments):
        return subprocess.run(["git", *arguments], cwd=self.folder, check=True, capture_output=True, text=True).stdout.strip()

    def commit(self, files):
        for path, text in files.items():
            file = self.folder / path
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text(text, encoding="utf-8")
        self.git("add", ".")
        self.git("commit", "--quiet", "--message", "Change")

    def merge(self, number, files):
        self.git("switch", "--quiet", "--create", f"branch-{number}")
        self.commit(files)
        self.git("switch", "--quiet", "main")
        self.git("merge", "--quiet", "--no-ff", "--message", "Merge", f"branch-{number}")
        return {"number": number, "mergedAt": f"2026-12-{number:02}T00:00:00Z", "mergeCommit": {"oid": self.git("rev-parse", "HEAD")}}


class ReplacedCode(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.repository = Repository(directory.name)

    def replaced(self, before, after):
        merged = [self.repository.merge(1, before), self.repository.merge(2, after)]
        return values.replaced_by_bug_fixes(self.repository.folder, merged, {2})

    def test_three_replaced_lines_count(self):
        self.assertEqual(self.replaced({"a.rs": PRODUCTION}, {"a.rs": "".join(PRODUCTION.splitlines(True)[3:])}), {1})

    def test_two_replaced_lines_do_not_count(self):
        self.assertEqual(self.replaced({"a.rs": PRODUCTION}, {"a.rs": "".join(PRODUCTION.splitlines(True)[2:])}), set())

    def test_added_lines_replace_nothing(self):
        self.assertEqual(self.replaced({"a.rs": PRODUCTION}, {"a.rs": PRODUCTION + PRODUCTION}), set())

    def test_replaced_tests_documentation_and_generated_files_do_not_count(self):
        paths = ("a.test.ts", "client/e2e/a.ts", "client/playwright/interface/a.ts", "server/tests/a.rs", "dev/test_a.py", "docs/a.txt", "a.md", "client/generated/a.ts", "a.gen.ts", "client/openapi.json", "Cargo.lock")
        self.assertEqual(self.replaced({path: PRODUCTION for path in paths}, {path: "" for path in paths}), set())

    def test_replaced_test_module_of_rust_does_not_count(self):
        self.assertEqual(self.replaced({"a.rs": PRODUCTION + TESTS}, {"a.rs": PRODUCTION}), set())

    def test_code_between_a_test_helper_and_a_module_counts(self):
        helper = "#[cfg(test)]\n#[allow(dead_code)]\nfn helper() {}\n"
        module = "#[allow(unused)]\nmod inner {\n    fn inner() {}\n}\n"
        self.assertEqual(self.replaced({"a.rs": helper + PRODUCTION + module}, {"a.rs": helper + module}), {1})

    def test_colour_in_the_configuration_of_git_hides_nothing(self):
        self.repository.git("config", "color.ui", "always")
        self.assertEqual(self.replaced({"a.rs": PRODUCTION}, {"a.rs": ""}), {1})

    def test_code_after_test_module_of_rust_counts(self):
        self.assertEqual(self.replaced({"a.rs": TESTS + PRODUCTION}, {"a.rs": TESTS}), {1})


class ChangedLine(unittest.TestCase):
    def test_commit_adds_one_test_and_leaves_the_checkout_alone(self):
        with tempfile.TemporaryDirectory() as folder:
            repository = Repository(folder)
            repository.commit({values.PROBED_FILE: PRODUCTION + TESTS})
            commit = values.commit_with_added_test(repository.folder, "HEAD", 7)
            changed = repository.git("diff", "--numstat", "HEAD", commit)
            self.assertEqual(changed, f"5\t0\t{values.PROBED_FILE}")
            self.assertIn("fn probe_7()", repository.git("show", f"{commit}:{values.PROBED_FILE}"))
            self.assertEqual(repository.git("status", "--porcelain"), "")
            self.assertEqual(repository.git("branch", "--all", "--contains", commit), "")

    def test_probed_file_of_this_repository_takes_the_test(self):
        source = (values.ROOT / values.PROBED_FILE).read_text(encoding="utf-8")
        self.assertIn("fn probe_7()", values.with_added_test(source, 7))


class CauseOfReturn(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.factory = runpy.run_path(str(values.FACTORY_SCRIPT))

    def cause(self, *threads, failed=0, remarks=""):
        text = f"VERDICT: CHANGES\nCOMMIT: a\n\n## Summary\n- 8 checks finished, {failed} failed\n\n## Review threads\n"
        text += "".join(f"\n### a.rs:7\n\nThread `T`, comment `1`, https://x\n\n> {thread}\n" for thread in threads)
        return values.cause_of_return(f"{text}\n## Review remarks\n{remarks}", self.factory)

    def test_failed_check_comes_before_every_thread(self):
        self.assertEqual(self.cause("issue (blocking): Wrong.\n>\n> It fails.", failed=1), values.FAILED_CHECK)

    def test_blocking_thread_comes_before_coderabbit(self):
        self.assertEqual(self.cause("<!-- coderabbit -->", "issue (test, blocking): Wrong.\n>\n> It fails."), values.BLOCKING_THREAD)

    def test_coderabbit_comes_before_claude(self):
        self.assertEqual(self.cause("todo: Name it.", "<!-- coderabbit -->"), values.CODERABBIT_THREAD)

    def test_claude_may_mention_coderabbit(self):
        self.assertEqual(self.cause("todo: Name it in .coderabbit.yaml."), values.BLOCKING_LABEL)
        self.assertEqual(self.cause("The file .coderabbit.yaml is wrong."), values.UNLABELLED_THREAD)

    def test_label_that_blocks_comes_before_a_thread_without_one(self):
        self.assertEqual(self.cause("The focus is lost.", "todo: Name it."), values.BLOCKING_LABEL)

    def test_label_that_blocks_differs_from_decoration(self):
        self.assertEqual(self.cause("todo (documentation): Name it."), values.BLOCKING_LABEL)

    def test_non_blocking_decoration_does_not_block(self):
        self.assertEqual(self.cause("issue (non-blocking): Slow."), values.OTHER_THREAD)

    def test_thread_without_a_label(self):
        for thread in ("The focus is lost.", "bug: The focus is lost."):
            self.assertEqual(self.cause(thread), values.UNLABELLED_THREAD)

    def test_remark_outside_a_thread(self):
        remark = "\n### Review 42, 2026-12-01T00:00:00Z\n\n> Outside diff range comments\n"
        self.assertEqual(self.cause(remarks=remark), values.REMARK)


class StepsOfJob(unittest.TestCase):
    START = datetime(2026, 12, 1, tzinfo=timezone.utc)

    def steps(self, minutes_of_files, ended=START + timedelta(days=1), verdict="PASS", rounds_without_push=()):
        with tempfile.TemporaryDirectory() as folder:
            for name, minutes in minutes_of_files.items():
                file = Path(folder) / name
                file.parent.mkdir(exist_ok=True)
                file.write_text(f"VERDICT: {verdict}\n", encoding="utf-8")
                seconds = (self.START + timedelta(minutes=minutes)).timestamp()
                os.utime(file, (seconds, seconds))
            return values.steps_of(Path(folder), ended, rounds_without_push)

    FILES = {
        "issue.md": 0, "intake.md": 1, "spec.md": 3,
        "round-1/checks.md": 10, "round-1/comments-ui.json": 11, "round-1/review-openspec.md": 14, "round-1/review-remote.md": 30,
        "round-2/checks.md": 35, "round-2/comments-code.json": 36,
        "round-10/checks.md": 45,
    }

    def test_build_starts_at_the_end_of_the_round_before(self):
        self.assertEqual(self.steps(self.FILES), {
            "intake": [1], "spec": [2], "build": [7, 5, 9], "local review": [4, 1], "wait after a push": [16],
            "wait after a push that came back": [],
        })

    def test_round_without_a_push_gives_no_wait(self):
        steps = self.steps(self.FILES, rounds_without_push=[1])
        self.assertEqual((steps["wait after a push"], steps["build"]), ([], [7, 5, 9]))

    def test_wait_before_a_return_counts_apart(self):
        steps = self.steps(self.FILES, verdict="CHANGES")
        self.assertEqual((steps["wait after a push"], steps["wait after a push that came back"]), ([16], [16]))

    def test_copied_files_give_no_duration(self):
        steps = self.steps(self.FILES, ended=self.START - timedelta(days=1))
        self.assertEqual(set(map(len, steps.values())), {0})


def job(name, conclusion, attempt=1):
    return {"name": name, "conclusion": conclusion, "run_attempt": attempt, "completed_at": "2026-12-01T00:10:00Z"}


def run(*jobs, conclusion="failure", attempt=1):
    return {"jobs": jobs, "conclusion": conclusion, "run_attempt": attempt}


class SignsOfFalseAlarm(unittest.TestCase):
    def test_failure_on_one_architecture_only(self):
        self.assertTrue(values.failed_on_one_architecture(
            run(job("Build (x86_64-linux)", "success"), job("Build (aarch64-linux)", "failure"))))

    def test_failure_on_both_architectures_is_no_sign(self):
        self.assertFalse(values.failed_on_one_architecture(
            run(job("Build (x86_64-linux)", "failure"), job("Build (aarch64-linux)", "failure"))))

    def test_different_jobs_are_not_compared(self):
        self.assertFalse(values.failed_on_one_architecture(
            run(job("Build (x86_64-linux)", "success"), job("Test (aarch64-linux)", "failure"))))

    def test_pass_on_a_later_attempt_counts_as_failed_run(self):
        repeated = run(job("Build", "failure"), job("Build", "success", 2), conclusion="success", attempt=2)
        self.assertTrue(values.passed_later(repeated) and values.has_failed(repeated))

    def test_run_that_did_not_start_or_timed_out_failed(self):
        for conclusion in ("startup_failure", "timed_out"):
            self.assertTrue(values.has_failed(run(conclusion=conclusion)))

    def test_repeat_after_cancellation_is_no_sign(self):
        self.assertFalse(values.passed_later(
            run(job("Build", "cancelled"), job("Build", "success", 2), conclusion="success", attempt=2)))


class RunsWithBuild(unittest.TestCase):
    def test_skipped_build_and_build_of_the_site_do_not_count(self):
        self.assertFalse(values.has_build(run(
            job("Build and check Adunata (x86_64-linux)", "skipped"), job("Build and test product site", "success"))))

    def test_build_of_a_later_attempt_does_not_count(self):
        self.assertFalse(values.has_build(run(
            job("Build (x86_64-linux)", "cancelled"), job("Build (x86_64-linux)", "success", 2), conclusion="success", attempt=2)))

    def test_every_name_of_the_build_counts(self):
        for name in ("Build (x86_64-linux)", "Build and check Adunata (aarch64-linux)", "Build Adunata (x86_64-linux)"):
            self.assertTrue(values.has_build(run(job(name, "success"))))


class RunsOfPullRequest(unittest.TestCase):
    def test_second_pull_request_of_a_branch_keeps_its_own_runs(self):
        pull_request = {"headRefName": "chore/archive", "createdAt": "2026-12-02T00:00:00Z", "mergedAt": "2026-12-03T00:00:00Z"}
        runs = [
            {"event": "pull_request", "head_branch": "chore/archive", "created_at": f"2026-12-0{day}T12:00:00Z"} for day in (1, 2, 3)
        ]
        self.assertEqual(values.runs_of_pull_request(pull_request, runs), [runs[1]])


class PeriodOfReport(unittest.TestCase):
    def test_last_day_belongs_to_the_period(self):
        period = values.Period(date(2026, 12, 1), date(2026, 12, 2))
        held = [period.holds(text) for text in ("2026-11-30T23:59:59Z", "2026-12-01T00:00:00Z", "2026-12-02T23:59:59Z", "2026-12-03T00:00:00Z")]
        self.assertEqual(held, [False, True, True, False])


class ReadJobs(unittest.TestCase):
    def test_merge_of_the_pull_request_ends_a_job_whatever_its_stage(self):
        with tempfile.TemporaryDirectory() as folder:
            for number, stage in ((1, "merged"), (2, "needs-human"), (None, "rejected")):
                path = Path(folder) / stage
                path.mkdir()
                (path / "job.json").write_text(json.dumps({
                    "issue": 1, "pr": number, "stage": stage, "intake": {"risk": "low"}, "cost_usd": 1.5,
                    "started": "2026-12-01T00:00:00Z", "ended": "2026-12-05T00:00:00Z",
                }), encoding="utf-8")
            merged_at = {1: "2026-12-01T01:30:00Z", 2: "2026-12-01T02:00:00Z"}
            self.assertEqual([job["minutes"] for job in values.read_jobs(Path(folder), merged_at)], [90, 120])


class ColumnsOfPullRequest(unittest.TestCase):
    def test_branch_of_the_factory_without_a_job_is_not_by_hand(self):
        pull_request = {"number": 1, "headRefName": "factory/1-a", "author": {"is_bot": False}}
        self.assertEqual(values.columns_of_pull_request(pull_request, {}), {values.FACTORY, values.ALL})


if __name__ == "__main__":
    unittest.main()
