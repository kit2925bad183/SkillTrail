import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, request } from "node:http";
import {
  encryptionKeyHex,
  hostingSettings,
  renderServerKey,
} from "../server/hosting.mjs";

const host = "kit-example.onrender.com";
const origin = "https://" + host;
const bytes = Buffer.alloc(32, 251);
const setupKey = Buffer.alloc(32, 255).toString("base64");
const email = "owner@example.org";
const config = {
  RENDER: "true",
  RENDER_EXTERNAL_URL: origin,
  SKILLTRAIL_DB: "supabase",
  OWNER_EMAIL: email,
  NEXT_PUBLIC_SUPABASE_URL: "https://mock.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_testing",
  SUPABASE_SECRET_KEY: "sb_secret_only_for_offline_test",
  DATA_ENCRYPTION_KEY: bytes.toString("base64"),
  SKILLTRAIL_SETUP_KEY: setupKey,
  CRON_SECRET: Buffer.alloc(32, 127).toString("base64"),
};
test("Render accepts generated keys and retains the original encryption bytes", () => {
  assert.deepEqual(hostingSettings(config), { origin, invalid: [] });
  for (const encoding of ["hex", "base64", "base64url"])
    assert.equal(
      encryptionKeyHex(bytes.toString(encoding)),
      bytes.toString("hex"),
    );
  for (const invalid of [
    "",
    bytes.subarray(1).toString("base64"),
    "x".repeat(43),
    "x".repeat(65),
  ])
    assert.equal(encryptionKeyHex(invalid), "");
  assert(
    hostingSettings({ ...config, SKILLTRAIL_SETUP_KEY: bytes.toString("hex") })
      .invalid.length,
  );
  assert(
    hostingSettings({ ...config, RENDER_EXTERNAL_URL: "http://" + host })
      .invalid.length,
  );
  assert.equal(
    hostingSettings({ ...config, PUBLIC_ORIGIN: "https://custom.example.org/" })
      .origin,
    "https://custom.example.org",
  );
});

test("Render strips only paste wrappers and rejects public or malformed server credentials without displaying them", () => {
  const secret = config.SUPABASE_SECRET_KEY;
  for (const input of [
    secret,
    "  " + secret + "\n",
    "'" + secret + "'",
    'SUPABASE_SECRET_KEY = "' + secret + '"',
    "export SUPABASE_SECRET_KEY=" + secret,
  ]) {
    assert.equal(renderServerKey(input), secret);
  }
  const token = (role) =>
    "eyJ0ZXN0IjoxfQ." +
    Buffer.from(JSON.stringify({ role })).toString("base64url") +
    ".signature";
  assert.equal(renderServerKey(token("service_role")), token("service_role"));
  for (const [value, reason] of [
    [undefined, /is empty/],
    ["  ", /is empty/],
    [config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, /publishable/],
    [secret + "...", /masked/],
    ["sbp_this_is_a_test", /personal access/],
    ["SUPABASE_SECRET_KEY=" + secret + "\nOTHER=private", /multiple lines/],
    ["sample-do-not-disclose", /unrecognized format/],
    [token("anon"), /service role/],
  ]) {
    assert.throws(
      () => renderServerKey(value),
      (e) =>
        reason.test(e.message) &&
        (!value?.trim() || !e.message.includes(value)) &&
        !e.message.includes(secret),
    );
  }
});

function start(t, env) {
  const proc = spawn(
    process.execPath,
    ["--import", "./tests/mock-render.mjs", "server.mjs"],
    {
      env: { ...config, SystemRoot: process.env.SystemRoot, ...env },
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 15000,
    },
  );
  let output = "";
  const collect = (x) => {
    output += x;
  };
  proc.stdout.on("data", collect);
  proc.stderr.on("data", collect);
  const closed = once(proc, "close");
  t.after(async () => {
    if (proc.exitCode === null) proc.kill();
    await closed;
    for (const value of [
      config.SUPABASE_SECRET_KEY,
      config.CRON_SECRET,
      config.DATA_ENCRYPTION_KEY,
      setupKey,
      email,
      "#owner=",
    ])
      assert(!output.includes(value));
  });
  return { proc, closed, log: () => output };
}

