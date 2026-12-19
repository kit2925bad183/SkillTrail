import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../server/library.mjs";
import { demo, view, act } from "../server/campus.mjs";
import { snapshot } from "../server/snapshots.mjs";
import { directory, destination } from "../server/platforms.mjs";
test("Every shared exercise checks an answer and saves progress only for the current learner", () => {
  const d = demo(),
    [student, rep, teacher] = d.members,
    lessons = catalog.flatMap((c) => c.lessons);
  assert.equal(new Set(lessons.map((l) => l.id)).size, 24);
  for (const l of lessons) {
    assert.throws(() =>
      act(d, teacher, { op: "lesson", id: l.id, answer: l.answer }),
    );
    assert.throws(() =>
      act(d, student, { op: "lesson", id: l.id, answer: "wrong" }),
    );
    const payload = { op: "lesson", id: l.id, answer: l.answer };
    act(d, student, payload);
    const saved = student.lessons[l.id];
    act(d, student, payload);
    assert.equal(student.lessons[l.id], saved);
  }
  assert.equal(Object.keys(view(d, student).me.lessons).length, 24);
  assert(!view(d, rep).me.lessons);
  assert.throws(() =>
    act(d, student, { op: "lesson", id: "__proto__", answer: "ok" }),
  );
  act(d, teacher, {
    op: "quizAssign",
    course: "cpp",
    level: "Medium",
    classId: student.classId,
    count: 5,
    due: Date.now() + 900000,
    title: "Vectors",
  });
  assert.equal(view(d, student).studio.assignments[0].assignedBy, teacher.name);
  assert.equal(
    view(
      d,
      d.members.find(
        (x) => x.role === "Student" && x.classId !== student.classId,
      ),
    ).studio.assignments.length,
    0,
  );
});
test("Platform links only allow supported HTTPS destinations and matching handles", () => {
  assert.equal(directory.length, 14);
  for (const [name, host, path] of directory) {
    const dest = destination(name, "pupil");
    assert.equal(new URL(dest.content).host, host);
    assert.equal(new URL(dest.root).protocol, "https:");
    if (path)
      assert.equal(
        destination(name, "pupil", dest.profile).profile,
        dest.profile,
      );
    for (const bad of [
      "https://" + host + ".invalid/u/pupil",
      "https://example.invalid@" + host + "/profile/pupil",
      "http://" + host + "/x",
      "https://" + host + "/test?t=private",
    ])
      assert(!destination(name, "pupil", bad));
  }
  assert(!destination("Unknown", "pupil"));
  assert(!destination("GitHub", "pupil", "https://github.com/someone-else"));
  const d = demo(),
    [student] = d.members;
  for (const [name] of directory) {
    if (
      !d.items.some(
        (i) =>
          i.kind === "Account" && i.member === student.id && i.name === name,
      )
    )
      act(d, student, { op: "item", kind: "Account", name, detail: "pupil" });
  }
  assert.equal(
    view(d, student).items.filter((x) => x.kind === "Account").length,
    14,
  );
});
test("Student connection reports respect staff scopes and exclude student contact details", () => {
  const d = demo(),
    [s, rep, teacher, hod, dean, principal, admin] = d.members;
  const payload = {
    op: "item",
    kind: "Account",
    name: "GitHub",
    detail: "sampleprofile",
  };
  act(d, s, payload);
  const id = d.items.at(-1).id;
  assert.throws(() => act(d, rep, { op: "platformOpen", id }));
  act(d, s, { op: "platformOpen", id });
  for (const m of [s, rep]) assert.equal(view(d, m).platformReport, undefined);
  for (const m of [teacher, hod, dean, principal, admin]) {
    const v = view(d, m);
    assert(
      v.platformReport.every(
        (x) =>
          v.classes.some((c) => c.id === x.classId) &&
          !x.email &&
          !x.phone &&
          !x.prefs,
      ),
    );
    assert.equal(
      v.platformReport
        .find((x) => x.id === s.id)
        .profiles.find((a) => a.name === "GitHub").opens,
      1,
    );
  }
  assert(
    view(d, teacher).platformReport.length <
      view(d, principal).platformReport.length,
  );
  act(d, s, { ...payload, id, detail: "newuser" });
  assert.equal(d.items.find((i) => i.id === id).opens, undefined);
  act(d, s, { op: "remove", id });
  assert(
    !view(d, admin).platformReport.some((x) =>
      x.profiles.some((a) => a.detail === "newuser"),
    ),
  );
});
test("Public snapshot adapters use restricted hosts, de-duplicate solves, and reject errors", async () => {
  const info = await snapshot("GitHub", "Sample", async (url, opts) => {
    if (
      url ===
      "https://api.github.com/users/Sample/events/public?per_page=100&page=1"
    )
      return Response.json([]);
    assert.equal(url, "https://api.github.com/users/Sample");
    assert.equal(opts.redirect, "error");
    return Response.json({
      login: "sample",
      public_repos: 7,
      email: "private@example.invalid",
    });
  });
  assert.equal(info.repositories, 7);
  assert(!info.email);
  const a = {
    problem: { contestId: 1, index: "A" },
    verdict: "OK",
    creationTimeSeconds: 1700000000,
  };
  const cf = await snapshot("Codeforces", "example", async (url) => {
    assert.equal(new URL(url).host, "codeforces.com");
    return Response.json({
      status: "OK",
      result: [a, a, { ...a, verdict: "WRONG_ANSWER" }],
    });
  });
  assert.equal(cf.solved, 1);
  assert.equal(cf.window, 3);
  await assert.rejects(
    snapshot("GitHub", "pupil", async () => new Response("", { status: 429 })),
    /unchanged/,
  );
});
