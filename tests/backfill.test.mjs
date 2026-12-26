import assert from "node:assert/strict";
import test from "node:test";
import { act, demo, view } from "../server/campus.mjs";
import { snapshot } from "../server/snapshots.mjs";
import { activityTotals, historyYears } from "../src/activity.ts";
import { dayMs, kitDay } from "../server/streaks.mjs";
import { contestSnapshot } from "../server/contest-source.mjs";
import { recordRefresh, plan } from "../server/tracking.mjs";

const at = Date.parse("2026-12-26T08:30Z"),
  linkedAt = at - 2 * dayMs;
const handle = "kit_learner";
function cf(id, age, contestId, index, ok = true) {
  return {
    id,
    creationTimeSeconds: at / 1000 - age,
    contestId,
    problem: { contestId, index, name: "Problem " + index },
    verdict: ok ? "OK" : "WRONG_ANSWER",
    author: { participantType: "CONTESTANT", members: [{ handle }] },
  };
}
const cfRows = () =>
  Array.from({ length: 1160 }, (_, i) =>
    cf(1200 - i, 200000 + i, 20 + Math.floor(i / 8), "p" + i),
  );
const feed =
  (rows, fail = false) =>
  async (url) => {
    const u = new URL(url);
    const start = Number(u.searchParams.get("from")) - 1;
    if (start > 0 && fail) return new Response("", { status: 429 });
    return Response.json({
      status: "OK",
      result: start < 0 ? [] : rows.slice(start, start + 1000),
    });
  };
