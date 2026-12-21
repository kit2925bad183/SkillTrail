process.env.DATA_ENCRYPTION_KEY = "9".repeat(64);
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { once } from "node:events";
import { identify, cloud, derive, valid } from "../server/identity.mjs";
import { fresh, invite } from "../server/campus.mjs";
import { storage } from "../server/storage.mjs";
function fixture(address) {
  const d = fresh("Test college");
  d.classes.push({ id: "1", department: "DS" });
  const pending = invite(d, {
    name: "Test member",
    email: address,
    role: "Student",
    classId: "1",
  });
  const state = { campuses: [d], accounts: [] };
  const sessions = new Map();
  return {
    d,
    pending,
    state,
    attempt: (b, extra = {}) =>
      identify({ state, sessions, b: { email: address, ...b }, ...extra }),
  };
}
test("Invitation expiry and email binding", async () => {
  const { d, pending, attempt } = fixture("a@school.invalid");
  const b = { op: "join", invite: pending.code, password: "Only for testing" };
  await assert.rejects(attempt({ ...b, email: "other@school.invalid" }));
  d.members[0].expiry = Date.now() - 1000;
  await assert.rejects(attempt(b));
});
test("A captured local email code activates a class account and a separate recovery code resets a password", async (t) => {
  const mails = [];
  const srv = createServer((socket) => {
    socket.write("220 localhost ready\r\n");
    let stream = "",
      data = false,
      body = "";
    socket.on("data", (chunk) => {
      stream += chunk.toString();
      while (stream.includes("\r\n")) {
        const n = stream.indexOf("\r\n"),
          line = stream.slice(0, n);
        stream = stream.slice(n + 2);
        if (data) {
          if (line !== ".") {
            body += line + "\n";
            continue;
          }
          mails.push(body);
          data = false;
          body = "";
          socket.write("250 queued\r\n");
        } else if (line === "DATA") {
          data = true;
          socket.write("354 start\r\n");
        } else if (line === "QUIT") socket.end("221 bye\r\n");
        else socket.write("250 OK\r\n");
      }
    });
  });
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  t.after(() => srv.close());
  process.env.SMTP_URL = "smtp://127.0.0.1:" + srv.address().port;
  process.env.MAIL_FROM = "local@school.invalid";
  const code = () =>
    mails
      .at(-1)
      .replace(/=\r?\n/g, "")
      .match(/code is (\d{6})/)[1];
  const { d, attempt } = fixture("local@school.invalid");
  const starter = "Shared test pass",
    password = "Personal test password";
  d.members[0].starterHash = await derive(starter);
  await assert.rejects(
    attempt({ op: "emailCode", flow: "join", starter: "wrong" }),
  );
  assert(!mails.length);
  await attempt({ op: "emailCode", flow: "join", starter });
  assert.equal(mails.length, 1);
  const b = { op: "join", starter, password, pin: code() };
  await assert.rejects(attempt({ ...b, pin: "wrong" }));
  const { account } = await attempt(b);
  assert(await valid(account, password));
  await assert.rejects(attempt(b));
  const other = fixture("recovery@school.invalid");
  const acc = await other.attempt({
    op: "join",
    invite: other.pending.code,
    password,
  });
  await other.attempt({ op: "emailCode", flow: "reset" });
  assert.equal(mails.length, 2);
  const change = {
    op: "reset",
    pin: code(),
    password: "A better personal password",
  };
  await other.attempt(change);
  assert(await valid(acc.account, change.password));
  await assert.rejects(other.attempt(change));
});
test("Mock Supabase Auth validates server invitations, SSR cookies, verified identity and recovery", async (t) => {
  const address = "member@school.invalid";
  const { attempt, state } = fixture(address);
  const auth = {
    url: "https://skilltrail.invalid",
    key: "sb_publishable_test",
  };
  process.env.SUPABASE_SECRET_KEY = "sb_secret_local_testing";
  const user = {
    id: "my-uid",
    email: address,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const seen = [];
  const make = () =>
    Buffer.from(
      JSON.stringify({
        alg: "HS256",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    ).toString("base64url");
  const token = make() + "." + make() + ".abc";
  const session = {
    user,
    access_token: token,
    refresh_token: "test-refresh",
    token_type: "bearer",
    expires_in: 3600,
  };
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    const path = new URL(url).pathname.split("/").at(-1);
    seen.push({
      path,
      body: init.body ? JSON.parse(init.body) : {},
      key: new Headers(init.headers).get("apikey"),
    });
    return Response.json(["verify", "token"].includes(path) ? session : user);
  });
  const req = { headers: { cookie: "" } },
    res = {
      getHeader: () => res.values,
      setHeader: (n, v) => (res.values = v),
    };
  const run = (b) => attempt(b, { auth, req, res });
  await run({ op: "emailCode", flow: "join" });
  assert.equal(seen[0].path, "invite");
  assert.equal(seen[0].key, process.env.SUPABASE_SECRET_KEY);
  await run({ op: "join", pin: "123456", password: "New private password" });
  assert.equal(state.accounts[0].uid, user.id);
  assert.equal(seen.find((x) => x.path === "verify").body.type, "invite");
  assert(
    res.values.some((x) => x.includes("st-auth=") && x.includes("HttpOnly")),
  );
  assert(!JSON.stringify(res.values).includes("sb_secret"));
  req.headers.cookie = res.values.map((x) => x.split(";")[0]).join("; ");
  assert.equal(await cloud.refresh(req, res, auth, user.id), true);
  assert.equal(await cloud.refresh(req, res, auth, "someone else"), false);
  const existing = fixture("reset@school.invalid");
  existing.state.accounts.push({
    uid: user.id,
    email: "reset@school.invalid",
    id: "internal",
  });
  user.email = "reset@school.invalid";
  await existing.attempt(
    { op: "emailCode", flow: "reset" },
    { auth, req, res },
  );
  await existing.attempt(
    { op: "reset", pin: "123456", password: "Changed in test" },
    { auth, req, res },
  );
  assert.equal(
    seen.filter((x) => x.path === "verify").at(-1).body.type,
    "recovery",
  );
});
test("Mock Supabase storage uses only the server key and protects against stale writes", async (t) => {
  process.env.SUPABASE_SECRET_KEY = "sb_secret_testing";
  let record;
  const db = storage("", {
    url: "https://skilltrail.invalid",
    key: "sb_publishable_test",
  });
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers.apikey, process.env.SUPABASE_SECRET_KEY);
    if (
      options.method === "PATCH" &&
      !url.endsWith("revision=eq." + record.revision)
    )
      return Response.json([]);
    if (options.body) record = JSON.parse(options.body);
    return Response.json(record ? [record] : []);
  });
  await db.save("campus", { campuses: [] });
  assert.equal((await db.get("campus")).revision, 1);
  await db.save("campus", { campuses: [1] }, 1);
  await assert.rejects(db.save("campus", { campuses: [] }, 1));
  assert.equal((await db.get("campus")).revision, 2);
});
import { configure } from "../tools/connect-supabase.mjs";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("Connection helper writes private settings only after a successful table check and never overwrites them", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "st-config-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  writeFileSync(
    join(folder, ".env.local"),
    "NEXT_PUBLIC_SUPABASE_URL=https://test.supabase.co\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_example",
  );
  const opts = {
    folder,
    email: "test@example.invalid",
    secret: "sb_secret_testing",
  };
  await assert.rejects(
    configure({
      ...opts,
      request: async () => Response.json([], { status: 403 }),
    }),
  );
  const dest = join(folder, ".env");
  assert(!existsSync(dest));
  const request = async (url, opts) => {
    assert.equal(new URL(url).hostname, "test.supabase.co");
    assert.equal(opts.headers.apikey, "sb_secret_testing");
    return Response.json([]);
  };
  await configure({ ...opts, request });
  const settings = readFileSync(dest, "utf8");
  assert(
    settings.includes("SKILLTRAIL_DB=supabase") &&
      settings.includes("OWNER_EMAIL=" + opts.email),
  );
  await assert.rejects(
    configure({ ...opts, request, email: "someone@example.invalid" }),
  );
  assert.equal(readFileSync(dest, "utf8"), settings);
});

