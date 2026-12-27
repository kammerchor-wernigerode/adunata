import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const projectFiles = ["package.json", "pnpm-workspace.yaml"];

export function packageOf(selector) {
  return selector.replace(/^.*[^@<>=\s|]>(?!=)/, "").replace(/(?<=.)@.*$/, "");
}

function runPnpm(directory, args) {
  const { error, status, stdout, stderr } = spawnSync("pnpm", args, {
    cwd: directory,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (error) {
    throw error;
  }
  return { status, stdout, failure: `pnpm ${args.join(" ")} failed:\n${stdout}${stderr}` };
}

function pnpm(directory, ...args) {
  const { status, stdout, failure } = runPnpm(directory, args);
  if (status !== 0) {
    throw new Error(failure);
  }
  return stdout;
}

function advisories(directory) {
  const { stdout, failure } = runPnpm(directory, ["audit", "--json"]);
  let report;
  try {
    report = JSON.parse(stdout);
  } catch (error) {
    throw new Error(failure, { cause: error });
  }
  if (typeof report.advisories !== "object" || report.advisories === null) {
    throw new Error(failure);
  }
  return Object.values(report.advisories);
}

function vulnerablePackagesWithoutOverrides() {
  const directory = mkdtempSync(join(tmpdir(), "check-overrides-"));
  try {
    projectFiles.forEach((file) => copyFileSync(file, join(directory, file)));
    pnpm(directory, "config", "delete", "--location=project", "overrides");
    pnpm(directory, "install", "--lockfile-only");
    return new Set(advisories(directory).map((advisory) => advisory.module_name));
  } finally {
    rmSync(directory, { recursive: true });
  }
}

function setting(name) {
  return JSON.parse(pnpm(".", "config", "get", name, "--json"));
}

function obsoleteOverrides() {
  const selectors = Object.keys(setting("overrides") ?? {});
  if (selectors.length === 0) {
    return [];
  }
  const vulnerable = vulnerablePackagesWithoutOverrides();
  return selectors
    .filter((selector) => !vulnerable.has(packageOf(selector)))
    .map((selector) => `${selector} under overrides, because its package has no advisory without it`);
}

function releaseTime(exclusion) {
  const [, name, version] = exclusion.match(/^(.+)@(\d+\.\d+\.\d+[^\s|]*)$/) ?? [];
  if (!name) {
    throw new Error(`${exclusion} under minimumReleaseAgeExclude names no exact version`);
  }
  const time = Date.parse(JSON.parse(pnpm(".", "view", name, "time", "--json"))[version]);
  if (Number.isNaN(time)) {
    throw new Error(`the registry knows no release ${exclusion}`);
  }
  return time;
}

function obsoleteExclusions() {
  const oldEnough = Date.now() - (setting("minimumReleaseAge") ?? 0) * 60_000;
  return (setting("minimumReleaseAgeExclude") ?? [])
    .filter((exclusion) => releaseTime(exclusion) <= oldEnough)
    .map((exclusion) => `${exclusion} under minimumReleaseAgeExclude, because the release is old enough`);
}

function check() {
  const obsolete = [...obsoleteOverrides(), ...obsoleteExclusions()];
  if (obsolete.length === 0) {
    console.log("overrides ok");
    return;
  }
  console.error(`Obsolete entries of pnpm-workspace.yaml:\n${obsolete.join("\n")}`);
  process.exitCode = process.env.GITHUB_EVENT_NAME === "pull_request" ? 0 : 1;
}

if (import.meta.main) {
  check();
}
