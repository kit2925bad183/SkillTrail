import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(
  new URL("../public/sw.js", import.meta.url),
  "utf8",
);
const origin = "https://kit-test.onrender.com";

function worker(fetch, site = origin) {
  const events = {};
  const self = {
    location: new URL(site),
    addEventListener: (name, fn) => {
      events[name] = fn;
    },
  };
  runInNewContext(source, {
    self,
    fetch,
    URL,
    AbortController,
    Response,
    crypto,
    setTimeout,
    clearTimeout,
  });
  return {
    events,
    request(path, options = {}) {
      let result;
      events.fetch?.({
        request: {
          url: new URL(path, site).href,
          mode: "navigate",
          destination: "document",
          method: "GET",
          ...options,
        },
        respondWith(value) {
          result = value;
        },
      });
      return result;
    },
  };
}

test("Portal recovery leaves POSTs, API reads, assets and redirects to the browser", () => {
  const w = worker(() => assert.fail("unexpected fetch"));
  for (const path of [
    "/api",
    "/healthz",
    "/sw.js",
    "/?code=example",
    "/setup?error=oops",
    "/assets/index.js",
    "https://example.invalid/setup",
    "/s/private/other",
    "/other",
  ])
    assert.equal(w.request(path), undefined);
  for (const options of [
    { method: "POST" },
    { method: "HEAD" },
    { mode: "cors" },
    { destination: "iframe" },
  ])
    assert.equal(w.request("/setup", options), undefined);
  const other = worker(
    () => assert.fail("unexpected fetch"),
    "https://other.example.invalid",
  );
  assert.equal(other.request("/api?manifest=sample"), undefined);
  assert.equal(
    other.request("/student.platform", { method: "POST" }),
    undefined,
  );
  assert.equal(typeof other.events.push, "function");
  assert.equal(typeof other.events.notificationclick, "function");
});

test("Standalone portals outside Render can recover offline without requesting a health endpoint", async () => {
  const other = worker(async () => {
    throw Error("offline");
  }, "https://other.example.invalid");
  const offline = await other.request("/s/test_role");
  assert.equal(offline.status, 503);
  assert.equal(offline.headers.get("cache-control"), "no-store");
  const html = await offline.text();
  assert.match(html, /Reconnect to the internet/);
  assert.doesNotMatch(html, /test_role|<input|caches\./);
  const hooks = {};
  const heading = {},
    status = {};
  let reloads = 0;
  runInNewContext(html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1], {
    window: {
      addEventListener(name, cb) {
        hooks[name] = cb;
      },
    },
    location: {
      reload() {
        reloads++;
      },
    },
    navigator: { onLine: true },
    document: {
      querySelector: (s) => (s === "h1" ? heading : s === "p" ? status : {}),
    },
    fetch() {
      assert.fail("No probes outside Render");
    },
  });
  assert.match(status.textContent, /Reconnect/);
  assert.equal(reloads, 0);
  hooks.online();
  assert.equal(reloads, 1);
});

test("Successful pages and application errors pass through unchanged", async () => {
  for (const status of [200, 400, 401, 403, 404, 429, 500]) {
    const response = new Response("unchanged", { status });
    assert.equal(
      await worker(async () => response).request("/setup"),
      response,
    );
  }
});

test("Only a temporary gateway or connection failure shows the private, bounded retry page", async () => {
  const nonces = new Set();
  for (const [path, status] of [
    ["/setup", 502],
    ["/student.platform", 503],
    ["/s/private_portal-123", 504],
    ["/", 0],
  ]) {
    let calls = 0;
    const w = worker(async () => {
      calls++;
      if (!status) throw Error("offline");
      return new Response("Bad Gateway", { status });
    });
    const r = await w.request(path);
    const html = await r.text();
    assert.equal(calls, 1);
    assert.equal(r.status, 503);
    assert.equal(r.headers.get("cache-control"), "no-store");
    assert.equal(r.headers.get("referrer-policy"), "no-referrer");
    assert.match(html, /Connecting to your portal/);
    assert.match(html, /fetch\("\/healthz"/);
    assert.match(html, /credentials: "omit"/);
    assert.match(html, /90000/);
    assert.doesNotMatch(html, /private_portal|\/api|<form|<input|caches\./);
    const nonce = html.match(/<script nonce="([^"]+)"/)[1];
    assert(
      r.headers
        .get("content-security-policy")
        .includes("script-src 'nonce-" + nonce + "'"),
    );
    nonces.add(nonce);
  }
  assert.equal(nonces.size, 4);
});

