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
  const user = {
    id: "aabbccdd-2020-4bbb-bbbb-012345670000",
    email,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const payload = Buffer.from(
    JSON.stringify({ alg: "HS256", exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString("base64url");
  const session = {
    user,
    access_token: payload + "." + payload + ".dummy",
    refresh_token: "local-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
  };
  t.mock.method(globalThis, "fetch", async (url, opts = {}) => {
    const u = new URL(url);
    assert.equal(u.host, "mock.supabase.co");
    if (u.pathname.startsWith("/rest/")) {
      const key = u.searchParams.get("key")?.slice(3);
      const row = records.get(key);
      if (opts.method === "GET") return Response.json(row ? [row] : []);
      const record = JSON.parse(opts.body);
      if (
        opts.method === "PATCH" &&
        row?.revision !== Number(u.searchParams.get("revision").slice(3))
      )
        return Response.json([]);
      records.set(record.key, record);
      return Response.json([record]);
    }
    return Response.json(
      u.pathname.endsWith("verify") || u.pathname.endsWith("token")
        ? session
        : user,
    );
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
    req.headers.host = "kit.example.invalid";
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
  const config = await send({ op: "config", setupKey });
  assert.equal(config.setup, true);
  assert.equal(config.ownerEmail, email);
  await send({ op: "emailCode", flow: "setup", setupKey, email });
  assert([...records.keys()].some((x) => x.startsWith("challenge-")));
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
  handler = (await import("../server.mjs?cold=3")).handler;
  assert.equal((await send({ op: "config", portal })).signedIn, true);
  assert.equal((await send({ op: "config" })).signedIn, false);
  const loaded = await send({ op: "load", portal });
  assert.equal(loaded.data.me.role, "Administrator");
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
});
