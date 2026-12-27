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
  git("config", "column.ui", "always");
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
      const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...parameters], { cwd: root, env, encoding: "utf8" });
      return { status, message: stderr, ...(stdout === "" ? {} : { warnings: stdout }) };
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
  "server/Cargo.toml": `[workspace]\nmembers = ["."]\n\n[workspace.package] # server\nkeywords = ["ensemble"]\nversion = "${version}" # note\n\n[package]\nname = "adunata"\nversion.workspace = true\n\n[dependencies.other]\nversion = "9.9.9"\n`,
});

test("a pull request that raises the version is refused before the release would be", (t) => {
  const { git, commit, run, first } = withFirstRelease(t);
  const base = commit({ ...manifest("2.1.0"), ...reference([host]) });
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

test("a base that names the version in the table of the package is compared too", (t) => {
  const { commit, run } = withFirstRelease(t);
  const base = commit({ "server/Cargo.toml": `[package]\nname = "adunata"\nversion = "2.1.0"\n`, ...reference([host]) });
  commit(manifest("2.2.0"));
  assert.match(run("raise", base, "HEAD").message, /v2\.1\.0.*is missing/);
});

test("all runs every check for a version that the commit does not name yet", (t) => {
  const { git, commit, run } = repository(t);
  commit({ ...reference([host]), "server/migrations/0001_first.sql": "SELECT 1;" });
  git("tag", "v2.1.0");
  const released = git("rev-parse", "HEAD");
  for (const [changes, version, refusal] of [
    [{}, "2.2.0", /v2\.1\.0.*is missing/],
    [{ [record]: JSON.stringify({ tag: "v2.1.0", commit: released }) }, "2.1.1", undefined],
    [reference([]), "2.2.0", /holds no row of settings/],
    [{ ...reference([host]), "server/migrations/0002_second.sql": "SELECT 2;" }, "2.1.1", /0002_second\.sql/],
    [{ "server/migrations/0001_first.sql": "SELECT 3;" }, "2.2.0", /v2\.1\.0 holds/],
  ]) {
    commit(changes);
    const { status, message } = run("all", version, "HEAD");
    assert.equal(status, refusal === undefined ? 0 : 1, message);
    if (refusal !== undefined) assert.match(message, refusal);
  }
});

test("a commit that does not exist is no passed check", (t) => {
  const { run } = withFirstRelease(t);
  for (const command of ["migrations", "released", "settings", "tests", "all", "raise"]) {
    assert.equal(run(command, "2.1.1", "missing").status, 2, command);
  }
});

const columns = ["Table", "Key", "Variable", "Required", "Default", "Meaning"];

function reference(settings, names = columns) {
  const row = (cells) => `|${cells.join("|")}|`;
  const rows = settings.map((setting) => {
    const [table, key] = setting.name.split(".");
    const cells = {
      Table: `\`${table}\``,
      Key: `\`${key}\``,
      Variable: `\`${setting.variable ?? `ADNT_${table}_${key}`.toUpperCase()}\``,
      Required: setting.required ?? "no",
      Default: setting.default ?? "",
      Meaning: setting.meaning ?? "Meaning.",
    };
    return row(names.map((name) => cells[name]));
  });
  const table = [row(names), row(names.map(() => "-")), ...rows].join("\n");
  return { "docs/operating/configuration.md": `# Configuration\n\n## Settings\n\n${table}\n\n## Secrets\n\n|Variable|Meaning|\n|-|-|\n|\`SSL_CERT_FILE\`|File.|\n` };
}

const host = { name: "smtp.host", required: "yes" };
const port = { name: "smtp.port", default: "`587`" };
const sender = { name: "mail.sender", required: "with the mail address" };

function withSettings(t, settings = [host, port, sender]) {
  const project = repository(t);
  project.commit(reference(settings));
  project.git("tag", "v2.1.0");
  return {
    ...project,
    check(after, names) {
      project.commit(reference(after, names));
      return project.run("settings", "2.1.1", "HEAD");
    },
  };
}

test("a patch release that removes or changes a setting is refused by name", (t) => {
  for (const [changed, expected] of [
    [[host, sender], /smtp\.port of v2\.1\.0 is missing/],
    [[host, { ...port, name: "mail.port" }, sender], /smtp\.port of v2\.1\.0 is missing/],
    [[host, { ...port, name: "smtp.submission-port" }, sender], /smtp\.port of v2\.1\.0 is missing/],
    [[host, { ...port, variable: "ADNT_PORT" }, sender], /smtp\.port has the variable "ADNT_PORT", but "ADNT_SMTP_PORT"/],
    [[host, { ...port, default: "`25`" }, sender], /smtp\.port has the default "25", but "587"/],
    [[host, { ...port, required: "yes" }, sender], /smtp\.port is required "yes", but "no"/],
    [[host, { ...port, required: "with the host" }, sender], /smtp\.port is required "with the host", but "no"/],
    [[host, port, { ...sender, required: "yes" }], /mail\.sender is required "yes", but "with the mail address"/],
    [[host, port, sender, { name: "http.public-url", required: "yes" }], /http\.public-url is new and required/],
  ]) {
    const { status, message } = withSettings(t).check(changed);
    assert.equal(status, 1, message);
    assert.match(message, expected);
    assert.match(message, /has to be a minor release/);
  }
});

test("a patch release may add, loosen and reword settings", (t) => {
  for (const changed of [
    [host, port, sender, { name: "smtp.username" }],
    [{ ...host, required: "no" }, port, { ...sender, required: "no" }],
    [{ ...host, meaning: "Another meaning with a \\| pipe and a | pipe." }, port, sender],
  ]) {
    assert.deepEqual(withSettings(t).check(changed), { status: 0, message: "" });
  }
});

test("a new or reworded condition passes with a warning that names the setting", (t) => {
  for (const [changed, name] of [
    [[host, port, sender, { name: "smtp.username", required: "with a password" }], /^::warning .*smtp\.username/],
    [[host, port, { ...sender, required: "with the host" }], /^::warning .*mail\.sender/],
  ]) {
    const { status, warnings } = withSettings(t).check(changed);
    assert.equal(status, 0);
    assert.match(warnings, name);
  }
});

test("a setting of an earlier patch release stays", (t) => {
  const { git, commit, run } = withSettings(t);
  commit(reference([host, port, sender, { name: "smtp.username" }]));
  git("tag", "v2.1.1");
  commit(reference([host, port, sender]));
  assert.match(run("settings", "2.1.2", "HEAD").message, /smtp\.username of v2\.1\.1 is missing/);
});

test("a later patch release repeats no warning about a setting that an earlier one shipped", (t) => {
  const { git, commit, run } = withSettings(t);
  commit(reference([host, port, sender, { name: "smtp.username", required: "with a password" }]));
  git("tag", "v2.1.1");
  commit({});
  assert.deepEqual(run("settings", "2.1.2", "HEAD"), { status: 0, message: "" });
});

test("a refused tag that stays hides no change of an earlier release", (t) => {
  const { git, commit, run } = withSettings(t);
  commit({ ...reference([host, sender]), "server/migrations/0001_first.sql": "SELECT 1;" });
  git("tag", "v2.1.1");
  commit({});
  assert.match(run("settings", "2.1.2", "HEAD").message, /smtp\.port of v2\.1\.0 is missing/);

  const project = withFirstRelease(t);
  project.commit({ "server/migrations/0001_first.sql": "SELECT 3;" });
  project.git("tag", "v2.1.1");
  project.commit({});
  assert.match(project.run("released", "2.1.2", "HEAD").message, /v2\.1\.0 holds:\n.*0001_first\.sql/);
});

test("a row may leave out the pipe at its end", (t) => {
  const { commit, run } = withSettings(t);
  const [content] = Object.values(reference([host, port, sender]));
  commit({ "docs/operating/configuration.md": content.replace(/Meaning\.\|\n\n## Secrets/, "Meaning.\n\n## Secrets") });
  assert.deepEqual(run("settings", "2.1.1", "HEAD"), { status: 0, message: "" });
});

test("a minor release with a table that no later release can read is refused", (t) => {
  const { commit, run } = withSettings(t);
  commit(reference([host], columns.filter((column) => column !== "Default")));
  const { status, message } = run("settings", "2.2.0", "HEAD");
  assert.equal(status, 1);
  assert.match(message, /lacks the column Default/);
});

test("a side without a table of settings is refused", (t) => {
  const empty = withSettings(t).check([]);
  assert.equal(empty.status, 1);
  assert.match(empty.message, /holds no row of settings/);

  const narrow = withSettings(t).check([host], columns.filter((column) => column !== "Default"));
  assert.equal(narrow.status, 1);
  assert.match(narrow.message, /lacks the column Default/);

  const short = withSettings(t);
  short.commit({ "docs/operating/configuration.md": `## Settings\n\n|${columns.join("|")}|\n|-|\n|\`smtp\`|\n` });
  assert.match(short.run("settings", "2.1.1", "HEAD").message, /lacks a cell/);

  const { git, commit, run } = repository(t);
  commit({});
  git("tag", "v2.1.0");
  commit(reference([host]));
  assert.match(run("settings", "2.1.1", "HEAD").message, /of v2\.1\.0 holds no row/);
});

test("settings stop no minor release, but a patch release needs its first release", (t) => {
  const { commit, run } = withSettings(t);
  commit(reference([host]));
  assert.deepEqual(run("settings", "2.2.0", "HEAD"), { status: 0, message: "" });
  const { status, message } = run("settings", "2.2.1", "HEAD");
  assert.equal(status, 1);
  assert.match(message, /v2\.2\.0/);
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
