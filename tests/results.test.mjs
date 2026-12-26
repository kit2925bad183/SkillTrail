import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, view, tick } from "../server/campus.mjs";
import { snapshot } from "../server/snapshots.mjs";
import { saveActivity, kitDay } from "../server/streaks.mjs";
import { names } from "../server/platforms.mjs";
import { mergeRounds, resultLimit } from "../server/results.mjs";
import {
  campusHistory,
  allResults,
  totals,
  contestURL,
} from "../src/history.ts";

const now = Date.parse("2026-12-15T11:00Z");
const username = "tester";
function cfSubmission(id, mode, index, verdict = "OK", user = username) {
  return {
    contestId: id,
    creationTimeSeconds: now / 1000 - 5000,
    problem: { index, contestId: id },
    author: { participantType: mode, members: [{ handle: user }] },
    verdict,
  };
}
const rating = {
  contestId: 101,
  contestName: "Autumn Cup",
  ratingUpdateTimeSeconds: now / 1000 - 100,
  handle: username,
  rank: 402,
  newRating: 1281,
  oldRating: 1230,
};
function cfFeed(status, ratings) {
  return async (url, opts) => {
    const u = new URL(url);
    assert.equal(u.host, "codeforces.com");
    assert.equal(opts.redirect, "error");
    assert.equal(u.searchParams.get("handle"), username);
    const data = u.pathname === "/api/user.status" ? status : ratings;
    return data
      ? Response.json({ status: "OK", result: data })
      : new Response("", { status: 429 });
  };
}
test("Codeforces combines older ranks and official results without crediting practice, virtuals or duplicate solutions", async () => {
  const rows = [
    cfSubmission(101, "CONTESTANT", "A"),
    cfSubmission(101, "CONTESTANT", "A"),
    cfSubmission(101, "CONTESTANT", "B", "WRONG_ANSWER"),
    cfSubmission(101, "PRACTICE", "C"),
    cfSubmission(103, "VIRTUAL", "A"),
    cfSubmission(104, "CONTESTANT", "D", "WRONG_ANSWER"),
    cfSubmission(105, "CONTESTANT", "A", "OK", "someone"),
  ];
  const response = await snapshot(
    "Codeforces",
    username,
    cfFeed(rows, [
      rating,
      {
        ...rating,
        contestId: 2,
        contestName: "Winter",
        ratingUpdateTimeSeconds: now / 1000 - 3000000,
      },
    ]),
    now,
  );
  const account = { name: "Codeforces", detail: username };
  saveActivity(account, response);
  saveActivity(account, response);
  assert.equal(account.rounds.length, 3);
  const cup = account.rounds.find((r) => r.id === "101");
  assert.equal(cup.rank, 402);
  assert.equal(cup.delta, 51);
  assert.equal(cup.solved, 1);
  assert.equal(cup.dateKind, "Submitted");
  assert.equal(cup.title, "Autumn Cup");
  assert.equal(account.rounds.find((r) => r.id === "104").solved, 0);
  assert.equal(account.rounds.find((r) => r.id === "2").solved, undefined);
  assert.deepEqual(account.practiceDays, [kitDay(now)]);
  assert(!JSON.stringify(account).includes("someone"));
  assert.equal(
    contestURL(allResults([account], []).find((x) => x.id === "101")),
    "https://codeforces.com/contest/101",
  );
  assert.equal(account.sync.rounds, undefined);
  assert.equal(account.historyFailed, false);
  assert.equal(account.historyAt, now);
});
test("When either feed fails, a partial refresh keeps earlier ranks, dates, and practice metrics", async () => {
  const a = {};
  saveActivity(
    a,
    await snapshot(
      "Codeforces",
      username,
      cfFeed([cfSubmission(101, "CONTESTANT", "A")], [rating]),
      now,
    ),
  );
  saveActivity(
    a,
    await snapshot(
      "Codeforces",
      username,
      cfFeed([cfSubmission(101, "CONTESTANT", "B")], null),
      now + 1000,
    ),
  );
  assert(a.historyFailed && !a.practiceFailed);
  assert.equal(a.historyAt, now);
  assert.equal(a.rounds[0].rank, 402);
  const old = structuredClone(a.sync);
  saveActivity(
    a,
    await snapshot(
      "Codeforces",
      username,
      cfFeed(null, [{ ...rating, rank: 305 }]),
      now + 2000,
    ),
  );
  assert(a.practiceFailed && !a.historyFailed);
  assert.deepEqual(a.sync, old);
  assert.equal(a.rounds[0].rank, 305);
  assert.equal(a.rounds[0].solved, 1);
  await assert.rejects(
    snapshot(
      "Codeforces",
      username,
      cfFeed(null, [{ ...rating, handle: "wrong" }]),
      now,
    ),
    /unchanged/,
  );
  await assert.rejects(
    snapshot("Codeforces", username, cfFeed(null, null), now),
    /unchanged/,
  );
  const data = Array.from({ length: resultLimit + 30 }, (_, i) => ({
    id: String(i),
    at: now - i,
  }));
  assert.deepEqual(
    mergeRounds([], data.reverse()),
    data.reverse().slice(0, resultLimit),
  );
});
test("AtCoder standings predate recent practice and do not count practice as a contest", async () => {
  const r = {
    ContestScreenName: "abc321.contest.atcoder.jp",
    ContestNameEn: "AtCoder Beginner Contest 321",
    EndTime: "2023-09-23T22:40:00+09:00",
    Place: 700,
    IsRated: true,
    OldRating: 761,
    NewRating: 742,
  };
  const a = { name: "AtCoder" };
  saveActivity(
    a,
    await snapshot(
      "AtCoder",
      username,
      async (url) => {
        const u = new URL(url);
        if (u.host === "atcoder.jp") {
          assert.equal(u.pathname, "/users/tester/history/json");
          return Response.json([
            r,
            { ...r, ContestScreenName: "abc322", IsRated: false },
            { ...r, ContestScreenName: "../fake" },
          ]);
        }
        assert.equal(u.host, "kenkoooo.com");
        return Response.json([
          {
            user_id: username,
            result: "AC",
            problem_id: "abc320_b",
            epoch_second: now / 1000 - 1000,
          },
        ]);
      },
      now,
    ),
  );
  assert.equal(a.sync.solved, 1);
  assert.equal(a.rounds.length, 2);
  assert.equal(a.rounds[0].delta, -19);
  assert.equal(a.rounds[1].rating, undefined);
  assert.equal(a.rounds[0].solved, undefined);
  assert.equal(
    contestURL(allResults([a], [])[0]),
    "https://atcoder.jp/contests/abc321",
  );
});
test("Every supported linked site allows personal results without points, duplicates, or another learner's history", () => {
  const d = demo(),
    [me, rep, teacher] = d.members;
  const payload = {
    title: "December sprint",
    date: "2024-12-01",
    rank: "11",
    rating: "1760",
    solved: "0",
    source: "KIT",
    review: "Verified",
  };
  for (const name of names) {
    const find = () =>
      d.items.find(
        (i) => i.member === me.id && i.name === name && i.kind === "Account",
      );
    if (!find())
      act(d, me, { op: "item", kind: "Account", name, detail: username });
    const a = find();
    const b = {
      op: "recordResults",
      name: a.name,
      id: a.id,
      handle: a.detail,
      rows: [payload],
    };
    const before = view(d, me).ranks;
    for (const other of [rep, teacher]) assert.throws(() => act(d, other, b));
    act(d, me, b);
    act(d, me, b);
    assert.equal(a.entries.length, 1);
    assert.equal(a.entries[0].solved, 0);
    assert.equal(a.entries[0].at, Date.parse("2024-11-30T18:30Z"));
    assert.equal(a.entries[0].source, undefined);
    assert.deepEqual(view(d, me).ranks, before);
    assert(!JSON.stringify(view(d, rep)).includes("December sprint"));
  }
  const rows = allResults(view(d, me).items, []);
  assert.equal(totals(rows).personal, names.length);
  assert.equal(totals(rows).attended, 0);
  assert.equal(
    totals(rows.filter((r) => r.platform === "CodeChef")).personal,
    1,
  );
});
test("Personal imports validate the complete batch, enforce scope and do not carry data over to a new username", () => {
  const d = demo(),
    [me, rep, teacher, hod, dean, principal, admin] = d.members;
  const a = d.items.find((i) => i.name === "CodeChef" && i.member === me.id);
  const payload = {
    op: "recordResults",
    name: a.name,
    id: a.id,
    handle: a.detail,
  };
  const row = { title: "Personal result", date: "2024-02-29", solved: "3" };
  for (const bad of [
    { date: "2025-02-29" },
    { date: "2099-03-19" },
    { solved: -1 },
    { title: " " },
    { rank: 0 },
    { rating: "NaN" },
    { solved: 1.1 },
    { solved: "01e2" },
  ]) {
    assert.throws(() =>
      act(d, me, {
        ...payload,
        rows: [row, { ...row, title: "invalid", ...bad }],
      }),
    );
    assert.equal(a.entries, undefined);
  }
  act(d, me, { ...payload, rows: [row] });
  assert.throws(() =>
    act(d, me, { ...payload, rows: [{ ...row, solved: 10 }] }),
  );
  const read = { op: "studentResults", id: me.id };
  for (const x of [admin, principal, dean, hod, teacher]) {
    const results = act(d, x, read);
    assert.equal(
      results.profiles.find((x) => x.name === a.name).entries.length,
      1,
    );
    assert(!JSON.stringify(results).includes(me.email));
    assert(!JSON.stringify(view(d, x)).includes("Personal result"));
  }
  for (const x of [me, rep]) assert.throws(() => act(d, x, read));
  assert.throws(() => act(d, teacher, { ...read, id: d.members.at(-1).id }));
  assert.throws(() => act(d, hod, { ...read, id: d.members.at(-1).id }));
  assert.throws(() => act(d, rep, { ...payload, remove: a.entries[0].id }));
  act(d, me, { ...payload, remove: a.entries[0].id });
  assert.equal(a.entries.length, 0);
  act(d, me, { ...payload, rows: [row] });
  a.historyAt = now;
  a.rounds = [{ title: "Private past round" }];
  act(d, me, {
    op: "item",
    id: a.id,
    kind: a.kind,
    name: a.name,
    detail: "changed",
  });
  assert.throws(() => act(d, me, { ...payload, rows: [row] }));
  for (const field of ["entries", "rounds", "historyAt"])
    assert.equal(a[field], undefined);
});
test("Previous class events survive profile changes, exclude cancelled, draft and future events and distinguish pending from absent", () => {
  const d = demo(),
    [me, , teacher] = d.members;
  const event = d.events.at(-1);
  const before = Date.now() - 86400000;
  d.events = [
    { review: "Verified", solved: 3 },
    { review: "Absent", solved: 11 },
    { status: "Registered", solved: 88 },
    { review: "Correction requested" },
  ].map((r, i) => ({
    ...event,
    id: String(i),
    platform: "Code Chef",
    responses: [{ member: me.id, ...r }],
    starts: before,
    ends: before + 10000,
  }));
  d.events.push(
    { ...d.events[0], id: "5", draft: true },
    { ...d.events[0], id: "6", cancelled: true },
    { ...d.events[0], id: "7", ends: Date.now() + 100000 },
  );
  tick(d);
  const profile = d.items.find(
    (x) => x.name === "CodeChef" && x.member === me.id,
  );
  act(d, me, { op: "remove", id: profile.id });
  const history = campusHistory(view(d, me).events);
  assert.equal(history.length, 4);
  assert(history.every((r) => r.platform === "CodeChef"));
  assert.deepEqual(totals(history), {
    attended: 1,
    missed: 1,
    pending: 2,
    solved: 3,
    public: 0,
    personal: 0,
  });
  assert.deepEqual(
    totals(campusHistory(view(d, teacher).events, me.id)),
    totals(history),
  );
  assert(
    history.every((r) => r.status === "Attended" || r.solved === undefined),
  );
});
