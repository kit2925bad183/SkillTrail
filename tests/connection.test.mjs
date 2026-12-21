import { test } from "node:test";
import assert from "node:assert/strict";
import { waitForServer, readReply } from "../src/connection.ts";

test("Owner readiness waits for the real JSON API and sends no session or private data", async (t) => {
  const replies = [
    new Response("<html>Starting</html>"),
    new Response("Bad Gateway", { status: 502 }),
    Response.json({ role: "Student", signedIn: false }),
  ];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path, options) => {
    calls.push({ path, options });
    return replies.shift();
  });
  const result = await waitForServer(new AbortController().signal);
  assert.equal(result, true);
  assert.equal(calls.length, 3);
  for (const { path, options } of calls) {
    assert.equal(path, "/api");
    assert.equal(options.method, "POST");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.deepEqual(JSON.parse(options.body), { op: "config" });
  }
});

test("A blocked or cancelled connection stays closed and never loops", async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 429 }),
  );
  assert.equal(await waitForServer(controller.signal), false);
  controller.abort();
  assert.equal(await waitForServer(controller.signal), false);
  assert.equal(fetch.mock.callCount(), 1);
});

test("An in-flight check cannot unlock a closed form", async (t) => {
  const controller = new AbortController();
  t.mock.method(globalThis, "fetch", async () => {
    controller.abort();
    return Response.json({ role: "Student", signedIn: false });
  });
  assert.equal(await waitForServer(controller.signal), false);
});

test("Unreadable replies stay separate from key validation errors", async () => {
  for (const status of [200, 502]) {
    const result = readReply(new Response("<html>Starting</html>", { status }));
    await assert.rejects(result, { invalidReply: true, status });
  }
  const bad = Response.json({ error: "Invalid setup key." }, { status: 400 });
  await assert.rejects(readReply(bad), {
    message: "Invalid setup key.",
    status: 400,
  });
  assert.deepEqual(await readReply(Response.json({ sent: true })), {
    sent: true,
  });
});
