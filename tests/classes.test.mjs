import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, view, tick, fresh, invite } from "../server/campus.mjs";
import { identify, derive } from "../server/identity.mjs";
import { seal, unseal, unpackClass } from "../server/privacy.mjs";
import { storage } from "../server/storage.mjs";
import { randomBytes } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("Class envelopes are authenticated and bound to their department and section", async () => {
  const k = randomBytes(32),
    c = { department: "AIDS", name: "AIDS-A" };
  const payload = {
    ...c,
    starterHash: await derive("synthetic starter"),
    rows: [{ name: "Synthetic learner", role: "Student", roll: "TEST123" }],
  };
  const blob = seal(payload, k, "SkillTrail/class/v1");
  const open = (key, klass) => unpackClass(JSON.stringify(blob), key, klass);
  assert(!JSON.stringify(blob).includes("TEST123"));
  assert.deepEqual(open(k.toString("hex"), c), payload);
  assert.throws(() => open(k.toString("hex"), { ...c, name: "AIDS-B" }));
  assert.throws(() => open(k.toString("hex"), { ...c, department: "Other" }));
  assert.throws(() => open(randomBytes(32).toString("hex"), c));
  assert.throws(() => unseal(blob, k, "different purpose"));
  blob.tag = randomBytes(16).toString("base64");
  assert.throws(() => open(k.toString("hex"), c));
});
test("New SQLite values remain encrypted across a restart", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "st-private-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let db = storage(dir, null);
  const record = { note: "private example student ID 387364" };
  await db.save("campus", record);
  db.close();
  assert(!readFileSync(join(dir, "skilltrail.sqlite")).includes(record.note));
  db = storage(dir, null);
  assert.deepEqual((await db.get("campus")).value, record);
  db.close();
});
test("Register number and shared password cannot activate a student without the private code, contact details and email verification", async () => {
  const d = fresh("Test");
  d.classes.push({ id: "a", name: "Test class", department: "AIDS" });
  const starter = "synthetic student starter",
    starterHash = await derive(starter);
  const code = invite(d, {
    classId: "a",
    role: "Student",
    name: "Test",
    roll: "Roll01",
    starterHash,
  }).code;
  const other = invite(d, {
    classId: "a",
    role: "Student",
    name: "Another",
    roll: "Roll02",
    starterHash,
  }).code;
  const state = { campuses: [d], accounts: [] };
  const attempt = (b) =>
    identify({
      state,
      b: { portalRole: "Student", ...b },
      sessions: new Map(),
    });
  const login = { op: "login", email: "roll01", password: starter };
  assert.deepEqual(await attempt(login), {
    activate: true,
    roll: "Roll01",
    collect: true,
  });
  await assert.rejects(attempt({ ...login, password: "wrong password" }));
  await assert.rejects(attempt({ ...login, portalRole: "Teacher" }));
  const join = {
    op: "join",
    email: "test@school.invalid",
    roll: "ROLL01",
    starter,
    password: "test personal password",
    invite: code,
    phone: "9876543210",
  };
  await assert.rejects(attempt({ ...join, invite: "" }));
  await assert.rejects(attempt({ ...join, invite: other }));
  await assert.rejects(attempt({ ...join, phone: "" }));
  await assert.rejects(attempt({ ...join, pin: "123456" }));
  assert(!state.accounts.length);
  assert(d.members.every((x) => !x.email && !x.account));
});
test("Only authorized teaching staff can enter completed class results. Stale edits and duplicate entries fail.", () => {
  const d = demo(),
    [student, rep, teacher, hod, dean, principal, admin] = d.members;
  const event = d.events[0];
  const summary = (m) => view(d, m).events.find((e) => e.id === event.id);
  assert(!summary(admin).attendance);
  event.starts = Date.now() - 700000;
  event.ends = Date.now() - 60000;
  event.deadline = event.starts;
  tick(d);
  const first = summary(teacher).attendance.find(
    (x) => x.member === student.id,
  );
  assert.equal(first.roll, student.roll);
  const update = {
    op: "attendance",
    id: event.id,
    classId: first.classId,
    rows: [{ ...first, mark: "Attended", solved: 5 }],
  };
  for (const m of [student, rep, principal, hod, dean])
    assert.throws(() => act(d, m, update));
  for (const m of [student, rep]) {
    assert.equal(summary(m).attendance, undefined);
    assert.equal(view(d, m).population, undefined);
  }
  assert.throws(() => act(d, teacher, { ...update, classId: d.classes[1].id }));
  assert.throws(() =>
    act(d, teacher, { ...update, rows: [...update.rows, ...update.rows] }),
  );
  act(d, teacher, update);
  assert.throws(() => act(d, admin, update));
  const saved = summary(admin).attendance.find((x) => x.member === student.id);
  assert.equal(saved.solved, 5);
  assert.equal(saved.mark, "Attended");
  assert.equal(summary(student).mine.review, "Verified");
  assert.equal(view(d, student).ranks.list.find((x) => x.me).problems, 5);
  act(d, admin, {
    ...update,
    rows: [{ ...saved, mark: "Not attended", solved: 0 }],
  });
  assert.equal(summary(student).mine.review, "Absent");
  assert.equal(view(d, student).ranks.list.find((x) => x.me).problems, 0);
  assert.equal(view(d, admin).population.total, d.members.length);
  assert(view(d, teacher).population.total < d.members.length);
});
test("Competition imports are atomic private drafts with staff and class checks", () => {
  const d = demo(),
    [student, , teacher] = d.members,
    starts = Date.now() + 80000000;
  const row = {
    title: "KIT Build",
    platform: "HireToday",
    type: "Hackathon",
    link: "https://example.invalid/event",
    starts,
    ends: starts + 70000,
    deadline: starts - 5000,
    max: 3,
    author: student.id,
  };
  const initial = d.events.length;
  const req = { op: "competitions", classId: d.classes[0].id, rows: [row] };
  assert.throws(() => act(d, student, req));
  assert.throws(() => act(d, teacher, { ...req, classId: d.classes[2].id }));
  assert.throws(() =>
    act(d, teacher, {
      ...req,
      rows: [row, { ...row, link: "http://example.invalid" }],
    }),
  );
  assert.equal(d.events.length, initial);
  act(d, teacher, req);
  const draft = d.events.at(-1);
  assert.equal(draft.author, teacher.id);
  assert(draft.draft);
  assert(!view(d, student).events.some((x) => x.id === draft.id));
  assert.throws(() => act(d, teacher, req));
  act(d, teacher, {
    ...row,
    op: "event",
    draft: false,
    id: draft.id,
    rev: draft.rev,
  });
  assert(view(d, student).events.some((x) => x.id === draft.id));
});
test("Teachers and administrators manage their own handles without changing a learner’s account", () => {
  const d = demo(),
    [student, , teacher, , , , admin] = d.members;
  for (const user of [teacher, admin]) {
    const payload = {
      op: "item",
      kind: "Account",
      name: "CodeChef",
      detail: "samplehandle",
    };
    act(d, user, payload);
    const item = d.items.at(-1);
    assert.equal(item.member, user.id);
    assert.throws(() =>
      act(d, user, {
        ...payload,
        id: d.items.find((i) => i.member === student.id).id,
      }),
    );
    assert.throws(() => act(d, user, { ...payload, kind: "Project" }));
    act(d, user, { op: "remove", id: item.id });
    assert(!d.items.includes(item));
  }
});
