import { test } from "node:test";
import assert from "node:assert/strict";
import { identify } from "../server/identity.mjs";
import { mockSupabase } from "./mock-supabase.mjs";
import delivery from "../vendor/delivery.cjs";
import { configureSender } from "../server/sender.mjs";

function fixture(
  t,
  {
    sender = true,
    duplicate = false,
    broken = false,
    malformed = false,
    mismatch = false,
  } = {},
) {
  const email = duplicate
    ? "owner@test.invalid"
    : "owner-" + t.name.split(" ").at(-1).toLowerCase() + "@test.invalid";
  const state = { accounts: [], campuses: [] };
  const uid = "aabbccdd-2020-4bbb-bbbb-012345670000";
  const setupKey = "test-setup-only";
  delete process.env.SMTP_URL;
  delete process.env.MAIL_FROM;
  delete process.env.GMAIL_APP_PASSWORD;
  Object.assign(process.env, {
    OWNER_EMAIL: email,
    SUPABASE_SECRET_KEY: "sb_secret_mock_only",
    VERCEL: "1",
  });
  if (sender) process.env.GMAIL_APP_PASSWORD = "test-password";
  configureSender(process.env);
  const records = new Map();
  const db = {
    get: async (k) => structuredClone(records.get(k)),
    save: async (k, value, revision) => {
      if ((records.get(k)?.revision || 0) !== revision)
        throw Error("Revision mismatch");
      records.set(k, { value: structuredClone(value), revision: revision + 1 });
    },
  };
  const provider = mockSupabase(email),
    messages = [],
    calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const u = new URL(url);
    assert.equal(u.hostname, "mock.supabase.co");
    const payload = JSON.parse(init.body);
    const method = u.pathname.split("/").at(-1);
    calls.push([method, payload.type]);
    if (method === "generate_link") {
      if (duplicate && payload.type === "invite")
        return Response.json(
          { error_code: "email_exists", msg: "Existing user" },
          { status: 422 },
        );
      return Response.json({
        id: uid,
        email: mismatch ? "other@test.invalid" : email,
        email_otp: malformed ? "x" : "00123456",
        action_link: "https://example.invalid/ignore",
        hashed_token: "fake-hash",
      });
    }
    return provider(url, init);
  });
  t.mock.method(delivery.mailer, "createTransport", () => ({
    sendMail: async (message) => {
      if (broken) throw Error("Simulated sensitive SMTP error 00123456");
      messages.push(message);
      return { accepted: [email] };
    },
  }));
  const run = (body) =>
    identify({
      state,
      b: {
        ...body,
        email,
        setupKey,
        name: "Test",
        password: "Test only password",
      },
      ownerKey: setupKey,
      auth: {
        url: "https://mock.supabase.co",
        key: "sb_publishable_test",
        db,
        directCodes: true,
      },
      req: { headers: {} },
      res: { getHeader() {}, setHeader() {} },
      sessions: new Map(),
    });
  return {
    state,
    calls,
    messages,
    records,
    send: () => run({ op: "emailCode", flow: "setup" }),
    verify: () => run({ op: "setup", pin: "00123456" }),
  };
}
test("Vercel setup supports a previously confirmed owner and never sends a link", async (t) => {
  const f = fixture(t, { duplicate: true });
  const reply = await f.send();
  assert.deepEqual(f.calls, [
    ["generate_link", "invite"],
    ["generate_link", "magiclink"],
  ]);
  assert.equal(f.messages.length, 1);
  assert.doesNotMatch(
    JSON.stringify([reply, ...f.records]),
    /00123456|fake-hash|https:/,
  );
  assert.equal((await f.verify()).account.email, "owner@test.invalid");
  assert.deepEqual(f.calls[2], ["verify", "email"]);
});
test("A missing sender stops before issuing any credentials", async (t) => {
  const f = fixture(t, { sender: false });
  await assert.rejects(f.send(), /configure email delivery/);
  assert.equal(f.calls.length, 0);
  assert.equal(f.records.size, 0);
});
for (const condition of ["malformed", "mismatch", "broken"])
  test("Vercel email fails closed for " + condition, async (t) => {
    const f = fixture(t, { [condition]: true });
    await assert.rejects(
      f.send(),
      (error) =>
        !error.message.includes("00123456") &&
        /numeric code|confirm the email|delivery could not/.test(error.message),
    );
    await assert.rejects(f.verify(), /Send email code/);
    assert.equal(f.calls.length, 1);
    assert.equal(f.messages.length, 0);
    assert.equal(f.state.accounts.length, 0);
    assert.equal([...f.records.values()][0].value.until, 0);
  });
test("Two simultaneous setup requests produce one delivery", async (t) => {
  const f = fixture(t);
  const results = await Promise.allSettled([f.send(), f.send()]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(f.messages.length, 1);
  assert.equal(f.calls.length, 1);
});