test("An administrator with a verified Supabase identity can finish setup using a new code", async (t) => {
  const email = "pending-admin@example.invalid";
  const state = { campuses: [], accounts: [] };
  const setupKey = "test-only-owner";
  const auth = { url: "https://mock.supabase.co", key: "sb_publishable_test" };
  const req = { headers: { cookie: "" } };
  const res = {
    getHeader: () => res.headers,
    setHeader: (n, v) => (res.headers = v),
  };
  const run = (fields) =>
    identify({
      state,
      ownerKey: setupKey,
      auth,
      req,
      res,
      sessions: new Map(),
      b: { setupKey, email, ...fields },
    });
  const { mockSupabase } = await import("./mock-supabase.mjs");
  const mock = mockSupabase(email);
  const calls = [];
  const oldEmail = process.env.OWNER_EMAIL;
  process.env.OWNER_EMAIL = email;
  t.after(() => {
    if (oldEmail === undefined) delete process.env.OWNER_EMAIL;
    else process.env.OWNER_EMAIL = oldEmail;
  });
  process.env.SUPABASE_SECRET_KEY = "sb_secret_offline_only";
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    const path = new URL(url).pathname.split("/").pop();
    calls.push(path);
    if (path === "invite")
      return Response.json(
        { error_code: "email_exists", msg: "Already registered" },
        { status: 422 },
      );
    if (path === "otp") {
      assert.equal(JSON.parse(init.body).create_user, false);
      return Response.json({});
    }
    if (path === "verify") assert.equal(JSON.parse(init.body).type, "email");
    return mock(url, init);
  });
  await assert.rejects(
    run({ op: "emailCode", flow: "setup", setupKey: "incorrect" }),
  );
  assert.equal(calls.length, 0);
  const sent = await run({ op: "emailCode", flow: "setup" });
  assert.equal(sent.sent, true);
  assert(sent.expiresInMs > 230000 && sent.expiresInMs <= 240000);
  assert.deepEqual(calls, ["invite", "otp"]);
  assert.equal(state.campuses.length, 0);
  await assert.rejects(run({ op: "emailCode", flow: "setup" }), /minute/);
  assert.equal(calls.length, 2);
  await run({
    op: "setup",
    name: "Campus Administrator",
    password: "Offline example only",
    pin: "123456",
  });
  assert.equal(state.campuses.length, 1);
  assert.equal(state.owner, state.accounts[0].id);
  await assert.rejects(
    run({ op: "emailCode", flow: "setup" }),
    /already set up/,
  );
});

test("Restricted senders, invalid invitations and rate limits never silently fall back to login", async (t) => {
  process.env.SUPABASE_SECRET_KEY = "sb_secret_offline_only";
  const auth = { url: "https://mock.supabase.co", key: "sb_publishable_test" };
  let reply,
    calls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    calls++;
    assert.equal(new URL(url).pathname, "/auth/v1/invite");
    return reply;
  });
  for (const [code, status, message] of [
    ["email_address_not_authorized", 422, /custom SMTP/],
    ["validation_failed", 422, /could not send/],
    ["over_email_send_rate_limit", 429, /Too many email requests/],
  ]) {
    const { attempt, pending } = fixture(code + "@school.invalid");
    reply = Response.json(
      { error_code: code, msg: "private-provider-message" },
      { status },
    );
    const before = calls;
    await assert.rejects(
      attempt(
        { op: "emailCode", flow: "join", invite: pending.code },
        { auth, req: { headers: {} }, res: { getHeader() {}, setHeader() {} } },
      ),
      (e) =>
        message.test(e.message) &&
        !e.message.includes("private-provider-message"),
    );
    assert.equal(calls, before + 1);
  }
});
