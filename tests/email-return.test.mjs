import test from "node:test";
import assert from "node:assert/strict";
import { mockSupabase } from "./mock-supabase.mjs";
import { cloud, identify } from "../server/identity.mjs";
import { emailReturn } from "../server/email-return.mjs";
import { storage } from "../server/storage.mjs";

const origin = "https://kit-test.onrender.com";
const setupKey = "example-installation";
const uid = "aabbccdd-2020-4bbb-bbbb-012345670000";
const code = "b6b47f1d-00a2-49a9-9d0e-111111111111";
function start(t, kind, tag = kind) {
  const address = tag + "@example.org";
  const reset = kind === "recovery";
  Object.assign(process.env, {
    PUBLIC_ORIGIN: origin,
    SUPABASE_SECRET_KEY: "sb_secret_tests",
    OWNER_EMAIL: address,
    DATA_ENCRYPTION_KEY: "a".repeat(64),
  });
  const config = {
    url: "https://mock.supabase.co",
    key: "sb_publishable_test",
  };
  const records = new Map();
  const mock = mockSupabase(address, records);
  const db = storage("", config);
  const auth = { ...config, db };
  const requests = [];
  let reference;
  let verifyCount = 0;
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    const u = new URL(url);
    const path = u.pathname.split("/").pop();
    assert.equal(u.origin, config.url);
    if (["otp", "invite", "recover"].includes(path)) {
      const back = new URL(u.searchParams.get("redirect_to"));
      assert.equal(back.origin, origin);
      assert.equal(back.pathname, "/");
      assert(!back.href.includes(setupKey) && !back.href.includes(address));
      reference = back.searchParams.get("st_return");
      requests.push(path);
      if (path === "invite" && kind !== "invite")
        return Response.json(
          { error_code: "email_exists", msg: "Exists" },
          { status: 422 },
        );
    }
    if (path === "token") {
      const body = JSON.parse(options.body);
      assert.equal(u.searchParams.get("grant_type"), "pkce");
      assert.equal(body.auth_code, code);
      assert(body.code_verifier.length >= 43);
      verifyCount++;
    }
    return mock(url, options);
  });
  const state = {
    campuses: [],
    accounts: reset ? [{ id: "test", uid, email: address }] : [],
  };
  const req = { headers: { cookie: "" } };
  const res = {
    getHeader() {
      return this.values;
    },
    setHeader(_, values) {
      this.values = values;
    },
  };
  const run = (b) =>
    identify({
      state,
      auth,
      req,
      res,
      ownerKey: setupKey,
      sessions: new Map(),
      b: { ...b, email: address, setupKey },
    });
  const op = reset ? "reset" : "setup";
  return {
    state,
    records,
    requests,
    async send() {
      await run({ op: "emailCode", flow: op });
      req.headers.cookie = (res.values || [])
        .map((v) => v.split(";")[0])
        .join("; ");
      assert(reference?.match(/^[a-f0-9]{64}\.[\w-]{24}$/));
      return reference;
    },
    // The phone has no cookies from the original setup page.
    open: (data = {}) =>
      emailReturn(
        db,
        cloud.createClient(
          { headers: {} },
          { getHeader() {}, setHeader() {} },
          config,
        ),
        { reference, code, ...data },
      ),
    finish: (pin) =>
      run({ op, pin, password: "new example password", name: "Owner" }),
    exchanges: () => verifyCount,
    cookies: () => res.values,
  };
}

for (const kind of ["magiclink", "recovery"])
  test(
    kind + " on a phone can finish in the original browser only once",
    async (t) => {
      const f = start(t, kind);
      const ref = await f.send();
      assert.deepEqual(
        f.requests,
        kind === "recovery" ? ["recover"] : ["invite", "otp"],
      );
      assert(
        f
          .cookies()
          .some((c) => c.includes("code-verifier") && c.includes("HttpOnly")),
      );
      await assert.rejects(
        f.open({ reference: ref.slice(0, 65) + ".".repeat(24) }),
      );
      await assert.rejects(
        f.open({ reference: ref.slice(0, 65) + "X".repeat(24) }),
      );
      await assert.rejects(f.open({ code: "" }));
      await assert.rejects(f.open({ access: "other" }));
      const reply = await f.open();
      assert.deepEqual(Object.keys(reply).sort(), ["pin", "seconds"]);
      assert.match(reply.pin, /^[0-9]{8}$/);
      assert(reply.seconds > 0 && reply.seconds <= 240);
      assert.equal(f.state.campuses.length, 0);
      assert(!JSON.stringify([...f.records]).includes(code));
      await assert.rejects(f.open(), /already used/);
      await assert.rejects(f.finish("00000000"), /number/);
      assert.equal(f.exchanges(), 0);
      const result = await f.finish(reply.pin);
      assert.equal(result.account.uid, uid);
      assert.equal(f.exchanges(), 1);
      await assert.rejects(f.finish(reply.pin));
      await assert.rejects(f.open());
      assert.equal(f.exchanges(), 1);
    },
  );
test("Invitation email return validates the invited identity before setup", async (t) => {
  const f = start(t, "invite");
  await f.send();
  await assert.rejects(f.open());
  const jwt = [
    { alg: "HS256", typ: "JWT" },
    { exp: Math.floor(Date.now() / 1000) + 600, sub: uid },
    "mock",
  ]
    .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
    .join(".");
  const { pin } = await f.open({
    access: jwt,
    refresh: "mock-only-refresh",
    code: null,
  });
  assert(!JSON.stringify([...f.records]).includes("mock-only-refresh"));
  const result = await f.finish(pin);
  assert.equal(result.account.uid, uid);
  assert.equal(f.state.campuses.length, 1);
  await assert.rejects(f.open());
});
test("A superseded email and an expired handoff cannot complete the form", async (t) => {
  const f = start(t, "magiclink", "expiry");
  const previous = await f.send();
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 65000);
  await f.send();
  await assert.rejects(f.open({ reference: previous }));
  const { pin } = await f.open();
  Date.now.mock.mockImplementation(() => now + 360000);
  await assert.rejects(f.finish(pin), /expired/);
  assert.equal(f.exchanges(), 0);
  assert.equal(f.state.accounts.length, 0);
});
