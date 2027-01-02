import { test } from "node:test";
import assert from "node:assert/strict";
import {
  standing,
  weekSummary,
  scoreEvents,
  followingEvents,
  groupConnections,
  profileState,
} from "../src/progress.ts";
import { rankings } from "../server/kit.mjs";

const contest = (id, type, signup, review, solved, extra = {}) => ({
  id,
  starts: 10,
  ends: 25,
  type,
  ...extra,
  mine: { status: signup, review, solved },
});
test("Dashboard drill-downs reproduce the KIT ranking rules without credit for signups, cancelled events or workshops", () => {
  const events = [
    contest(1, "Coding contest", "Registered", "Pending", 9),
    contest(2, "Hackathon", "Registered", "Verified", 0),
    contest(3, "Project competition", "No response", "Verified", 3),
    contest(4, "Workshop", "Registered", "Verified", 7),
    contest(5, "Coding contest", "Registered", "Verified", 11, {
      cancelled: true,
    }),
    contest(6, "Coding contest", "Registered", "Verified", 15, { draft: true }),
    contest(7, "Coding contest", "Registered", "Absent", 6),
    contest(8, "Coding contest", "Registered", "Verified", 4),
  ];
  const m = {
    id: "student",
    role: "Student",
    active: true,
    account: "user",
    classId: "section",
  };
  const summary = rankings(
    {
      members: [m],
      classes: [{ id: m.classId }],
      items: [],
      events: events.map((e) => ({
        ...e,
        responses: [{ ...e.mine, member: m.id }],
      })),
    },
    m,
  ).list[0];
  assert.deepEqual(
    scoreEvents(events, "registered").map((e) => e.id),
    [1, 2, 7, 8],
  );
  assert.equal(scoreEvents(events, "registered").length, summary.registered);
  assert.equal(scoreEvents(events, "attended").length, summary.attended);
  assert.equal(
    scoreEvents(events, "problems").reduce((n, e) => n + e.mine.solved, 0),
    summary.problems,
  );
  assert.deepEqual(scoreEvents(events, "solved"), []);
});
test("A live campus event appears once and moves out at the exact end time", () => {
  const one = { id: "a", starts: 10, ends: 20 },
    two = { id: "b", starts: 21, ends: 30 };
  const events = [
    two,
    { ...one, starts: 0, cancelled: true },
    { ...one, starts: 1, draft: true },
    one,
  ];
  assert.deepEqual(followingEvents(events, 17), {
    featured: one,
    remaining: [two],
  });
  assert.deepEqual(followingEvents(events, 20), {
    featured: two,
    remaining: [],
  });
  assert.deepEqual(followingEvents(events, 30), {
    featured: undefined,
    remaining: [],
  });
});
test("Activity sources distinguish push, submissions, manual and ranked contest coverage", () => {
  const sync = { at: 20 };
  assert.equal(
    profileState({ name: "CodeChef", historyAt: 25 }, false).label,
    "Manual",
  );
  assert.equal(
    profileState({ name: "LeetCode", historyAt: 25 }, true).label,
    "Ranked only",
  );
  assert.equal(profileState({ name: "LeetCode" }, true).label, "Waiting");
  assert.equal(
    profileState({ name: "Codeforces", sync, historyAt: 30 }, true).last,
    30,
  );
  assert.equal(
    profileState({ name: "AtCoder", sync }, false).label,
    "Submissions",
  );
  assert.equal(
    profileState({ name: "GitHub", sync }, true).label,
    "Public pushes",
  );
  assert.equal(
    profileState(
      { name: "Codeforces", sync: { ...sync, historyPending: true } },
      true,
    ).label,
    "Importing",
  );
  assert.equal(profileState({ name: "HackerRank" }, true).label, "Manual");
  assert.equal(
    profileState(
      { name: "Codeforces", tracked: true, historyFailed: true },
      false,
    ).label,
    "Partial",
  );
  assert.equal(
    profileState({ name: "AtCoder", tracking: { failures: 2 } }, true).label,
    "Retrying",
  );
});
test("Staff connection groups honor the selected service, count people once and retain paused records", () => {
  const a = {
    profiles: [
      { name: "Codeforces", partial: true },
      { name: "AtCoder", retrying: true },
    ],
  };
  const b = {
    profiles: [{ name: "Codeforces", paused: true, retrying: true }],
  };
  const c = { profiles: [] };
  const d = { profiles: [{ name: "CodeChef", historyAt: 5 }] };
  const all = [a, b, c, d];
  const grouped = groupConnections(all, "", true);
  assert.deepEqual(grouped["Needs attention"], [a]);
  assert.deepEqual(grouped.Linked, [a, b, d]);
  assert.deepEqual(grouped["Not linked"], [c]);
  assert.deepEqual(grouped.Paused, [b]);
  const scoped = groupConnections(all, "AtCoder", true);
  assert.deepEqual(scoped["Not linked"], [b, c, d]);
  assert.deepEqual(scoped["Needs attention"], [a]);
  assert.deepEqual(scoped.Paused, []);
  assert.deepEqual(groupConnections([], "", false).Linked, []);
});

test("Standing uses the current scope and accounts for equal points and missing membership", () => {
  const me = { me: true, points: 41 };
  assert.equal(standing([{ points: 10 }]), null);
  assert.equal(standing([{ me: true, points: 1 }]).points, "1 point");
  assert.equal(standing([]), null);
  assert.deepEqual(standing([me]), {
    place: 1,
    points: "41 points",
    note: "First place",
  });
  assert.equal(standing([{ points: 41 }, me]).note, "Level on points with #1");
  assert.equal(
    standing([{ points: 54 }, { points: 42 }, me]).note,
    "1 point behind #2",
  );
  assert.equal(standing([{ points: 64 }, me]).note, "23 points behind #1");
});
test("Weekly goals distinguish remaining days, reaching the goal and extra days", () => {
  assert.equal(weekSummary(0, 4), "4 days to go");
  assert.equal(weekSummary(3, 4), "1 day to go");
  assert.equal(weekSummary(4, 4), "Goal reached");
  assert.equal(weekSummary(5, 4), "1 day above target");
  assert.equal(weekSummary(6, 4), "2 days above target");
});
