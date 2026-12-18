import { test } from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  view,
  act,
  tick,
  invite,
  member,
  fresh,
  roles,
  key,
} from "../server/campus.mjs";
function run() {
  const d = demo(),
    [student, rep, teacher, hod, dean, principal, admin] = d.members,
    e = d.events[0];
  return { d, student, rep, teacher, hod, dean, principal, admin, e };
}
test("Seven roles see the expected section scope and redacted evidence", () => {
  const { d, student, rep, teacher, hod, dean, principal, admin, e } = run();
  for (const m of [student, rep, teacher, hod, dean, principal, admin])
    assert.equal(view(d, m).me.role, m.role);
  assert.equal(view(d, student).members.length, 0);
  assert.equal(view(d, rep).members.length, 6);
  assert.equal(view(d, teacher).members.length, 6);
  assert.equal(view(d, hod).classes.length, 2);
  assert.equal(view(d, principal).classes.length, 3);
  for (const m of [hod, dean, principal, rep])
    assert.equal(
      JSON.stringify(view(d, m)).includes("https://example.org/"),
      false,
    );
  const out = d.members.at(-1);
  assert.equal(view(d, out).events.length, 0);
  assert.throws(() =>
    act(d, out, { op: "respond", id: e.id, status: "Registered" }),
  );
  assert.throws(() => act(d, student, { op: "class", name: "Other" }));
  assert.throws(() => act(d, student, { op: "access", id: teacher.id }));
});
test("Six learners, opt-in reminders, correction, stable results after transfer", () => {
  const { d, student, rep, teacher, admin, e } = run();
  const info = () => view(d, teacher).events[0];
  assert.equal(info().report.registered, 2);
  assert.equal(info().eligible.length, 2);
  act(d, student, {
    op: "respond",
    id: e.id,
    status: "Registered",
    remind: true,
  });
  assert.deepEqual(info().eligible, [d.members[7].id]);
  assert.equal(act(d, rep, { op: "remind", id: e.id }).sent, 1);
  assert.equal(act(d, rep, { op: "remind", id: e.id }).sent, 0);
  assert.equal(
    view(d, d.members[7]).inbox.filter((x) => x.kind === "Reminders").length,
    1,
  );
  assert.throws(() =>
    act(d, student, {
      op: "proof",
      id: e.id,
      result: "Premature",
      link: "https://example.org",
    }),
  );
  e.starts = Date.now() - 5000;
  e.deadline = e.starts - 30000;
  tick(d);
  const proof = {
    op: "proof",
    id: e.id,
    result: "Full score",
    link: "https://example.org",
  };
  act(d, student, proof);
  const decision = {
    op: "review",
    id: e.id,
    member: student.id,
    version: 1,
    review: "Verified",
  };
  assert.throws(() => act(d, student, decision));
  assert.throws(() => act(d, rep, decision));
  act(d, teacher, {
    ...decision,
    review: "Correction requested",
    feedback: "Include ranking",
  });
  act(d, student, { ...proof, result: "Rank 2" });
  assert.throws(() => act(d, teacher, decision));
  act(d, teacher, { ...decision, version: 2 });
  assert.deepEqual(info().report, {
    total: 6,
    registered: 3,
    verified: 1,
    absent: 0,
    unresolved: 5,
    pending: 0,
  });
  act(d, admin, { op: "transfer", id: student.id, classId: d.classes[2].id });
  assert.equal(info().report.verified, 1);
  assert.equal(info().report.total, 6);
});
test("Event edits keep ID, reject stale edits and issue one notice per change", () => {
  const { d, teacher, student, e } = run();
  const change = {
    op: "event",
    id: e.id,
    platform: e.platform,
    type: e.type,
    title: e.title,
    deadline: e.deadline,
    starts: e.starts + 3600000,
    ends: e.ends + 3600000,
    rev: 1,
    reason: "New room",
  };
  act(d, teacher, change);
  assert.equal(d.events[0].id, e.id);
  assert.throws(() => act(d, teacher, change));
  act(d, teacher, { ...change, rev: 2, venue: "C204" });
  assert.equal(
    view(d, student).inbox.filter((n) => n.event === e.id).length,
    2,
  );
});
test("CSV duplicate prevention and invalid roles", () => {
  const { d, admin } = run();
  let item = { email: "new@example.invalid", name: "New person", roll: "001" };
  let r = act(d, admin, {
    op: "import",
    classId: d.classes[0].id,
    rows: [item, item, { ...item, role: "Administrator" }],
    expected: 1,
  });
  assert.equal(r.invites.length, 1);
  assert.equal(d.members.at(-1).roll, "001");
  assert.throws(() =>
    act(d, admin, {
      op: "import",
      classId: d.classes[0].id,
      rows: [item],
      expected: 1,
    }),
  );
});
test("Class announcement audience, reminder suppression and due scheduler", () => {
  const { d, student, teacher, e } = run();
  act(d, teacher, { op: "post", title: "Room update", body: "C204" });
  assert.equal(view(d, student).inbox[0].title, "Room update");
  assert.equal(
    view(d, d.members.at(-1)).inbox.some((x) => x.title === "Room update"),
    false,
  );
  e.deadline = Date.now() + 20000;
  tick(d);
  tick(d);
  assert.equal(
    view(d, student).inbox.filter((n) => n.event === e.id).length,
    1,
  );
  assert.equal(
    view(d, d.members[8]).inbox.filter((n) => n.event === e.id && n.automatic)
      .length,
    1,
  );
});
test("Team consent, practice items and mentor visibility", () => {
  const { d, student, rep, teacher } = run(),
    e = d.events[1];
  act(d, student, {
    op: "team",
    id: e.id,
    action: "create",
    name: "Trail",
    project: "Learning",
  });
  const team = d.teams[0].id;
  act(d, student, {
    op: "team",
    id: e.id,
    action: "invite",
    team,
    member: rep.id,
  });
  assert.equal(view(d, rep).teams[0].users[1].status, "Invited");
  act(d, rep, { op: "team", id: e.id, action: "accept", team });
  assert.equal(view(d, student).teams[0].users[1].status, "Joined");
  act(d, student, { op: "mentor", topic: "Dynamic programming" });
  assert.equal(view(d, teacher).mentors.length, 1);
  assert.equal(view(d, rep).mentors.length, 0);
  assert.equal(
    view(d, teacher).items.filter((i) => i.kind === "Practice").length,
    0,
  );
});