async function step(a, request, stamp = at) {
  const data = await snapshot(a.name, a.detail, request, stamp, {
    index: a.historyIndex,
    linkedAt: a.linkedAt || a.at,
  });
  recordRefresh(a, data);
}
test("Codeforces continues at the overlap when new work arrives. Older contests, repeats and before/after counts survive another refresh", async () => {
  const a = { name: "Codeforces", detail: handle, at: linkedAt };
  const rows = cfRows();
  await step(a, feed(rows));
  assert.equal(a.sync.window, 1000);
  assert.equal(a.sync.historyPending, true);
  assert.equal(a.tracking.next, at + 60000);
  rows.unshift(cf(1201, 2, 20, "p0", false));
  await step(a, feed(rows), at + 60000);
  assert.equal(a.sync.window, 1161);
  assert.equal(a.sync.historyPending, false);
  assert.equal(a.sync.solved, 1160);
  assert.equal(a.sync.attempted, 1160);
  assert.equal(a.rounds.length, 145);

  assert.equal(a.rounds.find((x) => x.id === "20").submissions, 9);
  assert.equal(activityTotals([a], -1).solved, 1160);
  assert.equal(activityTotals([a], -1).contests, 145);
  assert.equal(activityTotals([a], -2).submissions, 1);
  assert.equal(activityTotals([a], -2).solved, 0);
  assert.equal(activityTotals([a], -2).contests, 0);
  await step(a, feed(rows), at + 180000);
  assert.equal(a.sync.window, 1161);
  assert.equal(a.sync.solved, 1160);
  assert.equal(a.rounds.length, 145);
  assert.equal(a.sync.recent[0].solved, true);
});
test("Earlier page failure keeps current results, retries safely, and never exports the server index", async () => {
  const d = demo(),
    [s, rep, teacher] = d.members;
  const a = {
    name: "Codeforces",
    kind: "Account",
    id: "abc",
    member: s.id,
    detail: handle,
    at: linkedAt,
  };
  d.items = [a];
  d.demo = false;
  const rows = cfRows();
  await step(a, feed(rows));
  await step(a, feed(rows, true), at + 60000);
  assert.equal(a.sync.window, 1000);
  assert.equal(a.tracking.partial, true);
  assert.equal(a.tracking.next, at + 660000);
  assert.ok(a.historyIndex.packed);
  const queue = plan(d, at + 660000);
  assert.equal(queue.groups[0][0].context.index.packed, a.historyIndex.packed);
  await step(a, feed(rows), at + 660000);
  const report = view(d, teacher).platformReport.find((x) => x.id === s.id);
  assert.equal(activityTotals(report.profiles, -1).contests, 145);
  assert.equal(activityTotals(report.profiles, -1).solved, 1160);
  for (const payload of [
    view(d, s),
    view(d, teacher),
    view(d, rep),
    act(d, teacher, { op: "studentResults", id: s.id }),
  ])
    assert.ok(!JSON.stringify(payload).includes(a.historyIndex.packed));
  act(d, s, {
    op: "item",
    id: a.id,
    name: a.name,
    kind: "Account",
    detail: "new_user",
  });
  assert.equal(a.historyIndex, undefined);
  assert.equal(a.sync, undefined);
  assert.equal(a.rounds, undefined);
  assert.ok(a.linkedAt);
});
test("AtCoder scans old pages in order, includes a recent tail while importing and enriches an old rated round without counting later practice", async () => {
  const a = { name: "AtCoder", detail: handle, at: linkedAt };
  const start = (at - 500 * dayMs) / 1000;
  const rows = Array.from({ length: 1010 }, (_, i) => ({
    id: i + 1,
    epoch_second: start + Math.floor(i / 3),
    user_id: handle,
    contest_id: "abc001",
    problem_id: "abc001_" + i,
    result: "AC",
  }));
  rows.push({
    ...rows[0],
    id: 2001,
    epoch_second: at / 1000 - 2,
    problem_id: "today",
  });
  const request = async (url) => {
    const u = new URL(url);
    if (u.host === "atcoder.jp")
      return Response.json([
        {
          ContestScreenName: "abc001",
          ContestNameEn: "Older contest",
          EndTime: new Date((start + 10) * 1000).toISOString(),
          Place: 24,
          IsRated: true,
        },
      ]);
    if (url.includes("resources"))
      return Response.json([
        { id: "abc001", start_epoch_second: start, duration_second: 10 },
      ]);
    const from = Number(u.searchParams.get("from_second"));
    return Response.json(
      rows.filter((r) => r.epoch_second >= from).slice(0, 500),
    );
  };
  await step(a, request);
  assert.equal(a.sync.window, 501);
  assert.equal(a.sync.historyPending, true);
  assert.equal(a.sync.periods[1].solved, 1);
  assert.equal(a.rounds[0].solved, undefined);
  await step(a, request, at + 60000);
  assert.equal(a.sync.historyPending, true);
  await step(a, request, at + 120000);
  assert.equal(a.sync.historyPending, false);
  assert.equal(a.sync.window, 1011);
  assert.equal(a.rounds[0].solved, 30);
  assert.equal(activityTotals([a], -1).solved, 1010);
  assert.deepEqual(historyYears([a]), [2026, 2025]);
  assert.equal(activityTotals([a], 2025).contests, 1);
  assert.equal(activityTotals([a], 2025).attempted, 1010);
  assert.equal(activityTotals([a], 2026).solved, 1);
  assert.equal(activityTotals([a], 2026).contests, 0);
  assert.equal(activityTotals([a], -2).solved, 1);
  assert.equal(activityTotals([a], -1).contests, 1);
  assert.deepEqual(a.practiceDays, [kitDay(at) - 500, kitDay(at)]);
  await step(a, request, at + 180000);
  assert.equal(a.sync.window, 1011);
  assert.equal(a.rounds[0].submissions, 30);
});
test("Prior totals stay separate from public and campus totals. Only the learner can change them", () => {
  const d = demo(),
    [s, rep, teacher] = d.members;
  const a = d.items.find((i) => i.member === s.id && i.name === "CodeChef");
  const b = {
    op: "recordResults",
    id: a.id,
    name: a.name,
    handle: a.detail,
    priorTotals: {
      date: "2024-02-20",
      attempted: "123",
      solved: "98",
      contests: "13",
      submissions: "254",
      review: "Verified",
    },
  };
  const before = view(d, s).ranks;
  for (const m of [rep, teacher]) assert.throws(() => act(d, m, b));
  for (const invalid of [
    { attempted: "10" },
    { submissions: 8 },
    { date: "2024-02-30" },
    { date: "2099-01-01" },
    { contests: -5 },
  ])
    assert.throws(() =>
      act(d, s, { ...b, priorTotals: { ...b.priorTotals, ...invalid } }),
    );
  act(d, s, b);
  assert.equal(activityTotals([a]).contests, null);
  assert.equal(a.priorTotals.review, undefined);
  assert.equal(
    act(d, teacher, { op: "studentResults", id: s.id }).profiles.find(
      (i) => i.name === a.name,
    ).priorTotals.solved,
    98,
  );
  assert.deepEqual(view(d, s).ranks, before);
  assert.ok(!JSON.stringify(view(d, rep)).includes("2024-02-20"));
  act(d, s, { ...b, priorTotals: null });
  assert.equal(a.priorTotals, undefined);
  act(d, s, b);
  act(d, s, {
    op: "item",
    id: a.id,
    kind: "Account",
    name: a.name,
    detail: "changed_handle",
  });
  assert.equal(a.priorTotals, undefined);
});
test("Optional CLIST imports more than 100 ranked contests per profile without double counting or exposing credentials", async () => {
  const env = { CLIST_USERNAME: "test", CLIST_API_KEY: "only-for-mocks" };
  const rows = Array.from({ length: 225 }, (_, i) => ({
    contest_id: i + 1,
    handle,
    account_id: 11,
    place: i + 20,
    event: "Round " + i,
    date: new Date(at - (i + 1) * dayMs).toISOString(),
  }));
  const a = { name: "CodeChef", detail: handle, at: linkedAt };
  for (let i = 0; i < 3; i++) {
    const data = await contestSnapshot(
      a.name,
      handle,
      async (url) => {
        const u = new URL(url);
        if (url.includes("/account/"))
          return Response.json({
            objects: [{ handle, id: 11, resource: "codechef.com" }],
          });
        const offset = Number(u.searchParams.get("offset"));
        return Response.json({ objects: rows.slice(offset, offset + 100) });
      },
      at + i * 60000,
      env,
      a.contestCursor,
    );
    recordRefresh(a, data);
  }
  assert.equal(a.rounds.length, 225);
  assert.equal(a.contestCursor.offset, 0);
  assert.ok(!JSON.stringify(a).includes(env.CLIST_API_KEY));
  assert.equal(activityTotals([a], -1).contests, 223);
});