test("Built worker only caches release-pinned public assets and serves the same entry to every role", async () => {
  const js = readFileSync(new URL("../dist/sw.js", import.meta.url), "utf8");
  const events = {},
    removed = [],
    reads = [];
  const manifest = JSON.parse(js.match(/const shell = (\{.+\});/)[1]);
  assert(Object.keys(manifest.files).some((p) => p.endsWith(".js")));
  assert(Object.keys(manifest.files).some((p) => p.endsWith(".css")));
  const name = "skilltrail-shell-" + manifest.version;
  const assets = new Map();
  const self = {
    location: new URL(origin),
    clients: { claim() {} },
    skipWaiting() {},
    addEventListener(k, fn) {
      events[k] = fn;
    },
  };
  const caches = {
    async open(k) {
      assert.equal(k, name);
      return {
        async addAll(requests) {
          for (const req of requests) {
            const path = new URL(req.url).pathname;
            assert.match(
              path,
              /^\/(index\.html|assets\/[\w.-]+\.(js|css)|brand\/(fonts\/)?[\w.-]+\.(png|ttf|webp))$/,
            );
            assert.equal(req.credentials, "omit");
            assert.equal(req.referrerPolicy, "no-referrer");
            assert.equal(req.redirect, "error");
            const bytes = readFileSync(
              new URL("../dist" + path, import.meta.url),
            );
            const digest = Buffer.from(
              await crypto.subtle.digest("SHA-256", bytes),
            ).toString("base64");
            assert.equal(req.integrity, "sha256-" + digest);
            assets.set(path, new Response(bytes));
          }
        },
      };
    },
    async keys() {
      return [name, "skilltrail-shell-previous", "other-app"];
    },
    async delete(k) {
      removed.push(k);
    },
    async match(p, opts) {
      assert.equal(opts.cacheName, name);
      reads.push(p);
      return assets.get(p);
    },
  };
  runInNewContext(js, {
    self,
    caches,
    URL,
    crypto,
    Response,
    Request: class extends Request {
      constructor(input, options) {
        super(new URL(input, origin), options);
      }
    },
    fetch() {
      assert.fail("Unexpected network attempt");
    },
  });
  for (const step of ["install", "activate"]) {
    let operation;
    events[step]({ waitUntil: (p) => (operation = p) });
    await operation;
  }
  assert.deepEqual(removed, ["skilltrail-shell-previous"]);
  const visit = (path, method = "GET", mode = "navigate") => {
    let result;
    events.fetch({
      request: {
        url: new URL(path, origin).href,
        method,
        mode,
        destination: "document",
      },
      respondWith(p) {
        result = p;
      },
    });
    return result;
  };
  for (const path of [
    "/",
    "/student.platform",
    "/s/synthetic_role",
    "/setup",
    "/setup?release=2",
  ])
    assert.equal(await visit(path), assets.get("/index.html"));
  for (const path of [
    "/api",
    "/api?manifest=test",
    "/healthz",
    "/setup?code=x",
    "/setup?release=2&code=x",
    "/setup?release=private",
    "/s/private?release=2",
    "/s/test?token=x",
    "https://other.invalid/",
  ])
    assert.equal(visit(path), undefined);
  assert.equal(visit("/setup", "POST"), undefined);
  assert.deepEqual(reads, Array(5).fill("/index.html"));
  const file = Object.keys(manifest.files).find((path) => path.endsWith(".js"));
  assert.equal(await visit(file, "GET", "cors"), assets.get(file));
});
