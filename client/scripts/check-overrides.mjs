import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const projectFiles = ["package.json", "pnpm-workspace.yaml"];

export function packageOf(selector) {
  return selector.replace(/^.*[^@<>=\s|]>(?!=)/, "").replace(/(?<=.)@.*$/, "");
}

export function exactReleases(exclusion) {
  const [, name, versions] = exclusion.match(/^(.+?)@(\d.*)$/) ?? [];
  return name ? versions.split("||").map((version) => ({ name, version: version.trim() })) : [];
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

function setting(name) {
  return JSON.parse(pnpm(".", "config", "get", name, "--json"));
}

function without(selectors, overrides) {
  return Object.fromEntries(Object.entries(overrides).filter(([selector]) => !selectors.includes(selector)));
}

function isVulnerableWith(overrides, name) {
  const directory = mkdtempSync(join(tmpdir(), "check-overrides-"));
  try {
    projectFiles.forEach((file) => copyFileSync(file, join(directory, file)));
    pnpm(directory, "config", "delete", "--location=project", "patchedDependencies");
    pnpm(directory, "config", "set", "--location=project", "--json", "overrides", JSON.stringify(overrides));
    pnpm(directory, "install", "--lockfile-only");
    return advisories(directory).some((advisory) => advisory.module_name === name);
  } finally {
    rmSync(directory, { recursive: true });
  }
}

function obsoleteOverrides() {
  const overrides = setting("overrides") ?? {};
  const obsolete = [];
  for (const selector of Object.keys(overrides)) {
    if (!isVulnerableWith(without([...obsolete, selector], overrides), packageOf(selector))) {
      obsolete.push(selector);
    }
  }
  return obsolete.map((selector) => `${selector} under overrides, because its package has no advisory without it`);
}

function isOldEnough({ name, version }) {
  const released = Date.parse(JSON.parse(pnpm(".", "view", name, "time", "--json"))[version]);
  return !(released > Date.now() - (setting("minimumReleaseAge") ?? 0) * 60_000);
}

function obsoleteExclusions() {
  return (setting("minimumReleaseAgeExclude") ?? []).flatMap((exclusion) => {
    const releases = exactReleases(exclusion);
    if (releases.length === 0) {
      return [`${exclusion} under minimumReleaseAgeExclude, because it names no exact version`];
    }
    return releases
      .filter(isOldEnough)
      .map(({ name, version }) => `${name}@${version} under minimumReleaseAgeExclude, because the registry has no young release of it`);
  });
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
