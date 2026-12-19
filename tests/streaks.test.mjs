import test from "node:test";
import assert from "node:assert/strict";
import { act, view, demo } from "../server/campus.mjs";
import { snapshot } from "../server/snapshots.mjs";
import {
  dayMs,
  kitDay,
  summarize,
  setCheckIn,
  saveActivity,
  learnerStreaks,
} from "../server/streaks.mjs";
const now = Date.parse("2026-12-19T03:00:00Z"),
  today = kitDay(now);
const sec = (days) => Math.floor((now - days * dayMs) / 1000);
const profile = (d, m, name) =>
  d.items.find(
    (i) => i.member === m.id && i.name === name && i.kind === "Account",
  );
function log(i, day, active = true) {
  return {
    op: "practiceDay",
    id: i.id,
    name: i.name,
    handle: i.detail,
    day,
    active,
  };
}
test("Streaks count distinct India dates through midnight, gaps, leap days and year boundaries", () => {
  const before = Date.parse("2026-12-31T18:29:59.999Z");
  assert.equal(kitDay(before) + 1, kitDay(before + 1));
  assert.equal(
    kitDay(Date.parse("2024-03-01T00:00Z")) -
      kitDay(Date.parse("2024-02-28T00:00Z")),
    2,
  );
  const active = [
    today - 10,
    today - 12,
    today - 11,
    today - 1,
    today - 2,
    today - 1,
    today + 1,
    NaN,
  ];
  const s = summarize(active, today);
  assert.deepEqual([s.current, s.best, s.total, s.last], [2, 3, 5, today - 1]);
  assert.equal(
    summarize(
      active.filter((n) => n <= today),
      today + 1,
    ).current,
    0,
  );
  assert.equal(summarize([...active, today], today).current, 3);
  assert.equal(summarize([], today).current, 0);
  const long = Array.from({ length: 80 }, (_, i) => today - i);
  assert.equal(summarize(long, today).best, 80);
  assert.equal(summarize(long, today).recent.length, 14);
});
test("A learner owns check-ins, can undo them, and cannot change rankings or another person's history", () => {
  const d = demo(),
    [student, rep, teacher] = d.members;
  const i = profile(d, student, "CodeChef");
  const day = kitDay();
  const stats = () => view(d, student).streaks.rows.find((x) => x.id === i.id);
  const boardBefore = view(d, student).ranks;
  act(d, student, { op: "platformOpen", id: i.id });
  assert.equal(stats().current, 0);
  const payload = log(i, day);
  for (const user of [rep, teacher]) assert.throws(() => act(d, user, payload));
  for (const bad of [
    { day: day + 1 },
    { day: day - 14 },
    { day: day - 1.5 },
    { active: "yes" },
    { name: "LeetCode" },
    { handle: "different" },
  ])
    assert.throws(() => act(d, student, { ...payload, ...bad }));
  act(d, student, payload);
  act(d, student, payload);
  act(d, student, log(i, day - 1));
  act(d, student, log(i, day - 2));
  assert.equal(stats().current, 3);
  assert.equal(stats().total, 3);
  act(d, student, log(i, day - 1, false));
  assert.equal(stats().current, 1);
  assert.equal(stats().total, 2);
  assert.deepEqual(view(d, student).ranks, boardBefore);
  assert(!view(d, rep).streaks.rows.some((r) => r.id === i.id));
  assert(!view(d, teacher).streaks);
  assert(!JSON.stringify(view(d, teacher)).includes("practiceDays"));
  act(d, student, {
    op: "item",
    id: i.id,
    name: i.name,
    kind: "Account",
    detail: "new-handle",
  });
  assert.equal(stats().total, 0);
  assert.throws(() => act(d, student, payload));
  act(d, student, { op: "remove", id: i.id });
  assert.equal(stats(), undefined);
});
test("Automatic streaks use real learning actions and preserve the separate quiz answer counter", () => {
  const d = demo(),
    [s] = d.members;
  const personal = () => view(d, s).streaks.rows[0];
  assert.equal(personal().total, 0);
  act(d, s, { op: "quizStart", course: "java", level: "Easy", count: 5 });
  assert.equal(personal().total, 0);
  const run = view(d, s).studio.run;
  act(d, s, { op: "quizAnswer", run: run.id, pos: run.pos, choice: 0 });
  assert.equal(personal().current, 1);
  const answerStreak = view(d, s).studio.streak;
  act(d, s, { op: "lesson", id: "c-1", answer: "3" });
  act(d, s, { op: "study", id: 0, choice: 1 });
  assert.equal(personal().total, 1);
  assert.equal(view(d, s).studio.streak, answerStreak);
  const old = { id: "old", lessons: { "c-1": now - dayMs } };
  assert.equal(learnerStreaks({}, old, [], now).rows[0].current, 1);
});
test("Codeforces counts only accepted days, merges overlapping windows and never logs profile opens", async () => {
  const a = (offset, verdict = "OK") => ({
    problem: { contestId: 1, index: "A" },
    creationTimeSeconds: sec(offset),
    verdict,
  });
  const response = await snapshot(
    "Codeforces",
    "kit",
    async () =>
      Response.json({
        status: "OK",
        result: [a(0), a(0), a(1), a(2, "WRONG_ANSWER"), a(4)],
      }),
    now,
  );
  assert.deepEqual(response.days, [today - 4, today - 1, today]);
  assert.equal(response.solved, 1);
  const item = {
    kind: "Account",
    name: "Codeforces",
    detail: "kit",
    practiceDays: [today - 6, today - 5],
  };
  saveActivity(item, response);
  saveActivity(item, response);
  assert.deepEqual(item.practiceDays, [
    today - 6,
    today - 5,
    today - 4,
    today - 1,
    today,
  ]);
  assert.equal(item.sync.days, undefined);
  assert.equal(setCheckIn(item, log(item, today), now), false);
  assert.equal(summarize(item.practiceDays, today).best, 3);
});
test("GitHub draws a public push calendar across pages, ignoring other activity, private events and stale dates", async () => {
  let requests = 0;
  const event = (days) => ({
    type: "PushEvent",
    actor: { login: "Pupil" },
    created_at: new Date(now - days * dayMs).toISOString(),
    public: true,
  });
  const result = await snapshot(
    "GitHub",
    "pupil",
    async (url, opts) => {
      assert.equal(new URL(url).host, "api.github.com");
      assert.equal(opts.redirect, "error");
      requests++;
      if (requests === 1)
        return Response.json({ login: "pupil", public_repos: 4 });
      if (requests === 2)
        return Response.json([
          event(0),
          ...Array(99).fill({ ...event(1), type: "WatchEvent" }),
        ]);
      assert(url.endsWith("page=2"));
      return Response.json([
        event(1),
        event(1),
        { ...event(2), public: false },
        { ...event(3), actor: { login: "other" } },
        event(31),
      ]);
    },
    now,
  );
  assert.deepEqual(result.days, [today - 1, today]);
  assert.equal(result.repositories, 4);
  assert.equal(result.pushes, 3);
  assert.equal(requests, 3);
  assert(!JSON.stringify(result).includes("Pupil"));
});
test("AtCoder uses the correct handle, bounded dates and AC results, preserving the prior record on failure", async () => {
  const item = { name: "AtCoder", kind: "Account", detail: "sample" };
  const row = (d, result = "AC") => ({
    epoch_second: sec(d),
    result,
    user_id: "sample",
    problem_id: "abc",
  });
  const activity = await snapshot(
    "AtCoder",
    "sample",
    async (url) => {
      const u = new URL(url);
      assert.equal(u.origin, "https://kenkoooo.com");
      assert.equal(u.searchParams.get("user"), "sample");
      assert.equal(
        kitDay(Number(u.searchParams.get("from_second")) * 1000),
        today - 29,
      );
      return Response.json([row(0), row(0), row(1, "WA"), row(2), row(31)]);
    },
    now,
  );
  assert.deepEqual(activity.days, [today - 2, today]);
  saveActivity(item, activity);
  const before = structuredClone(item);
  await assert.rejects(
    snapshot(
      "AtCoder",
      "sample",
      async () => Response.json([{ ...row(3), user_id: "another" }]),
      now,
    ),
    /unchanged/,
  );
  assert.deepEqual(item, before);
  assert(!setCheckIn(item, log(item, today), now));
});
