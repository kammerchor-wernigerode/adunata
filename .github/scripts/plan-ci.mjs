import { execFileSync } from "node:child_process";
import { appendFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { exceptionsWithBuild, pathsOfSite, pathsWithoutBuild } from "./ci-paths.mjs";

const draftPlatforms = [{ system: "x86_64-linux", runner: "ubuntu-24.04", image: false, vm_test: false }];
const allPlatforms = [
  { system: "x86_64-linux", runner: "ubuntu-24.04", image: true, vm_test: true },
  { system: "aarch64-linux", runner: "ubuntu-24.04-arm", image: true, vm_test: false },
];

function isListed(path, entries) {
  return entries.some((entry) => (entry.endsWith("/") ? path.startsWith(entry) : path === entry));
}

function needsBuild(path) {
  return isListed(path, exceptionsWithBuild) || !isListed(path, pathsWithoutBuild);
}

export function planJobs(changedPaths, isDraft) {
  const isUnknown = changedPaths.length === 0;
  const build = isUnknown || changedPaths.some(needsBuild);
  return {
    quick_checks: !build,
    site: isUnknown || changedPaths.some((path) => isListed(path, pathsOfSite)),
    build,
    e2e: build && !isDraft,
    platforms: { include: isDraft ? draftPlatforms : allPlatforms },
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

function followsPassedCommit({ EVENT, HEAD, BEFORE, BEFORE_PASSED }, git) {
  return EVENT === "pull_request" && BEFORE_PASSED === "true" && isAncestor(BEFORE, HEAD, git);
}

function rangeOf(event, git) {
  const { EVENT, BASE, HEAD, BEFORE, AFTER } = event;
  if (followsPassedCommit(event, git)) return `${BEFORE}..${HEAD}`;
  if (EVENT === "pull_request") return `${BASE}...${HEAD}`;
  if (EVENT !== "push" || /^0*$/.test(BEFORE)) return undefined;
  git("merge-base", "--is-ancestor", BEFORE, AFTER);
  return `${BEFORE}..${AFTER}`;
}

export function findChangedPaths(event, git) {
  try {
    const range = rangeOf(event, git);
    if (range === undefined) return [];
    return git("diff", "--name-only", "--no-renames", "-z", range).split("\0").filter(Boolean);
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
    ...planJobs(changedPaths, process.env.DRAFT === "true"),
  };
  const outputs = Object.entries(plan).map(([name, value]) => `${name}=${JSON.stringify(value)}`);
  const paths = changedPaths.length === 0 ? ["unknown, so everything that builds runs"] : changedPaths.map((path) => JSON.stringify(path));
  console.log(["Changed paths:", ...paths, "", "Plan:", ...outputs].join("\n"));
  appendFileSync(process.env.GITHUB_OUTPUT, `${outputs.join("\n")}\n`);
}

if (realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) main();
