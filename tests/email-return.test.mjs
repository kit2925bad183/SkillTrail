import test from "node:test";
import assert from "node:assert/strict";
import {
  codeSecondsLeft,
  readEmailCode,
  codeLifetimeMs,
  resendDelayMs,
} from "../utils/supabase/verification.mjs";
import { identify } from "../server/identity.mjs";
import { mockSupabase } from "./mock-supabase.mjs";

test("The visible clock uses elapsed time after switching apps or backgrounding a tab", () => {
  assert.equal(codeLifetimeMs, 240000);
  assert.equal(resendDelayMs, 60000);
  const start = 1000000;
  const deadline = start + codeLifetimeMs;
  for (const [offset, expected] of [
    [0, 240],
    [60000, 180],
    [150000, 90],
    [239999, 1],
    [240000, 0],
    [500000, 0],
  ])
    assert.equal(codeSecondsLeft(deadline, start + offset), expected);
});
test("A code stays a string, with no extraction of digits from links", () => {
  for (const digits of ["012345", "00001234", "1234567890"])
    assert.equal(readEmailCode(" " + digits + " "), digits);
  for (const bad of [
    "",
    123456,
    "1e00000",
    "١٢٣٤٥٦",
    "https://example.org/?code=123456",
    "12345678901",
  ])
    assert.equal(readEmailCode(bad), "");
});

for (const kind of ["invite", "email", "recovery"]) {
  test(
    kind +
      " requires a direct numeric OTP without a callback or a setup key in the email",
    async (t) => {
      const address = kind + "@example.invalid";
      const uid = "aabbccdd-2020-4bbb-bbbb-012345670000";
      const reset = kind === "recovery";
      const state = {
        campuses: [],
        accounts: reset ? [{ id: "user", uid, email: address }] : [],
      };
      const ownerKey = "example-setup-key";
      Object.assign(process.env, {
        OWNER_EMAIL: address,
        SUPABASE_SECRET_KEY: "sb_secret_offline",
        PUBLIC_ORIGIN: "https://example.invalid",
      });
      const mock = mockSupabase(address);
      const records = new Map();
      const db = {
        get: async (k) => records.get(k),
        save: async (k, value, revision) =>
          records.set(k, { value, revision: revision + 1 }),
      };
      const requests = [];
      t.mock.method(globalThis, "fetch", async (url, opts) => {
        const u = new URL(url);
        const name = u.pathname.split("/").pop();
        requests.push(name);
        assert(!u.searchParams.has("redirect_to"));
        assert(
          !url.includes(ownerKey) && !String(opts.body).includes(ownerKey),
        );
        if (name === "invite" && kind === "email")
          return Response.json(
            { error_code: "email_exists", msg: "exists" },
            { status: 422 },
          );
        if (name === "verify") {
          const payload = JSON.parse(opts.body);
          assert.equal(payload.email, address);
          assert.equal(payload.type, kind);
          assert.equal(payload.token, "02345678");
        }
        return mock(url, opts);
      });
      const run = (b) =>
        identify({
          state,
          ownerKey,
          auth: {
            url: "https://mock.supabase.co",
            key: "sb_publishable_testing",
            db,
          },
          sessions: new Map(),
          req: { headers: {} },
          res: { getHeader() {}, setHeader() {} },
          b: { email: address, setupKey: ownerKey, ...b },
        });
      const flow = reset ? "reset" : "setup";
      const info = await run({ op: "emailCode", flow });
      assert.deepEqual(Object.keys(info).sort(), ["expiresInMs", "sent"]);
      assert.deepEqual(
        requests,
        reset
          ? ["recover"]
          : kind === "invite"
            ? ["invite"]
            : ["invite", "otp"],
      );
      const saved = [...records.values()][0].value;
      assert(!saved.handoff && !saved.nonce);
      const fields = {
        op: flow,
        pin: "02345678",
        password: "Dummy test password",
        name: "Owner",
      };
      const result = await run(fields);
      assert.equal(result.account.uid, uid);
      assert(!JSON.stringify([...records]).includes(fields.pin));
      await assert.rejects(run(fields));
      assert.equal(requests.filter((n) => n === "verify").length, 1);
    },
  );
}
