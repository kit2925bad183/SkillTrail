import assert from "node:assert/strict";
import test from "node:test";
import { readSchedule, calendarCache } from "../server/schedule.mjs";
import {
  allResults,
  campusHistory,
  contestHistory,
  contestsFor,
  upcomingEvents,
  registration,
} from "../src/history.ts";

const now = Date.parse("2026-12-24T18:25:00Z");
const minute = 60000;
const iso = (n) => new Date(now + n * minute).toISOString();
const chef = {
  title: "New round",
  url: "https://www.codechef.com/START271",
  startTime: iso(2),
  endTime: iso(92),
};
const lc = {
  title: "Weekly",
  url: "https://leetcode.com/contest/weekly-contest-123/",
  startTime: iso(10),
  endTime: iso(90),
};
const feed = {
  ok: true,
  lastUpdated: iso(-4),
  data: { codechef: [chef], leetcode: [lc] },
};
const kit = {
  id: "a",
  platform: "Code Chef",
  type: "Coding contest",
  title: "Campus round",
  link: chef.url + "/?promo=kit",
  starts: now + 2 * minute,
  deadline: now + minute,
  ends: now + 92 * minute,
};
const attended = {
  ...kit,
  starts: now - 50 * minute,
  ends: now - 10 * minute,
  mine: { review: "Verified", solved: 3 },
};
test("Personal totals count completed coding contests across sources and separately for each platform", () => {
  const events = [
    attended,
    { ...attended, id: "b", type: "Hackathon" },
    { ...attended, id: "c", type: "Course" },
    { ...attended, id: "d", mine: { status: "Registered", solved: 10 } },
    { ...attended, id: "e", mine: { review: "Absent", solved: 10 } },
    { ...attended, id: "f", mine: { review: "Pending", solved: 10 } },
    { ...attended, id: "g", cancelled: true },
    { ...attended, id: "h", draft: true },
    { ...kit, id: "i", mine: { review: "Verified", solved: 15 } },
  ];
  const profiles = [
    {
      name: "LeetCode",
      entries: [{ title: "Round A", id: "a1", at: now, solved: 2 }],
    },
    {
      name: "CodeChef",
      entries: [{ title: "Campus   ROUND", id: "a2", at: now, solved: 20 }],
    },
    { name: "AtCoder", rounds: [{ title: "Beginner", at: now, id: "abc123" }] },
    { name: "Unstop", entries: [{ title: "Make", at: now, solved: 60 }] },
    { name: "NPTEL", entries: [{ title: "Study", at: now, solved: 40 }] },
    { name: "GitHub", sync: { pushes: 2, solved: 12 } },
  ];
  const rows = allResults(profiles, campusHistory(events, undefined, now));
  const contests = contestHistory(rows, events);
  const result = contestsFor(contests, [], now);
  assert.equal(result.attended, 3);
  assert.equal(result.solved, 5);
  assert.equal(result.unknown, 1);
  assert.deepEqual(
    [result.verified, result.public, result.personal],
    [1, 1, 1],
  );
  assert.equal(contestsFor(contests, [], now, "LeetCode").solved, 2);
  assert.equal(contestsFor(contests, [], now, "CodeChef").solved, 3);
  assert.equal(contestsFor(contests, [], now, "AtCoder").solved, null);
  assert.equal(contestsFor(contests, [], now, "Kaggle").attended, 0);
  assert.equal(rows.find((r) => r.id === "a2").solved, 20);
});
test("A matching public contest URL prevents double counting across midnight IST, without losing other rounds", () => {
  const events = [
    {
      ...attended,
      platform: "Codeforces",
      link: "https://codeforces.com/contest/123/",
    },
  ];
  const pub = {
    id: "123",
    title: "Official name",
    at: now + 10 * minute,
    solved: 1,
  };
  const rows = allResults(
    [
      {
        name: "Codeforces",
        rounds: [pub, { ...pub, id: "124", at: now + 1500 * minute }],
        entries: [{ ...pub, id: "personal" }],
      },
    ],
    campusHistory(events, undefined, now),
  );
  const list = contestHistory(rows, events);
  assert.deepEqual(
    list.map((r) => r.id),
    ["124", "a"],
  );
  assert.equal(contestsFor(list, [], now).solved, 4);
});
test("A class event overrides public duplicates and cancelled or completed events are not advertised", () => {
  const ext = readSchedule(feed, now).events;
  const imported = {
    ...kit,
    link: "",
    title: "Weekly",
    platform: "leet-code",
    starts: ext[1].starts,
    cancelled: true,
  };
  const calendar = upcomingEvents(
    [kit, imported, { ...kit, draft: true }, { ...attended, id: "past" }],
    ext,
    now,
  );
  assert.deepEqual(
    calendar.map((e) => e.id),
    ["a"],
  );
  assert.equal(calendar[0].platform, "CodeChef");
  const [matched] = upcomingEvents(
    [{ ...kit, link: "", title: chef.title }],
    ext,
    now,
  );
  assert.equal(matched.link, chef.url);
  assert.equal(matched.deadline, kit.deadline);
  assert(!matched.external);
  const upcoming = upcomingEvents(
    [
      { ...kit, type: "Course", link: "" },
      { ...kit, id: "now", link: "", starts: now - 1 },
    ],
    ext,
    now,
  );
  assert.equal(contestsFor([], upcoming, now).next.platform, "CodeChef");
  assert.equal(contestsFor([], upcoming, now, "LeetCode").next.title, "Weekly");
  assert.equal(contestsFor([], upcoming, now, "Kaggle").next, undefined);
  assert.equal(upcomingEvents([], ext, now + 92 * minute).length, 0);
});
test("Registration respects deadlines, live times, cancellations and existing confirmations", () => {
  assert.equal(registration(kit, now), "Register");
  assert.equal(registration(kit, kit.deadline), "Registration closed");
  assert.equal(
    registration({ ...kit, mine: { status: "Registered" } }, kit.deadline),
    "Registered",
  );
  assert.equal(registration({ ...kit, draft: true }, now), "Closed");
  assert.equal(registration({ ...kit, cancelled: true }, now), "Closed");
  assert.equal(registration(kit, kit.starts), "Live now");
  assert.equal(registration(kit, kit.ends), "Closed");
  assert.equal(
    registration(readSchedule(feed, now).events[0], now),
    "Register",
  );
});
test("Public schedules accept only fresh times and platform-specific contest links", () => {
  const invalid = [
    "http://www.codechef.com/START",
    "https://www.codechef.com.invalid/contest",
    "https://www.codechef.com/a?next=bad",
    "https://example.org/contest",
    "javascript:void(0)",
    lc.url,
  ];
  const result = readSchedule(
    {
      ...feed,
      data: {
        codechef: [
          ...invalid.map((url) => ({ ...chef, url })),
          chef,
          chef,
          null,
        ],
        leetcode: [
          lc,
          { ...lc, startTime: "tomorrow" },
          { ...lc, startTime: iso(-45), endTime: iso(-10) },
        ],
        codeforces: [{ ...chef, url: "https://codeforces.com/contest/123" }],
        atcoder: [{ ...chef, url: "https://atcoder.jp/contests/abc123" }],
        hackerrank: [
          { ...chef, url: "https://www.hackerrank.com/contests/algo" },
        ],
        hackerearth: [
          {
            ...chef,
            url: "https://www.hackerearth.com/challenges/competitive/week/",
          },
        ],
        unknown: [lc],
      },
    },
    now,
  );
  assert.equal(result.events.length, 6);
  assert.equal(result.partial, false);
  assert.equal(result.events.at(-1).platform, "LeetCode");
  assert.throws(() => readSchedule({ ...feed, lastUpdated: iso(-1500) }, now));
  assert.throws(() =>
    readSchedule({ ok: true, lastUpdated: iso(0), data: {} }, now),
  );
});
test("Simultaneous readers share one public request and stale calendars expire", async () => {
  let t = now,
    calls = 0;
  const load = calendarCache(
    async (url, init) => {
      calls++;
      assert.equal(url, "https://contest-hive.vercel.app/api/all");
      assert.deepEqual(init.headers, { Accept: "application/json" });
      assert.equal(init.redirect, "error");
      if (calls > 1) throw Error();
      return Response.json(feed);
    },
    () => t,
  );
  const requests = await Promise.all(Array.from({ length: 12 }, load));
  assert.equal(calls, 1);
  assert.equal(requests[0].events.length, 2);
  t += 11 * minute;
  assert.equal((await load()).stale, true);
  assert.equal(calls, 2);
  t += 1440 * minute;
  assert.deepEqual(await load(), { events: [], unavailable: true });
  assert.deepEqual(
    await calendarCache(async () => new Response("x".repeat(524289)))(),
    { events: [], unavailable: true },
  );
});
