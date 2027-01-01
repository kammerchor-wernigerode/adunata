import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { findChangedPaths, planJobs } from "./plan-ci.mjs";

const commit = "a".repeat(40);
const push = { EVENT: "push", BEFORE: "b".repeat(40), AFTER: commit };

function jobsFor(...changedPaths) {
  const plan = planJobs(changedPaths, false);
  assert.equal(plan.checks, plan.build);
  return ["quick_checks", "site", "build", "e2e"].filter((job) => plan[job]);
}

test("one path that a build reads among others starts the full run", () => {
  assert.deepEqual(jobsFor("README.md", "server/src/main.rs"), ["build", "e2e"]);
});

test("a path that no list names starts the full run", () => {
  assert.deepEqual(jobsFor("new-folder/file"), ["build", "e2e"]);
});

test("paths without a build start only the quick checks", () => {
  assert.deepEqual(jobsFor("README.md", "openspec/changes/demo/design.md", ".github/workflows/review.yaml"), ["quick_checks"]);
});

test("a file matches only by its whole path and a folder only from the root", () => {
  for (const path of ["README.md.txt", "client/README.md", "client/docs/page.md", "site-map.txt"]) {
    assert.deepEqual(jobsFor(path), ["build", "e2e"], path);
  }
});

test("exceptions inside folders without a build start the full run", () => {
  for (const path of ["docs/operating/installation.md", "docs/operating/configuration.md", ".github/workflows/publish.yaml", ".github/scripts/start-image.sh"]) {
    assert.ok(jobsFor(path).includes("build"), path);
  }
});

test("the site is built for its own files and for files that its license check reads", () => {
  assert.deepEqual(jobsFor("site/src/pages/index.astro"), ["quick_checks", "site"]);
  assert.deepEqual(jobsFor("server/deny.toml"), ["site", "build", "e2e"]);
});

test("a draft builds one platform without image, VM test and end-to-end tests", () => {
  const plan = planJobs(["server/src/main.rs"], true);
  assert.equal(plan.e2e, false);
  assert.deepEqual(plan.platforms.include.map(({ system, image, vm_test }) => [system, image, vm_test]), [["x86_64-linux", false, false]]);
  assert.deepEqual(targetsOf(plan.check_targets), ["serverTests x86_64-linux", "otherChecks x86_64-linux"]);
});

const targetsOf = ({ include }) => include.map(({ target, system }) => `${target} ${system}`);

test("a pull request spreads every check over jobs of their own and every other run keeps them in the job that saves the Nix store", () => {
  const pullRequest = planJobs(["server/src/main.rs"], false);
  assert.deepEqual(targetsOf(pullRequest.platforms), [" x86_64-linux", " aarch64-linux"]);
  assert.deepEqual(targetsOf(pullRequest.check_targets), [
    "serverTests x86_64-linux",
    "otherChecks x86_64-linux",
    "serverTests aarch64-linux",
    "otherChecks aarch64-linux",
    "nixosVmTest x86_64-linux",
  ]);
  const main = planJobs(["server/src/main.rs"], false, true);
  assert.equal(main.checks, false);
  assert.deepEqual(targetsOf(main.platforms), ["integration x86_64-linux", "integration aarch64-linux"]);
  assert.deepEqual(main.platforms.include.map(({ vm_test }) => vm_test), [true, false]);
});

test("every platform sets each matrix value that ci.yaml reads, or a step would skip without an error", () => {
  const workflow = readFileSync(new URL("../workflows/ci.yaml", import.meta.url), "utf8");
  const read = new Set([...workflow.matchAll(/\bmatrix\.(\w+)/g)].map((match) => match[1]));
  assert.ok(read.size > 0);
  for (const plan of [planJobs([], true), planJobs([], false), planJobs([], false, true)]) {
    for (const platform of plan.platforms.include) {
      assert.deepEqual(new Set(Object.keys(platform)), read);
    }
    for (const check of plan.check_targets.include) {
      assert.deepEqual(new Set([...Object.keys(check), "image"]), read);
    }
  }
});

test("unknown changes start every job that builds", () => {
  assert.deepEqual(jobsFor(), ["site", "build", "e2e"]);
});

test("a pull request compares with the merge base and keeps paths with special characters", () => {
  const git = (...args) => {
    assert.equal(args.at(-1), "base...head");
    return "docs/übersicht.md\0docs/a b.md\0";
  };
  assert.deepEqual(findChangedPaths({ EVENT: "pull_request", BASE: "base", HEAD: "head" }, git), ["docs/übersicht.md", "docs/a b.md"]);
});

function jobsAfterPush({ verdicts = "success", events = "labeled", isAncestor = true, sinceBefore = "README.md\0" }) {
  const git = (command, ...args) => {
    if (command === "merge-base") {
      if (!isAncestor) throw new Error("no ancestor");
      return "";
    }
    return { "before..head": sinceBefore, "base...head": "server/src/main.rs\0README.md\0" }[args.at(-1)];
  };
  const event = { EVENT: "pull_request", BASE: "base", HEAD: "head", BEFORE: "before", VERDICTS_OF_BEFORE: verdicts, PULL_REQUEST_EVENTS: events };
  return jobsFor(...findChangedPaths(event, git));
}

test("a push of texts after a commit that passed starts only the quick checks", () => {
  assert.deepEqual(jobsAfterPush({}), ["quick_checks"]);
});

test("a push of code after a commit that passed starts the full run", () => {
  assert.deepEqual(jobsAfterPush({ sinceBefore: "client/src/main.tsx\0" }), ["build", "e2e"]);
});

test("a push of texts starts the full run when the earlier code is unchecked, rewritten or compared with another base", () => {
  for (const verdicts of ["", "failure", "none", "success\nfailure"]) {
    assert.deepEqual(jobsAfterPush({ verdicts }), ["build", "e2e"], verdicts);
  }
  assert.deepEqual(jobsAfterPush({ isAncestor: false }), ["build", "e2e"]);
  assert.deepEqual(jobsAfterPush({ events: "labeled base_ref_changed" }), ["build", "e2e"]);
  assert.deepEqual(jobsAfterPush({ events: "automatic_base_change_succeeded" }), ["build", "e2e"]);
});

test("a push without a changed file counts the whole pull request", () => {
  const git = (command, ...args) => (command === "diff" && args.at(-1) === "base...head" ? "README.md\0" : "");
  const event = { EVENT: "pull_request", BASE: "base", HEAD: "head", BEFORE: "before", VERDICTS_OF_BEFORE: "success" };
  assert.deepEqual(findChangedPaths(event, git), ["README.md"]);
});

test("changes are unknown for a new branch, a rewritten history and a run by hand", () => {
  const paths = () => "README.md\0";
  const rewritten = (command) => {
    if (command === "merge-base") throw new Error("no ancestor");
    return paths();
  };
  assert.deepEqual(findChangedPaths(push, paths), ["README.md"]);
  assert.deepEqual(findChangedPaths({ ...push, BEFORE: "0".repeat(40) }, paths), []);
  assert.deepEqual(findChangedPaths(push, rewritten), []);
  assert.deepEqual(findChangedPaths({ EVENT: "workflow_dispatch" }, paths), []);
});
