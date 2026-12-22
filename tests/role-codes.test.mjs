import { test } from "node:test";
import assert from "node:assert/strict";
import { mockSupabase } from "./mock-supabase.mjs";
import { fresh, invite, roles } from "../server/campus.mjs";
import { identify } from "../server/identity.mjs";
import delivery from "../vendor/delivery.cjs";

process.env.SUPABASE_SECRET_KEY = "sb_secret_unit_test_only";
const uid = "aabbccdd-2020-4bbb-bbbb-012345670000";
for (const directCodes of [false, true])
  for (const role of roles) {
    for (const kind of ["invite", "email", "recovery"]) {
      test(
        (directCodes ? "Direct mail " : "Template ") +
          role +
          " numeric verification via " +
          kind,
        async (t) => {
          const email =
            role.toLowerCase().replaceAll(" ", "-") +
            "-" +
            kind +
            (directCodes ? "-direct" : "") +
            "@test.invalid";
          const campus = fresh("KIT test");
          campus.classes.push({ id: "test-class", department: "AIDS" });
          const invitation = invite(campus, {
            name: "Test member",
            role,
            email,
            department: "AIDS",
            classId: ["Student", "Class Rep"].includes(role)
              ? "test-class"
              : "",
          });
          const account = { id: "test-account", uid, email };
          const state = {
            campuses: [campus],
            accounts: kind === "invite" ? [] : [account],
          };
          const recovery = kind === "recovery";
          if (recovery) {
            campus.members[0].account = account.id;
            delete campus.members[0].inviteHash;
          }
          const records = new Map();
          const db = {
            get: async (k) => structuredClone(records.get(k)),
            save: async (k, value, revision) =>
              records.set(k, {
                value: structuredClone(value),
                revision: revision + 1,
              }),
          };
          const mock = mockSupabase(email);
          const calls = [];
          const messages = [];
          if (directCodes) {
            process.env.SMTP_URL = "smtps://test.invalid";
            process.env.MAIL_FROM = "test@test.invalid";
            t.mock.method(delivery.mailer, "createTransport", () => ({
              sendMail: async (message) => {
                messages.push(message);
                return { accepted: [email] };
              },
            }));
          }
          t.mock.method(globalThis, "fetch", async (url, opts) => {
            const u = new URL(url);
            const method = u.pathname.split("/").pop();
            const data = opts.body ? JSON.parse(opts.body) : {};
            calls.push(method);
            assert.equal(u.host, "mock.supabase.co");
            assert(!u.searchParams.has("redirect_to"));
            assert(!JSON.stringify(data).includes(invitation.code));
            if (method === "generate_link") {
              assert.equal(data.type, kind === "email" ? "magiclink" : kind);
              assert.equal(data.email, email);
              return Response.json({
                id: uid,
                email,
                email_otp: "00123456",
                action_link: "https://example.invalid/do-not-deliver",
                hashed_token: "hidden-test-hash",
              });
            }
            if (method === "otp") assert.equal(data.create_user, false);
            if (method === "verify") {
              assert.equal(data.type, kind);
              assert.equal(data.email, email);
              if (data.token !== "00123456")
                return Response.json(
                  { error_code: "otp_expired", msg: "Incorrect" },
                  { status: 403 },
                );
            }
            return mock(url, opts);
          });
          const run = (b) =>
            identify({
              b: { email, portalRole: role, ...b },
              state,
              sessions: new Map(),
              auth: {
                url: "https://mock.supabase.co",
                key: "sb_publishable_test",
                db,
                directCodes,
              },
              req: { headers: {} },
              res: { getHeader() {}, setHeader() {} },
            });
          const flow = recovery ? "reset" : "join";
          if (!recovery)
            await assert.rejects(
              run({
                op: "emailCode",
                flow,
                invite: invitation.code,
                portalRole: role === "Student" ? "Teacher" : "Student",
              }),
            );
          assert.equal(calls.length, 0);
          const info = await run({ op: "emailCode", flow });
          assert.deepEqual(
            calls,
            directCodes
              ? ["generate_link"]
              : [
                  kind === "recovery"
                    ? "recover"
                    : kind === "invite"
                      ? "invite"
                      : "otp",
                ],
          );
          assert.equal(info.sent, true);
          if (directCodes) {
            assert.equal(messages.length, 1);
            assert.equal(messages[0].to.address, email);
            assert.match(messages[0].text, /00123456/);
            assert.doesNotMatch(
              JSON.stringify(messages),
              /https?:|hidden-test-hash|localhost/,
            );
            assert(!JSON.stringify(messages).includes(invitation.code));
            assert.doesNotMatch(
              JSON.stringify([info, ...records]),
              /00123456|do-not-deliver|hidden-test-hash/,
            );
          }
          assert(info.expiresInMs > 230000 && info.expiresInMs <= 240000);
          const submit = (pin) =>
            run({ op: flow, pin, password: "Example password for test only" });
          await assert.rejects(
            submit("https://example.invalid/verify?token=00123456"),
            /digits/,
          );
          await assert.rejects(submit("999999"), /invalid, expired/);
          const verified = await submit("00123456");
          assert.equal(verified.account.uid, uid);
          assert.equal(campus.members[0].account, verified.account.id);
          assert(!JSON.stringify([...records]).includes("00123456"));
          await assert.rejects(submit("00123456"));
          assert.equal(calls.filter((m) => m === "verify").length, 2);
        },
      );
    }
  }
