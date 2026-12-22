import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hostingSettings } from "../server/hosting.mjs";
import { portalPath, activationPath } from "../server/links.mjs";
import { roleFor, portals } from "../server/kit.mjs";
import { demo } from "../server/campus.mjs";
import api from "../api/index.js";
const env = {
  VERCEL_ENV: "production",
  VERCEL_PROJECT_PRODUCTION_URL: "campus.example.org",
  VERCEL_URL: "preview.example.org",
  OWNER_EMAIL: "test@example.org",
  SKILLTRAIL_DB: "supabase",
  SKILLTRAIL_SETUP_KEY: "a".repeat(40),
  NEXT_PUBLIC_SUPABASE_URL: "https://fake.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_testing",
  SUPABASE_SECRET_KEY: "sb_secret_testing",
  DATA_ENCRYPTION_KEY: "b".repeat(64),
};
test("Production, preview and explicit HTTPS domains stay separate", () => {
  assert.deepEqual(hostingSettings(env), {
    origin: "https://campus.example.org",
    invalid: [],
  });
  assert.equal(
    hostingSettings({ ...env, VERCEL_ENV: "preview" }).origin,
    "https://preview.example.org",
  );
  assert.equal(
    hostingSettings({ ...env, PUBLIC_ORIGIN: "https://kit.example.org/" })
      .origin,
    "https://kit.example.org",
  );
  for (const address of [
    "http://a.example.org",
    "https://a.example.org/x",
    "https://a.example.org/?token=test",
    "https://test@a.example.org",
  ]) {
    assert(
      hostingSettings({ ...env, PUBLIC_ORIGIN: address }).invalid.includes(
        "PUBLIC_ORIGIN",
      ),
    );
  }
  assert(
    hostingSettings({ ...env, SKILLTRAIL_DB: "local" }).invalid.includes(
      "SKILLTRAIL_DB",
    ),
  );
  assert(
    hostingSettings({ ...env, CRON_SECRET: env.SKILLTRAIL_SETUP_KEY }).invalid
      .length,
  );
});
test("An unconfigured hosted API fails safely and never opens local storage", async (t) => {
  const logs = [];
  t.mock.method(console, "error", (...args) => logs.push(args.join(" ")));
  const before = process.env.SKILLTRAIL_DB;
  delete process.env.SKILLTRAIL_DB;
  t.after(() => {
    if (before !== undefined) process.env.SKILLTRAIL_DB = before;
  });
  const reply = {
    setHeader() {},
    end(body) {
      this.body = body;
    },
  };
  await api({ headers: {} }, reply);
  assert.equal(reply.statusCode, 503);
  assert.match(reply.body, /setup is incomplete/);
  assert(!reply.body.includes("SKILLTRAIL_DB"));
  assert(logs[0].includes("SKILLTRAIL_DB"));
});
test("Seven distinct portal paths open the expected role, including activation and returning sign-in", () => {
  const d = demo(),
    keys = portals(d);
  const routes = new Set();
  const config = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    config.rewrites.map((r) => r.source),
    ["/api", "/setup", "/student.platform", "/s/:token"],
  );
  assert.equal(config.rewrites[0].destination, "/api/index");
  assert.equal(config.installCommand, "npm ci --include=dev");
  assert.equal(config.framework, "vite");
  assert.equal(config.outputDirectory, "dist");
  assert(
    config.rewrites.slice(1).every((r) => r.destination === "/index.html"),
  );
  for (const [role, key] of Object.entries(keys)) {
    const path = portalPath(role, keys);
    routes.add(path);
    assert.equal(roleFor(d, role === "Student" ? "" : path.slice(3)), role);
    assert.equal(path, role === "Student" ? "/student.platform" : "/s/" + key);
    assert.equal(portalPath(role, portals(structuredClone(d))), path);
    const invite = {
      role,
      email: "demo@example.invalid",
      code: "sample.invitation.value",
    };
    assert.equal(activationPath(invite, keys), path + "#join=" + invite.code);
    assert.equal(activationPath({ ...invite, email: "" }, keys), path);
    assert.throws(() => roleFor(d, role));
  }
  assert.equal(routes.size, 7);
  assert.throws(() => portalPath("Teacher", {}));
});
import { checkSite } from "../tools/check-site.mjs";
test("A site check uses only the public production URL and rejects private URLs and invalid config", async () => {
  const host = "https://campus.example.org";
  const urls = [];
  const request = async (url, options) => {
    urls.push(url);
    assert.equal(options.redirect, "error");
    if (url.endsWith("/api")) {
      assert.deepEqual(JSON.parse(options.body), { op: "config", portal: "" });
      return Response.json({
        role: "Student",
        auth: {
          url: "https://sample.supabase.co",
          key: "sb_publishable_sample",
        },
      });
    }
    if (url.endsWith(".js")) return new Response("");
    return new Response(
      '<title>SkillTrail</title><div id="root"></div><script src="/assets/index-demo.js"></script>',
    );
  };
  await assert.rejects(checkSite(host + "/#owner=private", request));
  await assert.rejects(checkSite(host + "/s/demo", request));
  assert.equal(urls.length, 0);
  assert.equal(await checkSite(host, request), host + "/student.platform");
  assert.equal(urls.length, 3);
  await assert.rejects(
    checkSite(host, (url, options) =>
      url.endsWith("/api")
        ? Response.json({ role: "Administrator" })
        : request(url, options),
    ),
  );
});
