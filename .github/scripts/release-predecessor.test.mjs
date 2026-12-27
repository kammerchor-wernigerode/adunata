import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("release-predecessor.mjs", import.meta.url));
const record = "nix/previous-release.json";

function repository(t) {
  const root = mkdtempSync(join(tmpdir(), "release-predecessor-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = {
    PATH: process.env.PATH,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_SYSTEM: "/dev/null",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.org",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.org",
  };
  const git = (...parameters) => execFileSync("git", parameters, { cwd: root, env, encoding: "utf8" }).trim();
  git("init", "--quiet");
  return {
    git,
    commit(files) {
      for (const [path, content] of Object.entries(files)) {
        mkdirSync(dirname(join(root, path)), { recursive: true });
        writeFileSync(join(root, path), content);
      }
      git("add", "--all");
      git("commit", "--quiet", "--allow-empty", "--message", "Change");
      return git("rev-parse", "HEAD");
    },
    run(...parameters) {
      const { status, stderr } = spawnSync(process.execPath, [script, ...parameters], { cwd: root, env, encoding: "utf8" });
      return { status, message: stderr };
    },
  };
}

function withFirstRelease(t) {
  const project = repository(t);
  const first = project.commit({ "server/migrations/0001_first.sql": "SELECT 1;" });
  project.git("tag", "--annotate", "--message", "Release", "v2.1.0");
  return { ...project, first };
}

test("a patch release may change code and add a waiting migration", (t) => {
  const { commit, run } = withFirstRelease(t);
  commit({ "server/src/main.rs": "fn main() {}", "server/migrations/waiting/2_3_drop.sql": "SELECT 2;" });
  assert.deepEqual(run("migrations", "2.1.1", "HEAD"), { status: 0, message: "" });
});

test("a patch release with another migration is refused by name", (t) => {
  for (const [path, content] of [
    ["server/migrations/0002_second.sql", "SELECT 2;"],
    ["server/migrations/0001_first.sql", "SELECT 3;"],
  ]) {
    const { commit, run } = withFirstRelease(t);
    commit({ [path]: content });
    for (const version of ["2.1.1", "2.1.1-rc.1"]) {
      const { status, message } = run("migrations", version, "HEAD");
      assert.equal(status, 1, version);
      assert.match(message, new RegExp(path));
      assert.match(message, /has to raise the minor version/);
    }
    assert.equal(run("migrations", "2.2.0", "HEAD").status, 0);
  }
});

test("a patch release without the first release of its minor version is refused", (t) => {
  const { run } = withFirstRelease(t);
  const { status, message } = run("migrations", "2.2.1", "HEAD");
  assert.equal(status, 1);
  assert.match(message, /v2\.2\.0/);
});

test("the checks have to use the first release of the newest stable minor version", (t) => {
  const { git, commit, run, first } = withFirstRelease(t);
  commit({});
  git("tag", "v2.1.1");
  git("tag", "v2.2.0-rc.1");
  commit({ [record]: JSON.stringify({ tag: "v2.1.0", commit: first }) });
  for (const version of ["2.1.2", "2.2.0-rc.2", "2.2.0", "3.0.0"]) {
    assert.deepEqual(run("tests", version, "HEAD"), { status: 0, message: "" }, version);
  }

  const second = commit({});
  git("tag", "v2.10.0");
  const outdated = run("tests", "2.11.0", "HEAD");
  assert.equal(outdated.status, 1);
  assert.match(outdated.message, new RegExp(`v2\\.10\\.0.*${second}`));
  assert.equal(run("tests", "2.10.0", "HEAD").status, 0);
});

test("a tag with another commit than the checks used is refused", (t) => {
  const { commit, run, first } = withFirstRelease(t);
  const other = commit({ [record]: "{}" });
  commit({ [record]: JSON.stringify({ tag: "v2.1.0", commit: other }) });
  const { status, message } = run("tests", "2.2.0", "HEAD");
  assert.equal(status, 1);
  assert.match(message, new RegExp(first));
});

test("checks without a predecessor are refused once a stable release exists", (t) => {
  const { run } = withFirstRelease(t);
  const { status, message } = run("tests", "2.2.0", "HEAD");
  assert.equal(status, 1);
  assert.match(message, /v2\.1\.0.*is missing/);
});

test("the first stable release needs no predecessor", (t) => {
  const { git, commit, run } = repository(t);
  commit({});
  git("tag", "v1.0.0-rc.1");
  git("tag", "v1.0.0");
  assert.deepEqual(run("tests", "1.0.0", "HEAD"), { status: 0, message: "" });
});

const manifest = (version) => ({
  "server/Cargo.toml": `[workspace]\nmembers = ["."]\n\n[package] # server\nname = "adunata"\nkeywords = ["ensemble"]\nversion = "${version}"\n\n[dependencies.other]\nversion = "9.9.9"\n`,
});

test("a pull request that raises the version is refused before the release would be", (t) => {
  const { git, commit, run, first } = withFirstRelease(t);
  const base = commit(manifest("2.1.0"));
  commit({ "server/migrations/0002_second.sql": "SELECT 2;" });
  assert.deepEqual(run("raise", base, "HEAD"), { status: 0, message: "" }, "no raise");

  commit(manifest("2.1.1"));
  assert.match(run("raise", base, "HEAD").message, /0002_second\.sql/);

  commit(manifest("2.2.0"));
  assert.match(run("raise", base, "HEAD").message, /v2\.1\.0.*is missing/);

  commit({ [record]: JSON.stringify({ tag: "v2.1.0", commit: first, skippedTests: ["a::integration::b"] }) });
  assert.deepEqual(run("raise", base, "HEAD"), { status: 0, message: "" });
  assert.equal(git("status", "--short"), "");
});

test("a commit that does not exist is no passed check", (t) => {
  const { run } = withFirstRelease(t);
  for (const command of ["migrations", "released", "tests", "raise"]) {
    assert.equal(run(command, "2.1.1", "missing").status, 2, command);
  }
});

test("a release that changes or lacks a released migration is refused by name", (t) => {
  for (const change of [
    ({ commit }) => commit({ "server/migrations/0001_first.sql": "SELECT 3;" }),
    ({ git, commit }) => {
      git("rm", "--quiet", "server/migrations/0001_first.sql");
      commit({});
    },
  ]) {
    const project = withFirstRelease(t);
    change(project);
    for (const version of ["2.1.1", "2.2.0", "3.0.0-rc.1"]) {
      const { status, message } = project.run("released", version, "HEAD");
      assert.equal(status, 1, version);
      assert.match(message, /0001_first\.sql/);
    }
  }
});

test("a release may add migrations to the released ones", (t) => {
  const { commit, run } = withFirstRelease(t);
  commit({ "server/migrations/0002_second.sql": "SELECT 2;" });
  for (const version of ["2.1.1", "2.2.0"]) {
    assert.deepEqual(run("released", version, "HEAD"), { status: 0, message: "" }, version);
  }
});

test("the first stable release has no released migrations to keep", (t) => {
  const { git, commit, run } = repository(t);
  commit({ "server/migrations/0001_first.sql": "SELECT 1;" });
  git("tag", "v1.0.0-rc.1");
  commit({ "server/migrations/0001_first.sql": "SELECT 2;" });
  assert.deepEqual(run("released", "1.0.0", "HEAD"), { status: 0, message: "" });
});