test("Render rejects missing settings, database failures and mismatched keys before serving", async (t) => {
  for (const [input, reason] of [
    [{ SKILLTRAIL_DB: "local" }, /SKILLTRAIL_DB/],
    [{ OWNER_EMAIL: "" }, /OWNER_EMAIL/],
    [
      { SUPABASE_SECRET_KEY: config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
      /contains a publishable key/,
    ],
    [{ TEST_DATABASE: "denied" }, /HTTP 401.*denied/],
    [{ TEST_DATABASE: "table" }, /HTTP 404.*supabase.sql/],
    [{ TEST_DATABASE: "unavailable" }, /Supabase startup check failed/],
    [{ TEST_DATABASE: "mismatch" }, /Supabase startup check failed/],
  ]) {
    const { closed, log } = start(t, input);
    assert.equal((await closed)[0], 1);
    assert.match(log(), reason);
    assert.doesNotMatch(log(), /listening on port/);
  }
});

test("Render serves the built app, setup, role pages and same-origin API on one port", async (t) => {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const { proc, closed, log } = start(t, {
    PORT: String(port),
    SUPABASE_SECRET_KEY:
      ' SUPABASE_SECRET_KEY="' + config.SUPABASE_SECRET_KEY + '" ',
  });
  await Promise.race([once(proc.stdout, "data"), closed]);
  assert.match(log(), new RegExp("listening on port " + port));
  const send = (path, data, headers = {}) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          host: "127.0.0.1",
          port,
          path,
          method: data ? "POST" : "GET",
          headers: {
            host,
            origin,
            "Content-Type": "application/json",
            "X-SkillTrail": "web",
            ...headers,
          },
        },
        (res) => {
          let body = "";
          res.setEncoding("utf8");
          res.on("data", (part) => (body += part));
          res.on("end", () =>
            resolve({ body, status: res.statusCode, headers: res.headers }),
          );
        },
      );
      req.on("error", reject);
      req.end(data ? JSON.stringify(data) : undefined);
    });
  assert.equal(
    (await send("/healthz", null, { host: "localhost" })).body,
    "ok",
  );
  const root = await send("/");
  assert.equal(root.status, 200);
  assert.match(root.body, /id="root"/);
  assert.match(root.body, /rel="apple-touch-icon"/);
  const publicManifest = await send("/manifest.webmanifest");
  assert.match(
    publicManifest.headers["content-type"],
    /application\/manifest\+json/,
  );
  const webapp = JSON.parse(publicManifest.body);
  assert.equal(webapp.start_url, "/student.platform");
  assert.equal(webapp.display, "standalone");
  assert.equal(webapp.id, webapp.start_url);
  assert.deepEqual(
    webapp.icons.map((x) => x.sizes),
    ["192x192", "512x512", "512x512"],
  );
  assert(webapp.icons.some((x) => x.purpose === "maskable"));
  for (const { src } of webapp.icons)
    assert.equal((await send(src)).headers["content-type"], "image/png");
  for (const path of ["/setup", "/student.platform", "/s/sample-role_key"])
    assert.equal((await send(path)).body, root.body);
  const script = root.body.match(/src="(\/assets\/[^"]+\.js)"/)[1];
  assert.match((await send(script)).headers["content-type"], /javascript/);
  assert.equal((await send("/.env")).status, 404);
  assert.equal((await send("/", null, { host: "localhost" })).status, 400);
  assert.equal(
    (
      await send(
        "/api",
        { op: "config" },
        { origin: "https://other.example.org" },
      )
    ).status,
    400,
  );
  assert.equal(
    (await send("/api", { op: "config", setupKey: "wrong" })).status,
    400,
  );
  assert.equal((await send("/api", { op: "demo", setupKey })).status, 400);
  const cookies = new Map();
  async function api(op, fields = {}) {
    const res = await send(
      "/api",
      { op, ...fields },
      { cookie: [...cookies.values()].join("; ") },
    );
    assert.equal(res.status, 200, res.body);
    for (const secret of [
      config.SUPABASE_SECRET_KEY,
      config.DATA_ENCRYPTION_KEY,
      setupKey,
      config.CRON_SECRET,
    ])
      assert(!res.body.includes(secret));
    for (const header of res.headers["set-cookie"] || []) {
      if (header.startsWith("skilltrail="))
        assert.match(
          header,
          /HttpOnly; SameSite=Strict; Max-Age=28800; Secure/,
        );
      cookies.set(header.split("=")[0], header.split(";")[0]);
    }
    return JSON.parse(res.body);
  }
  const student = await api("config");
  assert.equal(student.role, "Student");
  assert(
    !student.ownerEmail &&
      !student.roleLinks &&
      !student.demo &&
      !student.setup,
  );
  const owner = await api("config", { setupKey });
  assert(owner.setup && !owner.demo);
  assert.equal(owner.ownerEmail, email);
  await api("emailCode", { flow: "setup", email, setupKey });
  const result = await api("setup", {
    email,
    setupKey,
    pin: "01234567",
    name: "Owner",
    password: "Testing only 2026",
  });
  const portal = result.data.roleLinks.Administrator;
  const ids = new Set([webapp.id]);
  for (const [role, key] of Object.entries(result.data.roleLinks)) {
    assert(!publicManifest.body.includes(key));
    if (role === "Student") continue;
    const reply = await send("/api?manifest=" + key);
    assert.equal(reply.status, 200);
    assert.equal(reply.headers["cache-control"], "no-store");
    assert.match(reply.headers["content-type"], /application\/manifest\+json/);
    assert.equal(reply.headers["set-cookie"], undefined);
    const app = JSON.parse(reply.body);
    assert.equal(app.name, "SkillTrail " + role);
    assert.equal(app.display, "standalone");
    assert.equal(app.start_url, "/s/" + key);
    assert.equal(app.id, app.start_url);
    assert.equal(app.scope, app.start_url);
    ids.add(app.id);
    assert.deepEqual(app.icons, webapp.icons);
    for (const secret of [
      setupKey,
      email,
      ...Object.values(result.data.roleLinks),
    ])
      if (secret !== key) assert(!reply.body.includes(secret));
  }
  assert.equal(ids.size, 7);
  for (const bad of [
    "",
    "Teacher",
    "x".repeat(24),
    portal + "&code=test",
    portal + "%2Fother",
  ]) {
    const reply = await send("/api?manifest=" + bad);
    assert.equal(reply.status, 400);
    assert(!reply.body.includes(portal));
  }
  assert(cookies.has("skilltrail"));
  const invalid = await send(
    "/api",
    { op: "config", setupKey: "wrong", resume: true },
    { cookie: [...cookies.values()].join("; ") },
  );
  assert.equal(invalid.status, 400);
  assert.match(JSON.parse(invalid.body).error, /Invalid setup key/);
  assert(!invalid.body.includes(portal));
  const resumed = await api("config", { setupKey, resume: true });
  assert.equal(resumed.data.me.role, "Administrator");
  assert.equal(resumed.data.roleLinks.Administrator, portal);
  assert.equal((await api("config", { portal })).signedIn, true);
  assert.equal((await api("config")).signedIn, false);
  assert.equal((await api("load", { portal })).data.me.role, "Administrator");
  assert.equal((await api("config", { setupKey })).setup, false);
});
