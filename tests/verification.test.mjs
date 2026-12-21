import test from "node:test";
import assert from "node:assert/strict";
import { identify } from "../server/identity.mjs";
import { readVerificationLink } from "../utils/supabase/verification.mjs";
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
test("A direct email link is restricted to the configured project and stripped of redirects", () => {
  const valid = makeLink("magiclink");
  const result = readVerificationLink(valid, auth.url);
  assert.equal(result.type, "email");
  assert.equal(result.tokenHash, hash);
  assert(!result.clean.includes("redirect"));
  assert.deepEqual(readVerificationLink(result.clean, auth.url), result);
  for (const input of [
    null,
    {},
    hash,
    valid.replace("https:", "http:"),
    valid.replace("mock.", "other."),
    valid.replace(".co/", ".co.example.org/"),
    valid.replace(".co/", ".co@example.org/"),
    valid.replace("/verify?", "/another?"),
    valid.replace(hash, "short"),
    valid + "#access_token=private",
    valid + "&token=" + hash,
    valid + "&type=invite",
    valid + "&extra=1",
    makeLink("signup"),
    makeLink("email_change"),
  ])
    assert.equal(readVerificationLink(input, auth.url), null);
});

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
      if (data.token_hash?.startsWith("expired"))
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
test("Existing verified owner can finish with the latest magic link after an expired link", async (t) => {
  const { submit, send, state, verified, records } = pendingOwner(
    t,
    "setup-link",
  );
  const link = makeLink("magiclink");
  await assert.rejects(submit(link), /Send email code/);
  await send();
  for (const input of [
    makeLink("invite"),
    makeLink("recovery"),
    link.replace("mock.", "other."),
    { token_hash: hash },
  ]) {
    await assert.rejects(submit(input), /original verification link/);
  }
  assert.equal(verified.length, 0);
  await assert.rejects(submit(link.replace(hash, "expired" + hash)), /expired/);
  assert.equal(state.accounts.length, 0);
  await submit(link);
  const payload = verified.at(-1);
  assert.equal(payload.token_hash, hash);
  assert.equal(payload.type, "email");
  assert(
    !("token" in payload || "email" in payload || "redirect_to" in payload),
  );
  assert.equal(state.campuses.length, 1);
  assert.equal(state.owner, state.accounts[0].id);
  assert(!JSON.stringify([...records, ...state.accounts]).includes(hash));
  await assert.rejects(submit(link), /already set up/);
});
test("Links and numeric codes share the same attempt budget and 10-minute deadline", async (t) => {
  const { submit, send, verified, records } = pendingOwner(t, "limit-link");
  await send();
  const row = [...records.values()][0].value;
  const link = makeLink("email");
  const deadline = row.until;
  row.until = Date.now() - 1;
  await assert.rejects(submit(link), /10 minutes/);
  row.until = deadline;
  for (let i = 0; i < 5; i++)
    await assert.rejects(
      submit(link.replace(hash, "expired" + hash)),
      /expired/,
    );
  await assert.rejects(submit("123456"), /Send email code/);
  assert.equal(verified.length, 5);
});

test("A password reset accepts a matching recovery link only", async (t) => {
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
    /original verification link/,
  );
  await run({ op: "reset", pin: makeLink("recovery") });
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].type, "recovery");
  assert.equal(attempts[0].token_hash, hash);
  await assert.rejects(
    run({ op: "reset", pin: makeLink("recovery") }),
    /Send email code/,
  );
});
