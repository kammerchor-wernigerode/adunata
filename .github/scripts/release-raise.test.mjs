import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { raised } from "./release-raise.mjs";

for (const name of Object.keys(process.env)) {
  if (name.startsWith("GIT_")) delete process.env[name];
}
Object.assign(process.env, {
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_SYSTEM: "/dev/null",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.org",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.org",
});

async function cloneOf(t, prepare = () => {}, ...options) {
  const folder = mkdtempSync(join(tmpdir(), "release-raise-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const gitIn = (name) => (...parameters) => execFileSync("git", parameters, { cwd: join(folder, name), encoding: "utf8" });
  execFileSync("git", ["init", "--quiet", "--initial-branch=main", join(folder, "origin")]);
  const origin = gitIn("origin");
  origin("commit", "--quiet", "--allow-empty", "--message", "First");
  prepare(origin);
  execFileSync("git", ["clone", "--quiet", ...options, join(folder, "origin"), join(folder, "clone")]);
  for (const script of ["release-raise.mjs", "semver.mjs"]) {
    cpSync(fileURLToPath(new URL(script, import.meta.url)), join(folder, "clone/.github/scripts", script), { recursive: true });
  }
  const scripts = await import(pathToFileURL(join(folder, "clone/.github/scripts/release-raise.mjs")).href);
  gitIn("clone")("config", "column.ui", "always");
  return { ...scripts, origin, git: gitIn("clone"), write: (path) => writeFileSync(join(folder, "clone", path), "") };
}

test("a work tree with a change that nobody committed is refused by name", async (t) => {
  const { requireCleanTreeAndTools, write } = await cloneOf(t);
  write("stray.txt");
  assert.throws(requireCleanTreeAndTools, /Commit or remove[^]*stray\.txt/);
});

test("a branch that lacks a commit of main is refused", async (t) => {
  const { fetchOrigin, origin } = await cloneOf(t);
  origin("commit", "--quiet", "--allow-empty", "--message", "Second");
  assert.throws(() => fetchOrigin("2027.1.0"), /lacks commits of origin\/main/);
});

test("a stable tag that origin lacks is refused with the command that deletes it", async (t) => {
  const { fetchOrigin, git } = await cloneOf(t);
  git("tag", "v2027.1.0");
  git("tag", "v2027.1.1");
  assert.throws(() => fetchOrigin("2027.2.0"), /git tag --delete v2027\.1\.0 v2027\.1\.1$/);
});

test("a clone of one branch with an outdated tag and tags that no check counts is accepted", async (t) => {
  const prepare = (origin) => {
    origin("tag", "v2027.0.0");
    origin("branch", "topic");
  };
  const { fetchOrigin, origin, git } = await cloneOf(t, prepare, "--single-branch", "--branch", "topic");
  origin("tag", "--force", "--annotate", "--message", "Release", "v2027.0.0");
  git("tag", "v2027.1.0-rc.1");
  git("tag", "v-backup");
  git("tag", "v2027.01.0");
  fetchOrigin("2027.1.0");
  assert.equal(git("rev-parse", "v2027.0.0"), origin("rev-parse", "v2027.0.0"));
  assert.throws(() => fetchOrigin("2027.0.0"), /v2027\.0\.0 exists already[^]*on origin and here/);
  assert.throws(() => fetchOrigin("2027.1.0-rc.1"), /git tag --delete v2027\.1\.0-rc\.1, because origin does not have it/);
});

test("minor, patch and an explicit version raise as the guide says", () => {
  for (const [version, argument, year, expected] of [
    ["2027.3.1", "minor", 2028, "2028.0.0"],
    ["2027.3.1", "minor", 2027, "2027.4.0"],
    ["2028.0.0", "minor", 2027, "2028.1.0"],
    ["2027.3.1", "patch", 2027, "2027.3.2"],
    ["2027.3.0", "patch", 2028, "2027.3.1"],
    ["0.0.0", "minor", 2027, "2027.0.0"],
    ["2027.3.0", "2027.4.0", 2027, "2027.4.0"],
    ["0.0.0", "2027.0.0-rc.1", 2027, "2027.0.0-rc.1"],
    ["2027.4.0-rc.1", "2027.4.0", 2028, "2027.4.0"],
    ["2027.3.0", "2028.0.0", 2027, "2028.0.0"],
    ["2027.3.0", "2029.0.0", 2029, "2029.0.0"],
  ]) {
    assert.equal(raised(version, argument, year), expected, `${argument} of ${version} in ${year}`);
  }
});

test("a raise that nobody could take back or that nobody decided is refused", () => {
  for (const [version, argument, refusal] of [
    ["2027.4.0-rc.1", "minor", /is a pre-release/],
    ["2027.4.0-rc.1", "patch", /is a pre-release/],
    ["2027.4.0", "2027.4.0", /not higher/],
    ["2027.4.0", "2027.4.0-rc.1", /not higher/],
    ["2027.4.0", "2072.0.0", /neither the year/],
    ["2025.4.0", "2026.0.0", /neither the year/],
    ["0.0.0", "0.1.0", /is neither the year 2027 nor/],
    ["2027.4.0", "major", /no version/],
    ["2027.4.0", "v2027.5.0", /no version/],
  ]) {
    assert.throws(() => raised(version, argument, 2027), refusal, `${argument} of ${version}`);
  }
});
