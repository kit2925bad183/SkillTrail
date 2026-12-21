import test from "node:test";
import assert from "node:assert/strict";
import { identify } from "../server/identity.mjs";

import { mockSupabase } from "./mock-supabase.mjs";

const auth = { url: "https://mock.supabase.co", key: "sb_publishable_testing" };
const hash = "pkce_" + "a".repeat(64);
const makeLink = (type) =>
  auth.url +
  "/auth/v1/verify?token=" +
  hash +
  "&type=" +
  type +
  "&redirect_to=http%3A%2F%2Flocalhost%3A3000";
function pendingOwner(t, tag) {
  const address = tag + "@example.invalid";
  const state = { campuses: [], accounts: [] };
  const setupKey = "synthetic-setup-key";
  process.env.OWNER_EMAIL = address;
  process.env.SUPABASE_SECRET_KEY = "sb_secret_fake";
  const api = mockSupabase(address);
  const records = new Map();
  const db = {
    get: async (key) => records.get(key),
    save: async (key, value, revision) =>
      records.set(key, { value, revision: revision + 1 }),
  };
  const verified = [];
  const run = (b) =>
    identify({
      state,
      ownerKey: setupKey,
      auth: { ...auth, db },
      req: { headers: {} },
      res: { getHeader() {}, setHeader() {} },
      sessions: new Map(),
      b: {
        setupKey,
        email: address,
        name: "Test",
        password: "Test only password",
        ...b,
      },
    });
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    const location = new URL(url);
    assert.equal(location.origin, auth.url);
    assert(!url.includes(hash));
    if (location.pathname.endsWith("/invite"))
      return Response.json(
        { error_code: "email_exists", msg: "Already registered" },
        { status: 422 },
      );
    if (location.pathname.endsWith("/verify")) {
      const data = JSON.parse(init.body);
      verified.push(data);
      if (data.token === "999999")
        return Response.json(
          { error_code: "otp_expired", msg: "Expired" },
          { status: 403 },
        );
    }
    return api(url, init);
  });
  return {
    state,
    verified,
    records,
    send: () => run({ op: "emailCode", flow: "setup" }),
    submit: (pin) => run({ op: "setup", pin }),
  };
}
test("Owner setup accepts digits including leading zeros, never a URL or token hash", async (t) => {
  const { submit, send, state, verified, records } = pendingOwner(
    t,
    "setup-otp",
  );
  await assert.rejects(submit("123456"), /Send email code/);
  await send();
  for (const input of [
    makeLink("invite"),
    makeLink("magiclink"),
    makeLink("email"),
    makeLink("recovery"),
    "http://localhost:3000/?error_code=otp_expired",
    { token_hash: hash },
    hash,
    "12345",
    "555 555",
  ]) {
    await assert.rejects(submit(input), /only the digits/);
  }
  assert.equal(verified.length, 0);
  assert.equal([...records.values()][0].value.tries, 0);
  await assert.rejects(submit("999999"), /expired/);
  assert.equal(state.accounts.length, 0);
  await submit("00123456");
  const body = verified.at(-1);
  assert.equal(body.type, "email");
  assert.equal(body.token, "00123456");
  assert.equal(body.email, "setup-otp@example.invalid");
  assert(!("token_hash" in body));
  assert.equal(state.owner, state.accounts[0].id);
  assert(!JSON.stringify([...records, ...state.accounts]).includes("00123456"));
  await assert.rejects(submit("00123456"), /already set up/);
});

test("Five incorrect codes exhaust the challenge", async (t) => {
  const { submit, send, verified } = pendingOwner(t, "five");
  await send();
  for (let n = 0; n < 5; n++) await assert.rejects(submit("999999"), /expired/);
  await assert.rejects(submit("123456"), /Send email code/);
  assert.equal(verified.length, 5);
});

for (const [elapsed, valid] of [
  [61000, true],
  [239999, true],
  [240000, false],
]) {
  test("Code deadline at " + elapsed + " ms", async (t) => {
    const f = pendingOwner(t, "clock-" + elapsed);
    const now = Date.now();
    let time = now;
    t.mock.method(Date, "now", () => time);
    assert.deepEqual(await f.send(), { sent: true, expiresInMs: 240000 });
    const record = [...f.records.values()][0].value;
    assert.equal(record.until - record.at, 240000);
    time = now + elapsed;
    if (valid) await f.submit("123456");
    else await assert.rejects(f.submit("123456"), /4 minutes/);
    assert.equal(f.verified.length, Number(valid));
  });
}

test("Resending starts a separate four minute window after a one minute cooldown", async (t) => {
  const f = pendingOwner(t, "resend");
  let time = Date.now();
  t.mock.method(Date, "now", () => time);
  await f.send();
  time += 59999;
  await assert.rejects(f.send(), /minute/);
  time++;
  assert.deepEqual(await f.send(), { sent: true, expiresInMs: 240000 });
  assert.equal([...f.records.values()][0].value.until, time + 240000);
  time += 200000;
  await f.submit("00456789");
  assert.equal(f.verified.length, 1);
});

test("A password reset accepts a numeric recovery code only", async (t) => {
  const email = "reset-link@example.org";
  const uid = "aabbccdd-2020-4bbb-bbbb-012345670000";
  const state = { accounts: [{ email, uid, id: "local" }], campuses: [] };
  const provider = mockSupabase(email);
  const attempts = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (new URL(url).pathname === "/auth/v1/verify")
      attempts.push(JSON.parse(opts.body));
    return provider(url, opts);
  });
  const run = (b) =>
    identify({
      b: { email, password: "Example only test", ...b },
      state,
      auth,
      sessions: new Map(),
      req: { headers: {} },
      res: { getHeader() {}, setHeader() {} },
    });
  await run({ op: "emailCode", flow: "reset" });
  await assert.rejects(
    run({ op: "reset", pin: makeLink("magiclink") }),
    /only the digits/,
  );
  await run({ op: "reset", pin: "654321" });
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].type, "recovery");
  assert.equal(attempts[0].token, "654321");
  await assert.rejects(run({ op: "reset", pin: "654321" }), /Send email code/);
});
