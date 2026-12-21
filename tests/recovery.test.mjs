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
  const other = worker(null, "https://other.example.invalid");
  assert.equal(other.events.fetch, undefined);
  assert.equal(typeof other.events.push, "function");
  assert.equal(typeof other.events.notificationclick, "function");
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
