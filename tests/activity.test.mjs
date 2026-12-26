import test from "node:test";
import assert from "node:assert/strict";
import { snapshot } from "../server/snapshots.mjs";
import { kitDay, saveActivity, publicPeriods } from "../server/streaks.mjs";
import { plan, recordRefresh, runClock } from "../server/tracking.mjs";
import { act, view, demo } from "../server/campus.mjs";
import { activityTotals } from "../src/activity.ts";

const at = Date.parse("2026-12-24T18:33:00Z");
const minute = 60000,
  second = at / 1000;
const account = () => ({
  name: "Codeforces",
  detail: "kit_01",
  kind: "Account",
  member: "s",
  id: "cf",
});
function cf(id, index, when, verdict, mode = "CONTESTANT", handle = "kit_01") {
  return {
    id,
    contestId: 105,
    creationTimeSeconds: second - when,
    author: { members: [{ handle }], participantType: mode },
    verdict,
    problem: { index, name: "Problem " + index, contestId: 105 },
    source: "never-retain-this",
  };
}
const sample = [
  cf(1, "A", 400, "OK"),
  cf(2, "A", 120, "WRONG_ANSWER"),
  cf(2, "A", 120, "WRONG_ANSWER"),
  cf(3, "B", 90, "OK"),
  cf(4, "B", 60, "OK"),
  cf(5, "C", 55, "WRONG_ANSWER"),
  cf(6, "D", 40, "OK", "PRACTICE"),
  cf(7, "E", 33, "OK", "VIRTUAL"),
  cf(8, "F", 10, "OK", "CONTESTANT", "unrelated"),
  cf(9, "G", -100, "OK"),
];
const load = (rows) =>
  snapshot(
    "Codeforces",
    "kit_01",
    async (url) =>
      Response.json({
        status: "OK",
        result: url.includes("user.status") ? rows : [],
      }),
    at,
  );
