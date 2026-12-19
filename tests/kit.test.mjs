import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, tick, view, roles } from "../server/campus.mjs";
import { rankings, scopes, phone, portals, roleFor } from "../server/kit.mjs";
import { claim, sendBatch } from "../server/notifications.mjs";
import { lessons } from "../server/lessons.mjs";

test("Every invitation role is checked on the server, including teacher and HoD department boundaries", () => {
  const allowed = [
    [],
    [],
    ["Student", "Class Rep"],
    ["Student", "Class Rep", "Teacher"],
    ["Teacher", "HoD"],
    ["Dean", "HoD"],
    roles,
  ];
  for (const [i, rights] of allowed.entries())
    for (const role of roles) {
      const d = demo(),
        m = d.members[i],
        c = d.classes[0];
      const data = {
        op: "invite",
        email: "tester@college.invalid",
        name: "Invited",
        role,
        department: c.department,
        classId: ["Class Rep", "Student"].includes(role) ? c.id : undefined,
      };
      const run = () => act(d, m, data);
      if (rights.includes(role)) assert.equal(run().invites[0].role, role);
      else assert.throws(run);
    }
  const d = demo(),
    [, , teacher, hod, dean, principal] = d.members;
  for (const m of [teacher, hod]) {
    assert.throws(() =>
      act(d, m, {
        op: "invite",
        email: "test@college.invalid",
        name: "Invited",
        role: "Student",
        classId: d.classes[2].id,
      }),
    );
    assert.throws(() =>
      act(d, m, {
        op: "import",
        classId: d.classes[2].id,
        rows: [{ name: "A", email: "a@test.invalid", roll: "11" }],
        preview: true,
      }),
    );
  }
  assert.throws(() =>
    act(d, hod, {
      op: "invite",
      role: "Teacher",
      department: d.classes[2].department,
      email: "t@test.invalid",
      name: "T",
    }),
  );
  dean.departments = [];
  assert.equal(view(d, dean).classes.length, 3);
  assert.equal(view(d, principal).classes.length, 3);
  assert.equal(view(d, hod).classes.length, 2);
});
test("New classes need two different department teachers. Both can manage students and events and outsiders cannot", () => {
  const d = demo(),
    [, rep, teacher, hod, , , admin] = d.members;
  const mentor = d.members[11];
  const c = {
    op: "class",
    department: d.classes[0].department,
    name: "Y3",
    term: "2026",
    adviser: teacher.id,
    mentor: mentor.id,
  };
  for (const m of [admin, hod, teacher]) {
    assert.throws(() => act(d, m, { ...c, mentor: "" }));
    assert.throws(() => act(d, m, { ...c, mentor: teacher.id }));
  }
  assert.throws(() => act(d, teacher, { ...c, department: "Other" }));
  act(d, teacher, c);
  const newClass = d.classes.at(-1);
  for (const m of [teacher, mentor]) {
    assert(scopes(m, newClass));
    const row = view(d, m).classes.find((x) => x.id === newClass.id);
    assert.deepEqual(row.staffNames, {
      adviser: teacher.name,
      mentor: mentor.name,
    });
    act(d, m, {
      op: "invite",
      role: "Student",
      email: m.id + "@example.invalid",
      classId: row.id,
      name: "Student",
    });
  }
  assert(!scopes(rep, newClass));
  assert.throws(() =>
    act(d, rep, {
      op: "staff",
      id: newClass.id,
      adviser: teacher.id,
      mentor: mentor.id,
    }),
  );
});
test("Registration alone gives no points. Leaderboards contain no email or phone data and class reps only get their own class", () => {
  const d = demo(),
    [student, rep, teacher, hod] = d.members;
  const e = d.events[0],
    response = e.responses[0];
  response.status = "Registered";
  assert.equal(rankings(d, student).list.find((x) => x.me).points, 0);
  response.review = "Verified";
  response.solved = 4;
  d.learning = {
    [student.id]: { answers: { "java-001": { correct: 3, tries: 5 } } },
  };
  const board = rankings(d, student);
  assert.equal(board.list[0].points, 41);
  assert.deepEqual(board.scopes, ["Class", "Department", "College"]);
  for (const m of [teacher, rep, hod]) {
    const r = rankings(d, m);
    assert(
      r.list.every((x) => view(d, m).classes.some((c) => c.id === x.classId)),
    );
    assert(!JSON.stringify(r).includes("@"));
  }
  assert.deepEqual(rankings(d, rep).scopes, ["Class"]);
  assert.equal(rankings(d, rep).list.length, 6);
});
test("30-minute alert goes once to enrolled learners and both teachers. Opt-out, cancellation and early deadlines are respected", async (t) => {
  Object.assign(process.env, {
    SMTP_URL: "smtp://invalid.invalid",
    MAIL_FROM: "noreply@example.invalid",
    TWILIO_ACCOUNT_SID: "mock",
    TWILIO_AUTH_TOKEN: "mock",
    TWILIO_FROM: "+10000000001",
  });
  const d = demo(),
    [s, rep, teacher] = d.members,
    mentor = d.members[11];
  d.demo = false;
  const e = d.events[0],
    now = Date.now();
  d.events = [e];
  e.starts = now + 1800000;
  e.deadline = now + 600000;
  e.ends = e.starts + 300000;
  s.phone = phone("9876543210");
  s.prefs = { email: true, sms: true };
  assert.equal(s.phone, "+919876543210");
  assert.throws(() => phone("abc"));
  e.responses[1].status = "Declined";
  tick(d, now - 1000);
  assert.equal(d.inbox.filter((n) => n.automatic).length, 0);
  tick(d, now);
  tick(d, now + 1);
  const notices = d.inbox.filter((n) => n.automatic);
  assert.equal(notices.length, 7);
  for (const m of [s, rep, teacher, mentor])
    assert.equal(notices.filter((n) => n.member === m.id).length, 1);
  assert(!notices.some((n) => n.member === d.members[7].id));
  assert.match(
    notices.find((n) => n.member === mentor.id).body,
    /remind your students/i,
  );
  const directory = portals(d);
  const jobs = claim(d, now + 1500);
  assert.equal(jobs.find((x) => x.m === s).inbox, "/student.platform#Inbox");
  assert.equal(
    jobs.find((x) => x.m === teacher).inbox,
    "/s/" + directory.Teacher + "#Inbox",
  );
  assert(!jobs.some((x) => x.inbox.includes(directory.Administrator)));
  assert.deepEqual(
    jobs.filter((x) => x.m.id === s.id).map((x) => x.j.channel),
    ["email", "sms"],
  );
  assert.equal(claim(d, now + 2000).length, 0);
  const sent = await sendBatch(jobs, now, async () => {});
  assert(sent.every((j) => j.status === "accepted"));
  const other = demo();
  other.demo = false;
  const ev = other.events[0];
  ev.deadline = now + 1800000;
  ev.starts = now + 7200000;
  tick(other, now);
  assert(
    other.inbox.some(
      (n) => n.automatic && n.title.includes("Registration closing"),
    ),
  );
  ev.cancelled = true;
  assert.equal(claim(other, now + 1500).length, 0);
});
test("Mock SMS delivery uses the opted-in number. Phone numbers never enter class reports", async (t) => {
  Object.assign(process.env, {
    TWILIO_ACCOUNT_SID: "ACmock",
    TWILIO_AUTH_TOKEN: "mock",
    TWILIO_FROM: "+10000000000",
  });
  const d = demo(),
    s = d.members[0],
    now = Date.now();
  d.demo = false;
  const e = d.events[0];
  e.starts = now + 1700000;
  e.deadline = now + 600000;
  s.phone = "+919876543210";
  s.prefs = { email: false, sms: true };
  tick(d, now);
  const sms = claim(d, now + 1000).filter((x) => x.j.channel === "sms");
  assert.equal(sms.length, 1);
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.body.get("To"), s.phone);
    assert.equal(init.method, "POST");
    assert.match(init.body.get("Body"), /Register now/);
    return Response.json({ sid: "test" });
  });
  const [result] = await sendBatch(sms, now);
  assert.equal(result.status, "accepted");
  assert(!JSON.stringify(view(d, d.members[1])).includes(s.phone));
});
test("All 30 study questions score on the server. Answers remain private until attempted", () => {
  const d = demo(),
    m = d.members[0];
  assert.equal(lessons.length, 30);
  assert(new Set(lessons.map((x) => x.prompt)).size === 30);
  for (const q of lessons) {
    assert.equal(new Set(q.choices).size, 4);
    assert(q.choices[q.correct] && q.why);
    assert(!("correct" in view(d, m).study.flatMap((t) => t.questions)[q.id]));
    act(d, m, { op: "study", id: q.id, choice: q.correct });
  }
  assert(
    view(d, m)
      .study.flatMap((t) => t.questions)
      .every((q) => q.correct === q.choice),
  );
  assert(
    view(d, d.members[1])
      .study.flatMap((t) => t.questions)
      .every((q) => q.correct === undefined),
  );
});
test("Opaque sign-in routes are unique, stable and reject guessed role names", () => {
  const d = demo();
  const paths = portals(d);
  for (const r of roles) assert.equal(roleFor(structuredClone(d), paths[r]), r);
  assert.equal(new Set(Object.values(paths)).size, 7);
  assert.throws(() => roleFor(d, "Administrator"));
  assert.equal(roleFor(d, ""), "Student");
});

test("HoDs can set up their own department profile only", () => {
  const d = demo(),
    [, , , hod] = d.members;
  const b = {
    op: "departmentProfile",
    department: d.classes[0].department,
    code: "AI",
    office: "A2",
    contact: "contact@test.invalid",
  };
  act(d, hod, b);
  assert.equal(view(d, hod).departmentProfiles[0].code, "AI");
  assert.throws(() =>
    act(d, hod, { ...b, department: d.classes[2].department }),
  );
  assert.equal(view(d, d.members.at(-1)).departmentProfiles.length, 0);
});
