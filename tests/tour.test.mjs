import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { createTour } from "../tools/preview.mjs";
process.env.OWNER_EMAIL = "sender@example.invalid";
const { connect } = await import("../tools/connect-gmail.mjs");
const { configureSender, defaultSender } = await import("../server/sender.mjs");

test("Gmail uses the requested sender only with private credentials and preserves explicit SMTP", () => {
  const env = {};
  configureSender(env);
  assert(!env.SMTP_URL && !env.MAIL_FROM);
  const custom = {
    SMTP_URL: "smtp://mail.invalid",
    MAIL_FROM: "custom@domain.invalid",
  };
  configureSender(custom);
  assert.equal(custom.MAIL_FROM, "custom@domain.invalid");
  const hosted = { VERCEL: "1", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" };
  configureSender(hosted);
  const url = new URL(hosted.SMTP_URL);
  assert.equal(hosted.MAIL_FROM, defaultSender);
  assert.equal(decodeURIComponent(url.username), defaultSender);
  assert.equal(url.password, "abcdefghijklmnop");
  assert.equal(url.hostname, "smtp.gmail.com");
  assert.equal(url.protocol, "smtps:");
  assert.equal(url.port, "465");
});

test("The Gmail helper verifies before saving and failed retries keep the previous private setting", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "kit-mail-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const path = join(folder, "gmail.dpapi");
  const raw = "abcd efgh ijkl mnop";
  let calls = 0;
  await assert.rejects(
    connect(folder, "no", () => {
      calls++;
    }),
  );
  assert.equal(calls, 0);
  assert(!existsSync(path));
  await connect(
    folder,
    raw,
    async (url) => {
      calls++;
      assert.equal(new URL(url).hostname, "smtp.gmail.com");
    },
    (s, enc) => {
      assert(enc);
      assert.equal(s, raw.replaceAll(" ", ""));
      return "mock protected setting";
    },
  );
  assert.equal(calls, 1);
  await assert.rejects(
    connect(folder, raw, async () => {
      throw Error("fake response");
    }),
    /Gmail did not confirm/,
  );
  const saved = readFileSync(path, "utf8");
  assert.equal(saved, "mock protected setting");
  const env = {};
  configureSender(env, folder, (s, enc) => {
    assert(!enc);
    assert.equal(s, saved);
    return raw;
  });
  assert.equal(env.MAIL_FROM, defaultSender);
  assert.equal(new URL(env.SMTP_URL).password, "abcdefghijklmnop");
});

test("Local preview routes open seven independent roles and never provide database or email access", async (t) => {
  const app = createTour();
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => app.close());
  const host = "http://127.0.0.1:" + app.address().port;
  async function request(
    tourPath,
    op,
    extra = {},
    status = 200,
    origin = host,
  ) {
    const res = await fetch(host + "/api", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-skilltrail": "web",
        origin,
      },
      body: JSON.stringify({ tourPath, op, ...extra }),
    });
    assert.equal(res.status, status);
    assert(!res.headers.has("set-cookie"));
    return res.json();
  }
  const cfg = await request("/", "config");
  assert.equal(cfg.pages.length, 7);
  assert.equal(cfg.signedIn, false);
  const data = {};
  for (const { role, href } of cfg.pages) {
    const result = await request(href, "load");
    assert.equal(result.data.me.role, role);
    assert(result.data.tour && result.data.demo);
    assert(!result.data.roleLinks);
    assert(!JSON.stringify(result).includes(defaultSender));
    data[role] = result.data;
  }
  assert.equal(data.Teacher.classes[0].total, 62);
  assert.equal(data.Student.me.name, "Priya S");
  assert.equal(data.Student.classes[0].name, "AIDS-A");
  assert.equal(data.Student.classes[0].department, "AIDS");
  const a = "/preview/admin",
    s = "/preview/student";
  await request("/preview/unknown", "load", {}, 400);
  for (const op of [
    "join",
    "login",
    "emailCode",
    "setup",
    "sync",
    "changePassword",
    "reset",
  ])
    await request(a, op, {}, 400);
  await request(a, "import", { packed: "blocked" }, 400);
  await request(a, "invite", { sendEmail: true }, 400);
  await request(a, "load", {}, 400, "https://elsewhere.invalid");
  for (const path of [
    "/server.mjs",
    "/.env",
    "/data/gmail.dpapi",
    "/preview/unknown",
  ])
    assert.equal((await fetch(host + path)).status, 404);
  await request("/preview/teacher", "post", {
    title: "Test announcement",
    body: "Sample activity",
  });
  assert(
    (await request(s, "load")).data.inbox.some(
      (x) => x.title === "Test announcement",
    ),
  );
  await request("/", "resetTour");
  assert(
    !(await request(s, "load")).data.inbox.some(
      (x) => x.title === "Test announcement",
    ),
  );
});
