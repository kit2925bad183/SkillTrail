import { hash } from "../server/campus.mjs";
import { mockSupabase } from "./mock-supabase.mjs";
process.env.DATA_ENCRYPTION_KEY = "9".repeat(64);
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
// Use a local HTTP request harness and a fully in-memory Supabase transport.
test("Hosted KIT setup, role links, cookies and cron survive a fresh function instance", async (t) => {
  const secret = "sb_secret_only_for_offline_test";
  const setupKey = "k".repeat(50),
    email = "owner@example.org";
  Object.assign(process.env, {
    VERCEL: "1",
    SKILLTRAIL_CODE_DELIVERY: "supabase",
    PUBLIC_ORIGIN: "https://kit.example.invalid",
    SKILLTRAIL_DB: "supabase",
    SKILLTRAIL_SETUP_KEY: setupKey,
    OWNER_EMAIL: email,
    SUPABASE_URL: "https://mock.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SUPABASE_SECRET_KEY: secret,
    CRON_SECRET: "mock_testing_secret_12345",
  });
  const external = global.fetch;
  const records = new Map();
  const mock = mockSupabase(email, records);
  const other = mockSupabase("different@example.org", records);
  let mismatched = false;
  let reads = 0,
    checks = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (new URL(url).hostname === "clist.by") {
      checks++;
      return Response.json({
        objects: [{ name: "codechef.com" }, { name: "leetcode.com" }],
      });
    }
    if (new URL(url).pathname.startsWith("/rest/") && opts.method === "GET")
      reads++;
    return mismatched && new URL(url).pathname === "/auth/v1/verify"
      ? other(url, opts)
      : mock(url, opts);
  });
  const server = createServer();
  let handler = (await import("../api/index.js")).default;
  server.on("request", async (req, res) => {
    // The hosted function may get parsed JSON instead of a request stream.
    if (req.method === "POST") {
      let content = "";
      for await (const chunk of req) content += chunk;
      req.body = JSON.parse(content);
    }
    req.headers.host = new URL(process.env.PUBLIC_ORIGIN).host;
    return handler(req, res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api";
  const cookies = new Map();
  async function send(body) {
    const r = await external(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "x-skilltrail": "web",
        origin: process.env.PUBLIC_ORIGIN,
        cookie: [...cookies.values()].join("; "),
      },
    });
    for (const c of r.headers.getSetCookie())
      cookies.set(c.split("=")[0], c.split(";")[0]);
    const j = await r.json();
    assert(!JSON.stringify(j).includes(secret));
    assert(r.ok, JSON.stringify(j));
    return j;
  }
  assert.equal((await send({ op: "config" })).ownerEmail, undefined);
  assert.equal((await send({ op: "config", resume: true })).data, undefined);
  assert.equal(reads, 0);
  const config = await send({ op: "config", setupKey });
  assert.equal(config.setup, true);
  assert.equal(config.ownerEmail, email);
  await send({ op: "emailCode", flow: "setup", setupKey, email });
  assert([...records.keys()].some((x) => x.startsWith("challenge-")));
  mismatched = true;
  const attempt = await external(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-skilltrail": "web",
      origin: process.env.PUBLIC_ORIGIN,
    },
    body: JSON.stringify({
      op: "setup",
      setupKey,
      email,
      name: "Owner",
      pin: "01234567",
      password: "Only for tests",
    }),
  });
  assert.equal(attempt.status, 400);
  assert.deepEqual(attempt.headers.getSetCookie(), []);
  assert(!records.has("campus"));
  assert(!(await attempt.text()).includes("01234567"));
  mismatched = false;
  handler = (await import("../server.mjs?cold=2")).handler;
  const result = await send({
    op: "setup",
    setupKey,
    email,
    name: "Owner",
    pin: "123456",
    password: "Only for tests",
  });
  assert.equal(records.get("campus").value.sealed, 1);
  assert(!JSON.stringify(records.get("campus")).includes(email));
  const portal = result.data.roleLinks.Administrator;
  assert(cookies.has("skilltrail"));
  const install = await external(url + "?manifest=" + portal);
  assert.equal(install.status, 200);
  assert.match(install.headers.get("content-type"), /manifest\+json/);
  assert.equal((await install.json()).start_url, "/s/" + portal);
  const rewritten = await external(url + "/index?manifest=" + portal);
  assert.equal(rewritten.status, 200);
  assert.equal((await rewritten.json()).start_url, "/s/" + portal);
  handler = (await import("../server.mjs?cold=3")).handler;
  assert.equal((await send({ op: "config", portal })).signedIn, true);
  assert.equal((await send({ op: "config" })).signedIn, false);
  const loaded = await send({ op: "load", portal });
  assert.equal(loaded.data.me.role, "Administrator");
  const prior = reads;
  const owner = await send({ op: "config", setupKey, resume: true });
  assert.equal(reads - prior, 1);
  assert.equal(owner.role, "Administrator");
  assert.equal(owner.data.me.id, loaded.data.me.id);
  assert.equal(owner.data.roleLinks.Administrator, portal);
  assert.equal(owner.setup, false);
  assert.equal(owner.ownerEmail, undefined);
  const before = reads;
  const resumed = await send({ op: "config", portal, resume: true });
  assert.equal(reads - before, 1);
  assert.equal(resumed.data.me.id, loaded.data.me.id);
  assert.equal(resumed.data.rev, loaded.data.rev);
  assert.equal((await send({ op: "config", resume: true })).data, undefined);
  assert.equal(
    (
      await send({
        op: "load",
        portal,
        actor: loaded.data.me.id,
        rev: loaded.data.rev,
      })
    ).unchanged,
    true,
  );
  assert.equal((await external(url)).ok, false);
  assert.equal(
    await (
      await external(url, {
        headers: { authorization: "Bearer " + process.env.CRON_SECRET },
      })
    ).text(),
    "ok",
  );

  // Only a fresh, valid job ticket may trigger a check or read its headers.
  Object.assign(process.env, {
    VERCEL_ENV: "production",
    PUBLIC_ORIGIN: "https://skill-trail-theta.vercel.app",
    CLIST_USERNAME: "example",
    CLIST_API_KEY: "only_for_offline_test",
  });
  const ticket = "a".repeat(64);
  records.set("tracking-ticket-v1", {
    value: { digest: hash(ticket), at: Date.now() },
    revision: 42,
  });
  const tick = () =>
    external(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "SkillTrail " + ticket,
      },
      body: "{}",
    });
  const ok = await tick();
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { skilltrailTick: true });
  assert.equal(ok.headers.get("x-skilltrail-clist"), "connected");
  const at = ok.headers.get("x-skilltrail-clist-at");
  assert.match(at, /^[0-9]{13}$/);
  const admin = await send({
    op: "trackingStatus",
    actor: loaded.data.me.id,
    portal,
  });
  assert.deepEqual(admin.clistCheck, { state: "connected", at: Number(at) });
  assert.equal(records.get("tracking-health-v1").value.sealed, 1);
  const replay = await tick();
  assert.equal(replay.status, 403);
  assert.equal(replay.headers.has("x-skilltrail-clist"), false);
  assert.equal(replay.headers.has("x-skilltrail-clist-at"), false);
  assert.equal(checks, 1);
});
