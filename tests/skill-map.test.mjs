import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, view } from "../server/campus.mjs";
import { kitDay, dayMs } from "../server/streaks.mjs";
import { snapshot } from "../server/snapshots.mjs";
import { exercises } from "../server/exercises.mjs";
import { problemPage } from "../server/problem-page.mjs";
import {
  activity,
  combineSheet,
  classRows,
  due,
  iso,
  monday,
} from "../src/map-data.ts";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const today = kitDay();
const entry = {
  ...exercises[0],
  state: "Solved",
  note: "Private loop invariant",
  star: true,
  review: today,
  op: "saveProblem",
};
test("60 distinct practice references and strict public problem pages", () => {
  assert.equal(new Set(exercises.map((q) => q.url)).size, 60);
  for (const q of exercises)
    assert.deepEqual(problemPage(q.url), { platform: q.platform, url: q.url });
  for (const url of [
    "http://leetcode.com/problems/two-sum/",
    "https://example.org/",
    "https://leetcode.com.example.org/problems/two-sum/",
    "https://me:pass@leetcode.com/problems/two-sum",
    "https://codechef.com/users/kit",
    "https://atcoder.jp:8899/contests/abc123/tasks/abc123_a",
    "javascript:alert(1)",
    null,
  ])
    assert.equal(problemPage(url), null);
  assert.equal(
    problemPage(entry.url + "description/?ref=123#old").url,
    entry.url,
  );
  assert.equal(
    problemPage("https://codeforces.com/contest/4/problem/A").url,
    "https://codeforces.com/problemset/problem/4/A",
  );
  assert.equal(
    problemPage("https://www.hackerrank.com/challenges/cake/problem").url,
    "https://www.hackerrank.com/challenges/cake/problem",
  );
});
test("Personal questions persist across views, resist stale edits and never affect points, other roles or reminders", () => {
  const d = demo(),
    [learner, rep, teacher] = d.members;
  const before = view(d, learner).ranks,
    jobs = d.jobs.length;
  act(d, learner, {
    ...entry,
    member: rep.id,
    solved: 9999,
    version: 9,
    reviews: 999,
  });
  const [q] = view(d, learner).me.notebook;
  assert.equal(q.version, 1);
  assert.equal(q.reviews, 0);
  assert.equal(q.solved, today);
  assert.equal(q.note, entry.note);
  assert.equal(q.star, true);
  assert.equal(combineSheet(exercises, [q])[0].note, q.note);
  for (const person of d.members.slice(1, 8)) {
    assert(!JSON.stringify(view(d, person)).includes(entry.note));
    if (person !== rep && person.role !== "Student")
      assert.throws(() => act(d, person, entry));
  }
  assert.throws(() =>
    act(d, rep, { op: "forgetProblem", id: q.id, version: 1 }),
  );
  assert.throws(() => act(d, teacher, { op: "weeklyTarget", goal: 1 }));
  assert.throws(() => act(d, rep, { op: "weeklyTarget", goal: 8 }));
  act(d, rep, { op: "weeklyTarget", goal: 6 });
  assert.equal(view(d, rep).me.weeklyTarget, 6);
  assert.ok(due(q, today));
  act(d, learner, { ...q, op: "saveProblem", revise: true });
  const revised = view(d, learner).me.notebook[0];
  assert.equal(revised.review, today + 3);
  assert.equal(revised.reviews, 1);
  assert(!due(revised, today));
  assert.throws(() =>
    act(d, learner, { ...revised, op: "saveProblem", revise: true }),
  );
  assert.throws(() =>
    act(d, learner, { ...q, op: "saveProblem", note: "Outdated" }),
  );
  assert.throws(() =>
    act(d, learner, { op: "forgetProblem", id: q.id, version: q.version }),
  );
  act(d, learner, { ...entry, ...exercises[1], related: q.id });
  act(d, learner, { op: "forgetProblem", id: q.id, version: revised.version });
  assert.equal(view(d, learner).me.notebook[0].related, "");
  assert.deepEqual(view(d, learner).ranks, before);
  assert.equal(d.jobs.length, jobs);
});
test("Question import is bounded, validates the entire batch and preserves existing progress", () => {
  const d = demo(),
    s = d.members[0];
  act(d, s, entry);
  const submit = (questions) => act(d, s, { op: "importProblems", questions });
  assert.throws(() => submit([...exercises, entry]));
  assert.throws(() => submit([exercises[1], { ...entry, level: "fake" }]));
  assert.throws(() => submit([{ ...entry, url: "https://example.org/evil" }]));
  assert.equal(s.notebook.length, 1);
  submit(exercises);
  assert.equal(s.notebook.length, 60);
  assert.equal(s.notebook[0].note, entry.note);
  assert.throws(() => submit(exercises));
});
test("Only assigned teachers and administrators can publish. Other classes and personal notes remain isolated", () => {
  const d = demo(),
    [s, rep, t, h, dean, p, admin] = d.members;
  const create = {
    op: "classSheet",
    classId: s.classId,
    name: "Data structures",
    questions: [entry],
  };
  for (const person of [s, rep, h, dean, p])
    assert.throws(() => act(d, person, create));
  assert.throws(() => act(d, t, { ...create, classId: d.classes[2].id }));
  act(d, admin, { ...create, classId: d.classes[2].id, name: "Other cohort" });
  act(d, t, create);
  act(d, s, entry);
  assert.throws(() => act(d, t, create));
  assert.throws(() =>
    act(d, t, { ...create, name: "More", questions: [entry, entry] }),
  );
  const sheet = view(d, rep).classes[0].sheets[0];
  assert(!JSON.stringify(sheet).includes(entry.note));
  for (const person of [s, rep, t, h])
    assert(!JSON.stringify(view(d, person)).includes("Other cohort"));
  for (const person of [s, rep])
    assert(!view(d, person).classes[0].sheetTotals);
  for (const person of [t, h, dean, p, admin]) {
    const totals = view(d, person).classes[0].sheetTotals[0];
    assert.equal(totals.started, 1);
    assert.equal(totals.finished, 1);
    assert.equal(totals.id, sheet.id);
  }
  assert.throws(() => act(d, s, { ...create, remove: sheet.id }));
  act(d, t, { ...create, remove: sheet.id });
  assert.equal(view(d, s).classes[0].sheets.length, 0);
  assert.equal(s.notebook[0].solved, today);
});
test("India calendar merges dates across sources, keeps 365 days, handles Sunday and filters per platform", () => {
  const t = kitDay(Date.parse("2026-12-27T14:01:00Z"));
  assert.equal(iso(monday(t)), "2026-12-21");
  assert.equal(monday(t + 1), t + 1);
  const d = {
    streaks: {
      today: t,
      rows: [
        {
          name: "SkillTrail",
          source: "campus",
          calendar: [t - 365, t - 364, t - 2, t - 1, t, t + 1],
        },
      ],
    },
    me: {
      notebook: [
        { platform: "LeetCode", title: "One", solved: t - 1, lastReview: t },
      ],
    },
  };
  const rows = [
    { title: "A", platform: "AtCoder", source: "Public", at: (t - 3) * dayMs },
  ];
  const all = activity(d, rows);
  assert.deepEqual([all.total, all.week, all.current, all.best], [5, 4, 4, 4]);
  assert.equal(activity(d, rows, "LeetCode").week, 2);
  assert.equal(activity(d, rows, "AtCoder").total, 1);
  assert.equal(activity(d, rows, "SkillTrail").total, 4);
  assert.equal(all.log.get(t).size, 2);
});
test("Class insights count unique participants separately from entries and pending activations", () => {
  const [row] = classRows(
    [{ id: 1, total: 3 }],
    [
      {
        classId: 1,
        attended: 3,
        platforms: 2,
        problems: 4,
        solved: 2,
        registered: 4,
      },
      {
        classId: 1,
        attended: 0,
        registered: 1,
        platforms: 1,
        problems: 0,
        solved: 0,
      },
      { classId: 2, attended: 8 },
    ],
  );
  assert.deepEqual(
    [
      row.joined,
      row.pending,
      row.linked,
      row.active,
      row.attended,
      row.registrations,
      row.quiz,
      row.problems,
    ],
    [2, 1, 2, 1, 3, 5, 2, 4],
  );
});
test("Snapshots aggregate accepted languages and distinct tags, with GitHub suggestions visible only to the learner", async () => {
  const t = Date.now();
  const ok = {
    problem: { contestId: 123, index: "A", tags: ["graphs"] },
    creationTimeSeconds: Math.floor(t / 1000),
    verdict: "OK",
    programmingLanguage: "Java",
  };
  const cf = await snapshot(
    "Codeforces",
    "sample",
    async (url) =>
      Response.json({
        status: "OK",
        result: url.includes("user.status")
          ? [ok, ok, { ...ok, verdict: "WRONG_ANSWER" }]
          : [],
      }),
    t,
  );
  assert.deepEqual(cf.languages, [["Java", 2]]);
  assert.deepEqual(cf.topics, [["graphs", 1]]);
  const event = {
    type: "PushEvent",
    public: true,
    actor: { login: "sample" },
    repo: { name: "sample/workshop" },
    created_at: new Date(t - 100).toISOString(),
  };
  const git = await snapshot(
    "GitHub",
    "sample",
    async (url) =>
      Response.json(
        url.includes("/events/")
          ? [
              event,
              event,
              { ...event, repo: { name: "sample/.." } },
              { ...event, public: false, repo: { name: "sample/hidden" } },
            ]
          : { login: "sample", public_repos: 1 },
      ),
    t,
  );
  assert.deepEqual(git.projects, ["sample/workshop"]);
  const d = demo(),
    [s, , teacher] = d.members;
  d.items.push({
    id: "gh",
    kind: "Account",
    member: s.id,
    name: "GitHub",
    detail: "sample",
    sync: git,
  });
  assert(JSON.stringify(view(d, s)).includes("sample/workshop"));
  assert(!JSON.stringify(view(d, teacher)).includes("sample/workshop"));
  assert(
    !JSON.stringify(
      act(d, teacher, { op: "studentResults", id: s.id }),
    ).includes("sample/workshop"),
  );
});
test("Quick Save opens a clean problem URL on explicit click and ignores other pages", async () => {
  const src = readFileSync(
    new URL("../extension/popup.js", import.meta.url),
    "utf8",
  );
  for (const url of [
    entry.url + "submissions/123?x=y#foo",
    "https://example.org/profiles/123",
    "https://leetcode.com.example.org/problems/two-sum",
    "https://codeforces.com/profile/handle",
  ]) {
    let opened;
    const button = { disabled: true };
    await vm.runInNewContext(src, {
      URL,
      document: { querySelector: () => button },
      chrome: {
        tabs: {
          query: async () => [{ url }],
          create: (v) => {
            opened = v.url;
          },
        },
      },
    });
    assert.equal(opened, undefined);
    if (url.startsWith(entry.url)) {
      button.onclick();
      assert.equal(
        decodeURIComponent(opened),
        "https://skill-trail-theta.vercel.app/student.platform#question=" +
          entry.url.slice(0, -1),
      );
    } else assert(button.disabled);
  }
});
