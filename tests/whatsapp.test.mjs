import test from "node:test";
import assert from "node:assert/strict";
import { act, demo, fresh, invite, view } from "../server/campus.mjs";
import { identify, derive } from "../server/identity.mjs";
import { whatsapp, consent } from "../server/whatsapp.mjs";
import { sampleCampus } from "../server/sample.mjs";

const t = Date.now();
const number = "+12025550108";
const send = (d, a, b = { action: "list" }, time = t) =>
  whatsapp(d, a, a.account, b, time);
function fixture() {
  const d = demo(),
    [student, rep, teacher, hod, dean, principal, owner] = d.members;
  const mentor = d.members.find((x) => x.id === d.classes[0].staff.mentor);
  d.demo = false;
  const e = d.events[0];
  d.events = [e];
  e.starts = t + 1800000;
  e.deadline = t + 900000;
  e.responses = [];
  d.jobs = [];
  for (const [idx, m] of [student, teacher, mentor].entries()) {
    m.phone = "+1202555010" + idx;
    consent(m, true, false, t - 1000);
  }
  return { d, student, teacher, mentor, owner, e, rep, hod, dean, principal };
}
test("A student who activates gets one in-app welcome and one opt-in draft, without an outbound job or a password in the text", async () => {
  const d = fresh("KIT");
  d.classes.push({ id: "c", name: "AIDS-A", department: "AIDS" });
  const starter = "Temporary test only",
    password = "Private example password";
  const row = invite(d, {
    role: "Student",
    classId: "c",
    roll: "DEMO-1",
    name: "Demo learner",
    email: "learner@campus.invalid",
    starterHash: await derive(starter),
  });
  const state = { campuses: [d], accounts: [] },
    sessions = new Map();
  const b = {
    op: "join",
    portalRole: "Student",
    email: row.email,
    phone: number,
    whatsapp: "on",
    password,
    starter,
    invite: row.code,
  };
  const root = {
    role: "Administrator",
    account: "original",
    active: true,
    name: "Owner",
  };
  const attempt = (data) => identify({ state, sessions, b: data });
  await assert.rejects(attempt({ ...b, phone: "" }));
  await assert.rejects(attempt({ ...b, password: starter }));
  assert.equal(send(d, root).rows.length, 0);
  const { result } = await attempt(b);
  const clock = Date.now() + 1;
  const [welcome] = send(d, root, undefined, clock).rows;
  assert.equal(welcome.kind, "Welcome");
  assert.match(welcome.text, /Congratulations, Demo learner/);
  for (const privateValue of [b.invite, b.password, b.starter, b.email, number])
    assert(!JSON.stringify(welcome).includes(privateValue));
  assert.equal(
    d.inbox.filter((n) => n.title === "Welcome to SkillTrail!").length,
    1,
  );
  assert.equal(d.jobs.length, 0);
  await assert.rejects(attempt(b));
  const draft = send(d, root, { ...welcome, action: "open" }, clock);
  const dest = new URL(draft.url);
  assert.equal(dest.origin, "https://wa.me");
  assert.equal(dest.pathname, "/" + number.slice(1));
  assert.equal(dest.searchParams.get("text"), welcome.text);
  assert.equal(draft.rows[0].status, "Opened");
  assert.throws(() => send(d, root, { ...welcome, action: "open" }, clock));
  const marked = send(d, root, { ...draft.rows[0], action: "sent" }, clock);
  assert.equal(marked.rows[0].status, "Marked sent");
  await attempt({
    op: "reset",
    email: b.email,
    pin: result.recovery,
    password: "Reset password for test",
    portalRole: "Student",
  });
  assert.equal(
    send(d, root, undefined, Date.now() + 1).rows[0].status,
    "Marked sent",
  );
  assert.equal(send(d, root, undefined, clock + 86400000).rows.length, 0);
});
test("Phone numbers, SMS consent and accounts alone never authorize WhatsApp", () => {
  const { d, owner, student, rep, teacher, mentor } = fixture();
  rep.phone = "+12025550122";
  rep.prefs.sms = true;
  for (const m of [student, teacher, mentor]) consent(m, false);
  assert(!send(d, owner).rows.length);
  act(d, student, { op: "prefs", phone: number, whatsapp: "on" });
  const batch = send(d, owner);
  assert.equal(batch.rows.length, 1);
  assert.equal(batch.rows[0].kind, "Contest");
  assert(!JSON.stringify(view(d, rep)).includes(number));
  act(d, student, { op: "prefs", phone: number, sms: true });
  assert(!send(d, owner).rows.length);
  assert.throws(() => send(d, owner, { ...batch.rows[0], action: "open" }));
});
test("The 30 minute window is scoped to the enrolled class and both teachers. Registration, expiry and cancellation refresh drafts", () => {
  const { d, e, student, owner, teacher, mentor } = fixture();
  const outsider = d.members.find(
    (x) => x.role === "Student" && x.classId !== student.classId,
  );
  outsider.phone = number;
  consent(outsider, true);
  assert(!send(d, owner, undefined, t - 1).rows.length);
  let rows = send(d, owner).rows;
  assert.deepEqual(
    new Set(rows.map((x) => x.member)),
    new Set([student.id, teacher.id, mentor.id]),
  );
  assert(
    rows
      .filter((r) => r.role === "Teacher")
      .every((r) => r.text.includes("remind your class")),
  );
  const row = rows.find((x) => x.member === student.id);
  assert.match(row.text, /Register now/);
  e.responses.push({ member: student.id, status: "Registered" });
  assert.throws(() => send(d, owner, { ...row, action: "open" }));
  assert.match(
    send(d, owner).rows.find((x) => x.member === student.id).text,
    /registered/,
  );
  e.responses[0].status = "Declined";
  assert.equal(send(d, owner).rows.length, 2);
  assert.equal(send(d, owner, undefined, e.starts).rows.length, 0);
  e.cancelled = true;
  assert.equal(send(d, owner).rows.length, 0);
  assert.throws(() => send(d, owner, { ...rows[0], action: "open" }));
});
test("Owner checks, quiet hours, changed numbers, duplicate recipients and withdrawals are rechecked on open", () => {
  const { d, student, owner, teacher, mentor, rep, hod, dean, principal } =
    fixture();
  for (const m of [
    student,
    rep,
    teacher,
    mentor,
    hod,
    dean,
    principal,
    { ...owner, account: "deputy" },
  ])
    assert.throws(() => whatsapp(d, m, owner.account, { action: "list" }, t));
  const row = send(d, owner).rows.find((x) => x.member === student.id);
  assert.throws(() => send(d, owner, { ...row, action: "sent" }));
  student.phone = number;
  assert.throws(() => send(d, owner, { ...row, action: "open" }));
  student.phone = teacher.phone;
  consent(student, true);
  assert.equal(send(d, owner).rows.length, 2);
  const target = send(d, owner).rows.find((x) => x.member === student.id);
  student.prefs.from = new Date(t + 19800000).toISOString().slice(11, 16);
  student.prefs.until = new Date(t + 19860000).toISOString().slice(11, 16);
  const held = send(d, owner).rows.find((x) => x.member === student.id);
  assert(held.held);
  assert.throws(() => send(d, owner, { ...held, action: "open" }));
  assert.throws(() => send(d, owner, { ...target, action: "open" }));
  send(d, owner, { ...held, action: "stop" });
  assert.equal(send(d, owner).rows.length, 1);
  assert(!teacher.prefs.whatsapp && !student.prefs.whatsapp);
});
test("The isolated tour never returns an external chat URL", () => {
  const d = sampleCampus(true),
    a = d.members[6],
    now = Date.now();
  const sample = send(d, a, undefined, now);
  assert(sample.rows.some((x) => x.kind === "Welcome"));
  assert(sample.rows.some((x) => x.kind === "Contest"));
  const opened = send(d, a, { ...sample.rows[0], action: "open" }, now);
  assert.equal(opened.url, undefined);
  assert(!JSON.stringify(opened).includes("wa.me/"));
});
