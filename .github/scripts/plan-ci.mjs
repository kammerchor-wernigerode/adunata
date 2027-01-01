import { execFileSync } from "node:child_process";
import { appendFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { exceptionsWithBuild, pathsOfSite, pathsWithoutBuild } from "./ci-paths.mjs";

const x86 = { system: "x86_64-linux", runner: "ubuntu-24.04" };
const arm = { system: "aarch64-linux", runner: "ubuntu-24.04-arm" };
const checksOfEveryPlatform = ["serverTests", "otherChecks"];

function platformsFor(isDraft, buildsInOneJob) {
  if (isDraft) return [{ ...x86, target: "", image: false, vm_test: false }];
  const target = buildsInOneJob ? "integration" : "";
  return [
    { ...x86, target, image: true, vm_test: buildsInOneJob },
    { ...arm, target, image: true, vm_test: false },
  ];
}

function checksFor(isDraft) {
  const platforms = isDraft ? [x86] : [x86, arm];
  const checks = platforms.flatMap((platform) => checksOfEveryPlatform.map((target) => ({ ...platform, target, image: false, vm_test: false })));
  return isDraft ? checks : [...checks, { ...x86, target: "nixosVmTest", image: false, vm_test: true }];
}

function isListed(path, entries) {
  return entries.some((entry) => (entry.endsWith("/") ? path.startsWith(entry) : path === entry));
}

function needsBuild(path) {
  return isListed(path, exceptionsWithBuild) || !isListed(path, pathsWithoutBuild);
}

export function planJobs(changedPaths, isDraft, buildsInOneJob = false) {
  const isUnknown = changedPaths.length === 0;
  const build = isUnknown || changedPaths.some(needsBuild);
  return {
    quick_checks: !build,
    site: isUnknown || changedPaths.some((path) => isListed(path, pathsOfSite)),
    build,
    checks: build && !buildsInOneJob,
    e2e: build && !isDraft,
    platforms: { include: platformsFor(isDraft, buildsInOneJob) },
    check_targets: { include: checksFor(isDraft) },
  };
}

function isAncestor(commit, descendant, git) {
  try {
    git("merge-base", "--is-ancestor", commit, descendant);
    return true;
  } catch {
    return false;
  }
}

const changesOfBaseBranch = ["base_ref_changed", "automatic_base_change_succeeded"];

function followsPassedCommit({ EVENT, HEAD, BEFORE, VERDICTS_OF_BEFORE = "", PULL_REQUEST_EVENTS = "" }, git) {
  const verdicts = VERDICTS_OF_BEFORE.split(/\s+/).filter(Boolean);
  const passed = verdicts.length > 0 && verdicts.every((verdict) => verdict === "success");
  const keptBase = !PULL_REQUEST_EVENTS.split(/\s+/).some((name) => changesOfBaseBranch.includes(name));
  return EVENT === "pull_request" && passed && keptBase && isAncestor(BEFORE, HEAD, git);
}

function rangeOf(event, git) {
  const { EVENT, BASE, HEAD, BEFORE, AFTER } = event;
  if (EVENT === "pull_request") return `${BASE}...${HEAD}`;
  if (EVENT !== "push" || /^0*$/.test(BEFORE)) return undefined;
  git("merge-base", "--is-ancestor", BEFORE, AFTER);
  return `${BEFORE}..${AFTER}`;
}

function pathsIn(range, git) {
  return git("diff", "--name-only", "--no-renames", "-z", range).split("\0").filter(Boolean);
}

export function findChangedPaths(event, git) {
  try {
    if (followsPassedCommit(event, git)) {
      const pushed = pathsIn(`${event.BEFORE}..${event.HEAD}`, git);
      if (pushed.length > 0) return pushed;
    }
    const range = rangeOf(event, git);
    return range === undefined ? [] : pathsIn(range, git);
  } catch (error) {
    console.log(error.message);
    return [];
  }
}

function runGit(...args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function main() {
  const changedPaths = findChangedPaths(process.env, runGit);
  const plan = {
    follows_passed_commit: followsPassedCommit(process.env, runGit),
    ...planJobs(changedPaths, process.env.DRAFT === "true", process.env.EVENT !== "pull_request"),
  };
  const outputs = Object.entries(plan).map(([name, value]) => `${name}=${JSON.stringify(value)}`);
  const paths = changedPaths.length === 0 ? ["unknown, so everything that builds runs"] : changedPaths.map((path) => JSON.stringify(path));
  console.log(["Changed paths:", ...paths, "", "Plan:", ...outputs].join("\n"));
  appendFileSync(process.env.GITHUB_OUTPUT, `${outputs.join("\n")}\n`);
}

if (realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) main();
