import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:net";

const project = `adunata-update-${process.pid}`;
const container = `${project}-server`;

function docker(...parameters) {
  return execFileSync("docker", parameters, {
    encoding: "utf8",
    env: { ...process.env, POSTGRES_PORT: "0" },
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
}

function compose(...parameters) {
  return docker("compose", "--project-name", project, ...parameters);
}

function query(sql) {
  return compose("exec", "-T", "postgres", "psql", "--username=adunata", "--no-psqlrc", "--tuples-only", "--no-align", `--command=${sql}`);
}

function newestMigration() {
  return Number(query("SELECT max(version) FROM _sqlx_migrations"));
}

function oldestSupportedMigration() {
  return Number(query("SELECT oldest_version FROM configuration.schema_compatibility"));
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function logsOfContainer() {
  return execFileSync("sh", ["-c", `docker logs ${container} 2>&1`], { encoding: "utf8" });
}

async function untilHealthy(url) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const answer = await fetch(`${url}/api/health`).catch(() => undefined);
    if (answer?.ok) return;
    if (docker("inspect", "--format={{.State.Running}}", container) !== "true") break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error("The server did not become healthy.");
}

async function signIn(url) {
  const secret = /\/sign-in#([0-9a-f]{64})/.exec(logsOfContainer())?.[1];
  assert.ok(secret, "The log of the server holds no sign-in link.");
  const answer = await fetch(`${url}/api/sessions`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
  assert.equal(answer.status, 201, "The sign-in link of the log did not start a session.");
  return answer.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
}

async function withServer(image, act) {
  const database = compose("port", "postgres", "5432");
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const settings = {
    ADNT_HTTP_LISTEN_ADDRESS: `127.0.0.1:${port}`,
    ADNT_HTTP_PUBLIC_URL: url,
    ADNT_DATABASE_URL: `postgres://adunata:adunata@${database}/adunata`,
    ADNT_SMTP_HOST: "127.0.0.1",
    ADNT_SMTP_ENCRYPTION: "none",
    ADNT_MAIL_SENDER: "Adunata <adunata@example.org>",
    ADNT_LOCALIZATION_TIME_ZONE: "Europe/Berlin",
  };
  const environment = Object.entries(settings).flatMap(([name, value]) => ["--env", `${name}=${value}`]);
  docker("create", "--name", container, "--network", "host", ...environment, image, "adunata", "serve", "--local");
  try {
    docker("start", container);
    await untilHealthy(url);
    const cookie = await signIn(url);
    await act(async (method, path, body) => {
      const answer = await fetch(`${url}/api${path}`, {
        method,
        headers: { Cookie: cookie, Origin: url, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      const text = await answer.text();
      assert.ok(answer.ok, `${method} ${path} answered with ${answer.status}: ${text}`);
      return text && JSON.parse(text);
    });
    docker("stop", container);
  } catch (error) {
    console.error(logsOfContainer());
    throw error;
  } finally {
    docker("rm", "--force", container);
  }
}

const day = `${new Date().getUTCFullYear() + 1}-06-15`;
const member = { firstName: "Grace", lastName: "Hopper", mail: "grace@example.org", language: "en" };
const response = { status: "accepted", beds: "offer", bedCount: 2, car: "none", comment: "I bring a cake." };

async function writeData(request) {
  const { id: memberId } = await request("POST", "/members", member);
  await request("POST", "/sections", { name: "Alto", memberIds: [memberId] });
  const { id: projectId } = await request("POST", "/projects", { name: "Summer concert" });
  const { id: gatheringId } = await request("POST", "/gatherings", {
    title: "Rehearsal",
    places: ["Wernigerode"],
    start: { date: day },
    end: { date: day },
    projectIds: [projectId],
  });
  await request("POST", `/projects/${projectId}/line-up`, { memberIds: [memberId] });
  const [invitation] = await request("GET", `/gatherings/${gatheringId}/invitations`);
  await request("PUT", `/invitations/${invitation.id}/response`, response);
  return { projectId, gatheringId };
}

async function checkData(request, { projectId, gatheringId }) {
  const stored = (await request("GET", "/members")).find(({ mail }) => mail === member.mail);
  assert.ok(stored, "The member is missing.");
  const section = (await request("GET", "/sections")).find(({ id }) => id === stored.sectionId);
  const gathering = await request("GET", `/gatherings/${gatheringId}`);
  const [row] = (await request("GET", `/gatherings/${gatheringId}/overview`)).rows;
  assert.ok(row, "The invitation is missing.");
  const lineUp = await request("GET", `/projects/${projectId}/line-up`);
  assert.deepEqual(
    {
      name: [stored.firstName, stored.lastName],
      language: stored.language,
      active: stored.active,
      section: section?.name,
      title: gathering.title,
      places: gathering.places,
      days: [gathering.start.date, gathering.end.date],
      projects: gathering.projects.map(({ name }) => name),
      lineUp: lineUp.map(({ firstName, lastName }) => [firstName, lastName]),
      invited: [row.firstName, row.lastName],
      response: Object.fromEntries(Object.keys(response).map((key) => [key, row[key]])),
    },
    {
      name: [member.firstName, member.lastName],
      language: member.language,
      active: true,
      section: "Alto",
      title: "Rehearsal",
      places: ["Wernigerode"],
      days: [day, day],
      projects: ["Summer concert"],
      lineUp: [[member.firstName, member.lastName]],
      invited: [member.firstName, member.lastName],
      response,
    },
  );
}

async function testUpdate(releasedImage, newImage) {
  console.log(`Fill the database with ${releasedImage}.`);
  let ids;
  const check = (request) => checkData(request, ids);
  await withServer(releasedImage, async (request) => {
    ids = await writeData(request);
    await check(request);
  });
  const releasedMigration = newestMigration();

  console.log(`Update to ${newImage}.`);
  await withServer(newImage, check);
  console.log(`The data is complete after the update from migration ${releasedMigration} to ${newestMigration()}.`);

  if (oldestSupportedMigration() > releasedMigration) {
    console.log(`The new schema supports migration ${oldestSupportedMigration()} and newer, so nobody can return to ${releasedImage}.`);
    return;
  }
  console.log(`Return to ${releasedImage}.`);
  await withServer(releasedImage, check);
  console.log(`Update to ${newImage} again.`);
  await withServer(newImage, check);
}

const [releasedImage, newImage] = process.argv.slice(2);
if (!newImage) throw new Error("usage: test-update.mjs <image of the release> <new image>");
try {
  compose("up", "--detach", "--wait", "postgres");
  await testUpdate(releasedImage, newImage);
} finally {
  compose("down", "--volumes");
}
