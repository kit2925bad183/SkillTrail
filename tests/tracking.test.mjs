import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, hash } from "../server/campus.mjs";
import { resolveProfile } from "../server/platforms.mjs";
import { checkClist, contestSnapshot } from "../server/contest-source.mjs";
import {
  plan,
  runClock,
  trackingStatus,
  useTicket,
  recordRefresh,
} from "../server/tracking.mjs";
import { sendBatch } from "../server/notifications.mjs";
const now = Date.now(),
  minute = 60000;
function profile(name = "Codeforces", detail = "pupil", member = "s") {
  return {
    id: member + name,
    kind: "Account",
    member,
    at: now - 1,
    name,
    detail,
  };
}
function campus(items = [profile()]) {
  return {
    items,
    members: [{ id: "s", role: "Student", active: true, account: "a" }],
    events: [],
    jobs: [],
    inbox: [],
  };
}
function store(d) {
  const records = new Map([
    ["campus", { value: { campuses: [d] }, revision: 1 }],
  ]);
  return {
    records,
    reads: 0,
    current() {
      return records.get("campus").value.campuses[0];
    },
    async get(k) {
      if (k === "campus") this.reads++;
      return structuredClone(records.get(k));
    },
    async revision(k) {
      return records.get(k)?.revision;
    },
    async save(k, value, revision = 0) {
      if ((records.get(k)?.revision || 0) !== revision)
        throw Object.assign(Error("conflict"), { retryable: true });
      records.set(k, { value: structuredClone(value), revision: revision + 1 });
    },
  };
}
test("A username or public profile link works for each scheduled source", () => {
  for (const [name, link] of [
    ["Codeforces", "https://codeforces.com/profile/kit_1"],
    ["GitHub", "github.com/kit_1"],
    ["AtCoder", "https://atcoder.jp/users/kit_1"],
    ["CodeChef", "https://www.codechef.com/users/kit_1"],
    ["LeetCode", "https://leetcode.com/u/kit_1/"],
  ]) {
    const result = resolveProfile(name, link + "?share=1#tracking");
    assert.equal(result.handle, "kit_1");
    assert.doesNotMatch(result.link, /share|tracking/);
    assert.deepEqual(resolveProfile(name, "", link), result);
    assert.equal(resolveProfile(name, "@kit_1").handle, "kit_1");
    assert.equal(resolveProfile(name, "other", link), null);
  }
  for (const bad of [
    "http://github.com/a",
    "https://github.com.evil.invalid/a",
    "https://user@github.com/a",
    "https://github.com/a/repo",
    "github.com/..",
    "github.com/%2F",
    "//github.com/foo/bar",
    "github.com:9090/student",
    "https://leetcode.com/u/a",
  ])
    assert.equal(resolveProfile("GitHub", bad), null);
});
test("An owner can pause and resume, other students cannot, and relinking drops prior metrics", () => {
  const d = demo(),
    [student, rep] = d.members;
  d.items = [];
  act(d, student, {
    op: "item",
    kind: "Account",
    name: "GitHub",
    link: "https://github.com/kitstudent",
  });
  const a = d.items[0];
  assert.equal(a.detail, "kitstudent");
  const op = {
    op: "tracking",
    paused: true,
    id: a.id,
    name: a.name,
    handle: a.detail,
  };
  assert.throws(() => act(d, rep, op));
  act(d, student, op);
  assert.equal(a.paused, true);
  act(d, student, { ...op, paused: false });
  assert.equal(a.paused, false);
  recordRefresh(a, { at: now, days: [], repositories: 3 });
  act(d, student, {
    op: "item",
    id: a.id,
    name: a.name,
    kind: a.kind,
    detail: "newaccount",
  });
  assert.equal(a.sync, undefined);
  assert.equal(a.tracking.next, undefined);
  assert.throws(() => act(d, student, op));
});
test("Scheduler authentication is single-use, race-safe and expires", async () => {
  const db = store(campus()),
    token = "e".repeat(64),
    auth = "SkillTrail " + token;
  const reset = () =>
    db.records.set("tracking-ticket-v1", {
      revision: 2,
      value: { digest: hash(token), at: now },
    });
  reset();
  for (const invalid of [
    "",
    undefined,
    "Bearer " + token,
    "SkillTrail " + "0".repeat(64),
  ])
    assert.equal(await useTicket(db, invalid, now), false);
  assert.equal(await useTicket(db, auth, now + 56000), false);
  assert.equal(await useTicket(db, auth, now - 6000), false);
  const results = await Promise.all([
    useTicket(db, auth, now),
    useTicket(db, auth, now),
  ]);
  assert.deepEqual(results.sort(), [false, true]);
  assert.equal(await useTicket(db, auth, now), false);
});
test("Due tasks are fair, capped and restricted to eligible active learners", () => {
  const d = campus([]);
  for (let n = 0; n < 12; n++) {
    const member = "m" + n;
    d.members.push({
      id: member,
      role: n === 6 ? "Class Rep" : n === 5 ? "Teacher" : "Student",
      active: n !== 4,
      account: n !== 3,
    });
    for (const source of [
      "GitHub",
      "AtCoder",
      "Codeforces",
      "LeetCode",
      "CodeChef",
      "Kaggle",
    ])
      d.items.push({
        ...profile(source, "student" + n, member),
        at: now + n - 200,
        paused: n === 1,
      });
  }
  d.items.reverse();
  const pending = plan(d, now).groups.flat();
  assert.equal(pending.length, 5);
  assert.ok(pending.every((x) => ["m0", "m2"].includes(x.member)));
  assert.equal(
    plan(d, now, { githubAfter: now + 1 }, true).groups.flat().length,
    6,
  );
  for (const a of d.items.filter((i) => i.member === "m0" || i.member === "m2"))
    a.tracking = { next: now + 100 };
  assert.ok(
    plan(d, now)
      .groups.flat()
      .some((x) => x.member === "m6"),
  );
  d.demo = true;
  assert.equal(plan(d, now).groups.length, 0);
});
test("Checking a closed app stores fresh data, preserves history on failure, backs off and skips idle reads", async () => {
  const db = store(campus());
  let requests = 0;
  const load = async () => {
    requests++;
    return {
      at: now,
      days: [],
      solved: 8,
      rounds: [{ id: "x", at: now - 100, title: "Contest" }],
    };
  };
  await runClock(db, { now, load });
  assert.equal(db.current().items[0].sync.solved, 8);
  await runClock(db, { now: now + minute, load });
  const reads = db.reads;
  await runClock(db, { now: now + 2 * minute, load });
  assert.equal(db.reads, reads);
  assert.equal(requests, 1);
  await runClock(db, {
    now: now + 15 * minute,
    load: async () => {
      throw Error("offline");
    },
  });
  const a = db.current().items[0];
  assert.equal(a.tracking.next, now + 20 * minute);
  assert.equal(a.rounds.length, 1);
  assert.equal(a.sync.solved, 8);
  assert.equal((await trackingStatus(db)).lastBatch, undefined);
  assert.equal((await trackingStatus(db, true)).lastBatch.failed, 1);
  assert.doesNotMatch(
    JSON.stringify(await trackingStatus(db, true)),
    /pupil|student/i,
  );
});
test("Results arriving after a pause, relink, manual check or deactivation cannot overwrite a student", async () => {
  for (const change of [
    (d) => (d.items[0].paused = true),
    (d) => (d.items[0].detail = "new"),
    (d) => (d.members[0].active = false),
    (d) => (d.items[0].tracking = { version: "changed" }),
    (d) => (d.items = []),
  ]) {
    const db = store(campus());
    await runClock(db, {
      now,
      load: async () => {
        change(db.current());
        db.records.get("campus").revision++;
        return { at: now, days: [], solved: 4 };
      },
    });
    assert.equal(db.current().items[0]?.sync, undefined);
  }
});
test("A revision conflict retries only the merge and keeps concurrent edits", async () => {
  const db = store(campus());
  const save = db.save.bind(db);
  let calls = 0,
    conflict = true;
  db.save = async (k, v, r) => {
    if (k === "campus" && conflict) {
      conflict = false;
      db.current().other = true;
      db.records.get("campus").revision++;
    }
    return save(k, v, r);
  };
  await runClock(db, {
    now,
    load: async () => {
      calls++;
      return { at: now, days: [], solved: 1 };
    },
  });
  assert.equal(calls, 1);
  assert.equal(db.current().other, true);
  assert.equal(db.current().items[0].sync.solved, 1);
});
test("Only eligible automatic contest alerts are reserved once across repeated ticks", async (t) => {
  const old = { ...process.env };
  t.after(() => {
    for (const key of ["SMTP_URL", "MAIL_FROM"])
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
  });
  process.env.SMTP_URL = "smtp://dummy.invalid";
  process.env.MAIL_FROM = "dummy@example.invalid";
  const d = demo(),
    e = d.events[0];
  d.demo = false;
  d.items = [];
  d.events = [e];
  d.inbox = [];
  d.jobs = [];
  e.starts = now + 31 * minute;
  e.deadline = now + 10 * minute;
  e.responses[1].status = "Declined";
  d.members[0].prefs = { email: false };
  d.inbox.push({ id: "other", member: d.members[0].id, kind: "News" });
  d.jobs.push({
    id: "other",
    notice: "other",
    channel: "email",
    due: now - 1,
    status: "queued",
  });
  const db = store(d);
  const accepted = [];
  const deliver = (jobs, at) =>
    sendBatch(jobs, at, async ({ m, n }) => {
      accepted.push([m.id, n.automatic]);
    });
  const check = await runClock(db, {
    now,
    deliver,
    probe: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(check.state, "unavailable");
  assert.equal(accepted.length, 0);
  await runClock(db, { now: now + minute, deliver });
  const total = accepted.length;
  assert.ok(total > 0);
  assert.ok(
    accepted.every(
      ([m, a]) => a && m !== d.members[0].id && m !== e.responses[1].member,
    ),
  );
  assert.ok(accepted.some(([m]) => m === d.members[2].id));
  await runClock(db, { now: now + 2 * minute, deliver });
  assert.equal(accepted.length, total);
  assert.equal(db.current().jobs[0].status, "queued");
});
test("CLIST imports exact ranked accounts, ignores ambiguous points and never treats contests as practice", async () => {
  const env = {
    CLIST_USERNAME: "campus",
    CLIST_API_KEY: "fake-for-unit-tests",
  };
  for (const name of ["CodeChef", "LeetCode"]) {
    const handle = name === "LeetCode" ? "alice@.com" : "alice",
      resource = name.toLowerCase() + ".com";
    const a = {
      ...profile(name, "alice"),
      practiceDays: [100],
      entries: [{ id: "p" }],
    };
    const data = await contestSnapshot(
      name,
      "alice",
      async (url, options) => {
        assert.equal(new URL(url).origin, "https://clist.by");
        assert.ok(!url.includes(env.CLIST_API_KEY));
        assert.equal(options.redirect, "error");
        assert.equal(
          options.headers.Authorization,
          "ApiKey campus:" + env.CLIST_API_KEY,
        );
        if (url.includes("/account/"))
          return Response.json({ objects: [{ id: 8, handle, resource }] });
        assert.ok(url.includes("account_id=8"));
        const row = {
          account_id: 8,
          handle,
          contest_id: 5,
          event: "Final",
          date: "2024-06-17T10:00:00",
          place: 15,
          score: 100,
          new_rating: 1550,
          problems: { A: { result: "+2" }, B: { result: "-1" } },
        };
        return Response.json({
          objects: [
            row,
            { ...row, contest_id: 6, problems: { A: { result: 150 } } },
            { ...row, place: null, contest_id: 7 },
          ],
        });
      },
      now,
      env,
    );
    recordRefresh(a, data);
    recordRefresh(a, data);
    assert.equal(a.rounds.length, 2);
    assert.equal(a.rounds[0].solved, 1);
    assert.equal(a.rounds[1].solved, undefined);
    assert.deepEqual(a.practiceDays, [100]);
    assert.equal(a.entries.length, 1);
    assert.equal(a.sync, undefined);
    assert.ok(!JSON.stringify(a).includes(env.CLIST_API_KEY));
  }
  await assert.rejects(
    contestSnapshot(
      "CodeChef",
      "alice",
      async () =>
        Response.json({
          objects: [{ id: 8, handle: "other", resource: "codechef.com" }],
        }),
      now,
      env,
    ),
  );
});

test("A slow batch releases remaining jobs for next minute without spending a retry", async () => {
  const [job] = await sendBatch(
    [{ j: { status: "sending", attempt: 1 } }],
    now,
    async () => assert.fail("Should not start"),
    now - 1000,
  );
  assert.equal(job.status, "queued");
  assert.equal(job.attempt, 0);
});

test("CLIST check authenticates against just the two platform catalogue entries", async () => {
  const env = { CLIST_USERNAME: " campus ", CLIST_API_KEY: " fake-test-key\n" };
  let called = 0;
  const provider = async (raw, options) => {
    called++;
    const url = new URL(raw);
    assert.equal(
      url.origin + url.pathname,
      "https://clist.by/api/v4/resource/",
    );
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      format: "json",
      name__in: "codechef.com,leetcode.com",
      limit: "2",
    });
    assert.equal(options.redirect, "error");
    assert.equal(options.cache, "no-store");
    assert.equal(options.headers.Authorization, "ApiKey campus:fake-test-key");
    return Response.json({
      objects: [{ name: "leetcode.com" }, { name: "codechef.com" }],
    });
  };
  assert.equal(await checkClist(provider, {}), "missing-both");
  assert.equal(
    await checkClist(provider, { ...env, CLIST_USERNAME: "  " }),
    "missing-username",
  );
  assert.equal(
    await checkClist(provider, { ...env, CLIST_API_KEY: "" }),
    "missing-key",
  );
  assert.equal(
    await checkClist(provider, { ...env, CLIST_API_KEY: "ApiKey wrong" }),
    "invalid-key",
  );
  assert.equal(
    await checkClist(provider, { ...env, CLIST_USERNAME: "invalid user" }),
    "invalid-username",
  );
  assert.equal(called, 0);
  assert.equal(await checkClist(provider, env), "connected");
  assert.equal(called, 1);
  assert.equal(
    await checkClist(
      async () => Response.json({ objects: [{ name: "leetcode.com" }] }),
      env,
    ),
    "incomplete",
  );
  for (const [status, state] of [
    [401, "rejected"],
    [403, "denied"],
    [429, "limited"],
    [400, "unexpected"],
    [503, "unavailable"],
    [200, "unexpected"],
  ]) {
    assert.equal(
      await checkClist(
        async () => new Response("private upstream text", { status }),
        env,
      ),
      state,
    );
  }
  assert.equal(
    await checkClist(async () => {
      throw Error("private upstream text");
    }, env),
    "unavailable",
  );
});
test("Only administrators can see the cached result, which resets on deployment even when profiles are idle", async () => {
  const original = process.env.VERCEL_DEPLOYMENT_ID;
  try {
    process.env.VERCEL_DEPLOYMENT_ID = "first";
    const db = store(campus([]));
    let calls = 0;
    const probe = async () => (++calls === 1 ? "connected" : "limited");
    const tick = (n) =>
      runClock(db, { now: now + n * minute, clist: true, probe });
    const first = { state: "connected", at: now };
    assert.deepEqual(await tick(0), first);
    assert.deepEqual(await tick(1), first);
    assert.deepEqual((await trackingStatus(db, true)).clistCheck, first);
    assert.equal("clistCheck" in (await trackingStatus(db)), false);
    assert.equal(calls, 1);
    process.env.VERCEL_DEPLOYMENT_ID = "second";
    assert.equal((await trackingStatus(db, true)).clistCheck, null);
    assert.deepEqual(await tick(2), { state: "limited", at: now + 2 * minute });
    await tick(11);
    assert.equal(calls, 2);
    await tick(12);
    assert.equal(calls, 3);
  } finally {
    if (original === undefined) delete process.env.VERCEL_DEPLOYMENT_ID;
    else process.env.VERCEL_DEPLOYMENT_ID = original;
  }
});

test("Missing settings are checked again offline even when the deployment has no identifier", async () => {
  const db = store(campus([]));
  const env = {};
  const probe = () =>
    checkClist(async () => {
      throw Error("Unexpected external call");
    }, env);
  assert.deepEqual(await runClock(db, { now, clist: false, probe }), {
    state: "missing-both",
    at: now,
  });
  env.CLIST_USERNAME = "campus";
  assert.deepEqual(
    await runClock(db, { now: now + minute, clist: false, probe }),
    { state: "missing-key", at: now + minute },
  );
});