test("Attempts count distinct problems while repeated submissions and verdicts stay separate", async () => {
  const result = await load(sample);
  assert.equal(result.attempted, 5);
  assert.equal(result.solved, 4);
  assert.equal(result.window, 7);
  assert.equal(result.lastActivityAt, at - 33000);
  assert.deepEqual(result.periods[1], {
    attempted: 5,
    solved: 3,
    submissions: 6,
  });
  assert.deepEqual(result.periods[7], {
    attempted: 5,
    solved: 4,
    submissions: 7,
  });
  assert.equal(result.recent.find((r) => r.title === "Problem A").solved, true);
  assert.equal(result.rounds.length, 1);
  const [r] = result.rounds;
  assert.equal(r.attempted, 3);
  assert.equal(r.solved, 2);
  assert.equal(r.submissions, 5);
  assert.doesNotMatch(
    JSON.stringify(result),
    /never-retain-this|unrelated|Problem F|Problem G/,
  );
});
test("A refresh never doubles contests or counts a retry as a new problem", async () => {
  const a = account();
  const data = await load(sample);
  saveActivity(a, data);
  saveActivity(a, data);
  const totals = activityTotals([a], 0, kitDay(at));
  assert.equal(totals.contests, 1);
  assert.equal(totals.attempted, 5);
  assert.equal(activityTotals([a], 1, kitDay(at)).contests, 0);
  assert.equal(activityTotals([a], 1, kitDay(at) + 1).attempted, null);
  assert.equal(activityTotals([a], 1, kitDay(at)).solved, 3);
  assert.equal(activityTotals([a, a], 7, kitDay(at)).attempted, 10);
  assert.equal(
    activityTotals([{ name: "CodeChef", opens: 12, entries: [{}] }]).contests,
    null,
  );
  assert.equal(
    activityTotals([{ name: "GitHub", sync: { window: 30, pushes: 3 } }])
      .attempted,
    null,
  );
  const report = {
    name: a.name,
    sync: a.sync,
    publicCount: 1,
    publicPeriods: publicPeriods(a.rounds, kitDay(at)),
  };
  assert.deepEqual(
    activityTotals([report], 7, kitDay(at)),
    activityTotals([a], 7, kitDay(at)),
  );
  saveActivity(a, await load(sample.slice(4)));
  assert.equal(a.rounds[0].attempted, 3);
});
test("Keep only eight recent tasks, even for many hundreds of public submissions", async () => {
  const data = await load(
    Array.from({ length: 1000 }, (_, i) => cf(i, "A" + i, i, "OK")),
  );
  assert.equal(data.recent.length, 8);
  assert.equal(data.recent[0].title, "Problem A0");
  assert.equal(data.attempted, 1000);
  assert.equal(data.limited, true);
});
test("AtCoder practice stays separate from official contest attempts inside the published times", async () => {
  const rows = [
    ["a", 700, "WA"],
    ["a", 660, "AC"],
    ["b", 600, "WA"],
    ["b", 50, "AC"],
    ["c", 30, "WA"],
  ].map(([key, age, result], id) => ({
    id,
    user_id: "kit_01",
    contest_id: "abc123",
    problem_id: "abc123_" + key,
    epoch_second: second - age,
    result,
  }));
  const data = await snapshot(
    "AtCoder",
    "kit_01",
    async (url) =>
      Response.json(
        url.includes("/resources/")
          ? [
              {
                id: "abc123",
                start_epoch_second: second - 800,
                duration_second: 700,
              },
            ]
          : url.includes("history/json")
            ? [
                {
                  ContestScreenName: "abc123",
                  ContestNameEn: "KIT round",
                  Place: 200,
                  EndTime: new Date(at - 100000).toISOString(),
                },
              ]
            : rows,
      ),
    at,
  );
  assert.equal(data.attempted, 3);
  assert.equal(data.solved, 2);
  assert.equal(data.rounds.length, 1);
  assert.equal(data.rounds[0].attempted, 2);
  assert.equal(data.rounds[0].submissions, 3);
  assert.equal(data.rounds[0].solved, 1);
  assert.equal(data.items, undefined);
  assert.equal(data.recent.length, 3);
});
test("A full AtCoder page fetches a recent tail, deduplicates overlapping IDs and confirms continuous coverage", async () => {
  const rows = Array.from({ length: 500 }, (_, id) => ({
    id,
    user_id: "kit_01",
    epoch_second: second - 530 + id,
    problem_id: "abc",
    result: "WA",
  }));
  let n = 0;
  const data = await snapshot(
    "AtCoder",
    "kit_01",
    async (url) =>
      Response.json(
        url.includes("history/json")
          ? []
          : n++ === 0
            ? rows
            : [
                rows[499],
                {
                  ...rows[499],
                  id: 501,
                  problem_id: "abc_b",
                  epoch_second: second - 5,
                  result: "AC",
                },
              ],
      ),
    at,
  );
  assert.equal(data.window, 501);
  assert.equal(data.limited, false);
  assert.equal(data.attempted, 2);
  assert.equal(data.solved, 1);
});
test("Scoped staff can request a selected profile's public problems, without leaking them to peers or bulk lists", async () => {
  const d = demo(),
    [student, rep, teacher] = d.members;
  const a = account();
  a.member = student.id;
  d.items = [a];
  const before = view(d, student).ranks;
  recordRefresh(a, await load(sample));
  const report = view(d, teacher).platformReport.find(
    (x) => x.id === student.id,
  );
  assert.equal(report.profiles[0].sync.attempted, 5);
  assert.equal(report.profiles[0].sync.recent, undefined);
  assert.equal(
    view(d, teacher).items.find((i) => i.id === "cf").sync.recent,
    undefined,
  );
  assert.deepEqual(view(d, student).ranks, before);
  assert.equal(
    act(d, teacher, { op: "studentResults", id: student.id }).profiles[0].sync
      .recent.length,
    5,
  );
  assert.throws(() => act(d, rep, { op: "studentResults", id: student.id }));
  assert.throws(() =>
    act(d, teacher, { op: "studentResults", id: d.members[20].id }),
  );
  assert.ok(!view(d, rep).items.some((i) => i.id === "cf"));
});
test("Only recent activity or a matching class contest accelerates the queue. Pauses and retries win", async () => {
  const a = account();
  const d = {
    members: [
      { id: "s", active: true, role: "Student", account: "x", classId: "a" },
    ],
    items: [a],
    events: [],
    jobs: [],
    inbox: [],
  };
  recordRefresh(a, await load(sample));
  assert.equal(a.tracking.next, at + 2 * minute);
  assert.equal(plan(d, at + minute).groups.length, 0);
  assert.equal(plan(d, at + 2 * minute).groups.length, 1);
  recordRefresh(a, { at, days: [], solved: 0, attempted: 0 });
  assert.equal(plan(d, at + 2 * minute).groups.length, 0);
  a.lastOpened = at;
  assert.equal(plan(d, at + 2 * minute).groups.length, 1);
  assert.equal(a.sync.solved, 0);
  delete a.lastOpened;
  const e = {
    type: "Coding contest",
    platform: "Codeforces",
    starts: at,
    ends: at + 3600000,
    audience: ["b"],
    responses: [],
  };
  d.events.push(e);
  assert.equal(plan(d, at + 2 * minute).groups.length, 0);
  e.audience = ["a"];
  assert.equal(plan(d, at + 2 * minute).groups.length, 1);
  e.responses = [{ member: "s", status: "Declined" }];
  assert.equal(plan(d, at + 2 * minute).groups.length, 0);
  e.responses = [];
  a.paused = true;
  assert.equal(plan(d, at + 2 * minute).groups.length, 0);
  a.paused = false;
  a.tracking.failures = 1;
  assert.equal(plan(d, at + 2 * minute).groups.length, 0);
});

test("An unattended second check picks up new submissions and updates the role-scoped dashboard and details", async () => {
  const d = demo(),
    [s, , teacher] = d.members;
  d.demo = false;
  d.jobs = [];
  d.inbox = [];
  d.events = [];
  const a = account();
  a.member = s.id;
  d.items = [a];
  const records = new Map([
    ["campus", { revision: 1, value: { campuses: [d] } }],
  ]);
  const db = {
    async get(k) {
      return structuredClone(records.get(k));
    },
    async revision(k) {
      return records.get(k)?.revision;
    },
    async save(k, value, revision = 0) {
      assert.equal(records.get(k)?.revision || 0, revision);
      records.set(k, { value: structuredClone(value), revision: revision + 1 });
    },
  };
  let calls = 0;
  const worker = (now) =>
    runClock(db, {
      now,
      load: async (name, handle, request, stamp) => {
        calls++;
        return snapshot(
          name,
          handle,
          async (url) =>
            Response.json({
              status: "OK",
              result: url.includes("user.status")
                ? sample.slice(0, calls === 1 ? 2 : 8)
                : [],
            }),
          stamp,
        );
      },
    });
  const state = () => records.get("campus").value.campuses[0];
  const totals = () =>
    view(state(), teacher).platformReport.find((x) => x.id === s.id).profiles[0]
      .sync;
  await worker(at);
  assert.equal(totals().attempted, 1);
  await worker(at + minute);
  assert.equal(calls, 1);
  await worker(at + 2 * minute);
  assert.equal(calls, 2);
  assert.equal(totals().attempted, 5);
  assert.equal(totals().solved, 4);
  assert.equal(
    act(state(), teacher, { op: "studentResults", id: s.id }).profiles[0].rounds
      .length,
    1,
  );
  assert.equal(state().inbox.length, 0);
  assert.equal(state().jobs.length, 0);
});
