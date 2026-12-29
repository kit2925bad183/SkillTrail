import { changePractice } from "./practice-map.mjs";
import { manualResults } from "./results.mjs";
import {
  publicPeriods,
  learnerStreaks,
  recordPractice,
  setCheckIn,
} from "./streaks.mjs";
import { destination, resolveProfile } from "./platforms.mjs";
import { catalog } from "./library.mjs";
import { consent } from "./whatsapp.mjs";
import { studyView, study } from "./lessons.mjs";
import {
  collegeName,
  scopes,
  departments,
  phone,
  canInvite,
  canCreateClass,
  staffing,
  staffFor,
  setStaff,
  rankings,
  watchStandings,
  contestAlerts,
  grants,
  teachingDept,
} from "./kit.mjs";
import { removeFromCollege } from "./removal.mjs";
import { studioView, practice } from "./studio.mjs";
import { randomBytes, randomUUID, createHash } from "node:crypto";
export const id = randomUUID,
  key = () => randomBytes(18).toString("base64url"),
  hash = (s) => createHash("sha256").update(String(s)).digest("hex");
export const roles = [
  "Student",
  "Class Rep",
  "Teacher",
  "HoD",
  "Dean",
  "Principal",
  "Administrator",
];
export class Validation extends Error {}
export function assert(
  ok,
  message = "You do not have permission for that action.",
) {
  if (!ok) throw new Validation(message);
  return ok;
}
export function text(input, max = 120, needed = true) {
  const s = String(input ?? "").trim();
  assert(
    (s || !needed) && s.length <= max,
    "Check required fields and text length.",
  );
  return s;
}
export function email(value) {
  const s = text(value, 254).toLowerCase();
  assert(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), "Enter a valid email.");
  return s;
}
export function link(value) {
  if (!value) return "";
  try {
    const u = new URL(text(value, 1600));
    if (u.protocol === "https:" && !u.username && !u.password) return u.href;
  } catch {}
  throw new Validation("Provide an HTTPS link.");
}
function integer(value, max = 100) {
  const n = Number(value || 0);
  assert(
    Number.isInteger(n) && n >= 0 && n <= max,
    "Enter a number from 0 to " + max + ".",
  );
  return n;
}
const date = (v) => integer(v, 8000000000000);
const student = (m) => roles.slice(0, 2).includes(m.role),
  admin = (m) => m.role === "Administrator",
  teacher = (m) => m.role === "Teacher",
  rep = (m) => m.role === "Class Rep";
const scope = (m, c) => scopes(m, c);
const cls = (d, i) => d.classes.find((c) => c.id === i);
const inClass = (d, m, x) => scope(m, cls(d, x.classId));
export const member = (d, i) => d.members.find((x) => x.id === i);
const getResponse = (e, m) => e.responses.find((r) => r.member === m.id);
const visible = (d, m, e) =>
  !!e &&
  (admin(m) ||
    ((!e.draft || e.author === m.id) &&
      e.audience.some((i) => scope(m, cls(d, i)))));
const participant = (e, m) => e.frozen?.some((x) => x.member === m.id);
const see = (d, m, e) =>
  visible(d, m, e) ||
  !!(
    e &&
    !e.draft &&
    e.frozen?.some((x) => (student(m) ? x.member === m.id : inClass(d, m, x)))
  );
const myItems = (d, m) => d.items.filter((i) => i.member === m.id);
const now = Date.now;
export function fresh(label) {
  return {
    id: id(),
    label,
    members: [],
    classes: [],
    events: [],
    items: [],
    inbox: [],
    teams: [],
    audit: [],
    mentors: [],
    history: [],
    jobs: [],
  };
}
export function invite(d, b) {
  const role = text(b.role),
    address =
      student({ role }) && !String(b.email || "").trim() ? "" : email(b.email),
    classId = b.classId || "",
    departments = [
      ...new Set(
        (Array.isArray(b.departments)
          ? b.departments.map(String)
          : String(b.department || "").split(",")
        )
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ];
  assert(roles.includes(role), "Choose a role.");
  const memberOf = student({ role }) || (teacher({ role }) && !!classId);
  if (memberOf) assert(cls(d, classId), "Create or select a class.");
  if (role === "HoD")
    assert(
      departments.length &&
        (role === "Dean" || departments.length === 1) &&
        departments.every((n) => n.length <= 75),
      "Select an assigned department.",
    );
  const m = {
    id: id(),
    name: text(b.name, 85),
    role,
    email: address,
    departments:
      role === "Teacher"
        ? [cls(d, classId)?.department || text(b.department, 75)]
        : role === "HoD"
          ? departments
          : [],
    phone: phone(b.phone),
    classId: memberOf ? classId : "",
    roll: student({ role }) ? text(b.roll, 40, false) : "",
    active: true,
    at: now(),
    prefs: { email: true, sms: !!b.phone },
  };
  if (!m.email)
    assert(
      m.roll && !m.roll.includes("@") && b.starterHash,
      "Set a register number and a temporary password to let the student supply contact details.",
    );
  if (m.roll)
    assert(
      !m.roll.includes("@"),
      "Use the register number without an email domain.",
    );
  assert(
    !d.members.some(
      (x) =>
        !!m.email &&
        x.email === m.email &&
        ((admin(x) && admin(m)) ||
          (student(x) && student(m)) ||
          (x.role === m.role &&
            x.classId === m.classId &&
            x.departments.join() === m.departments.join())),
    ),
    "Duplicate assignment for this email.",
  );
  assert(
    !m.roll ||
      !d.members.some((x) => x.roll?.toLowerCase() === m.roll.toLowerCase()),
    "Duplicate register number.",
  );
  if (role === "Teacher" && classId) {
    const c = cls(d, classId),
      pair = staffFor(d, c);
    const slot = !pair.adviser ? "adviser" : !pair.mentor ? "mentor" : "";
    assert(
      slot,
      "Both staff positions are filled. Invite the teacher to the department instead.",
    );
    assert(
      !Object.values(pair).some((i) => member(d, i)?.email === m.email),
      "A teacher cannot fill both positions.",
    );
    c.staff = { ...pair, [slot]: m.id };
  }
  if (b.starterHash) m.starterHash = b.starterHash;
  d.members.push(m);
  return reissue(d, m);
}
function reissue(d, m) {
  const code = key();
  m.inviteHash = hash(code);
  m.expiry = now() + 604800000;
  return {
    name: m.name,
    roll: m.roll,
    email: m.email,
    role: m.role,
    code: [d.id, m.id, code].join("."),
  };
}
export function addNotice(d, m, n) {
  if (!m?.active || d.inbox.some((x) => x.member === m.id && x.key === n.key))
    return;
  const o = { id: id(), member: m.id, at: now(), read: false, ...n };
  d.inbox.push(o);
  if (!d.demo && m.account && !n.inAppOnly)
    for (const channel of ["email", "push", ...(n.automatic ? ["sms"] : [])])
      if (
        m.prefs?.[channel] ||
        (n.automatic && channel === "email" && m.prefs?.email !== false)
      )
        d.jobs.push({
          id: id(),
          member: m.id,
          notice: o.id,
          channel,
          due: now(),
          attempt: 0,
          status: "queued",
        });
}
const reportRows = (d, e) =>
  e.frozen ||
  d.members
    .filter(
      (m) =>
        m.active &&
        student(m) &&
        visible(d, m, e) &&
        (d.demo || !m.at || m.at <= e.starts),
    )
    .map((m) => ({
      member: m.id,
      name: m.name,
      roll: m.roll,
      classId: m.classId,
    }));
function interested(e, m) {
  let r = getResponse(e, m);
  return r?.status === "Interested" && r.remind && !r.nudged;
}
function canNudge(d, m, e) {
  return (rep(m) || teacher(m)) &&
    visible(d, m, e) &&
    !e.draft &&
    !e.cancelled &&
    now() < e.deadline
    ? d.members
        .filter(
          (x) =>
            student(x) &&
            x.active &&
            inClass(d, m, x) &&
            e.audience.includes(x.classId) &&
            interested(e, x),
        )
        .map((x) => x.id)
    : [];
}
export function quiet(m, t) {
  let local = new Date(t + 19800000).toISOString().slice(11, 16),
    p = m.prefs || {},
    a = p.from,
    b = p.until;
  return !!(
    a &&
    b &&
    a !== b &&
    (a < b ? local >= a && local < b : local >= a || local < b)
  );
}
function nudge(d, e, m) {
  let r = getResponse(e, m);
  r.nudged = true;
  addNotice(d, m, {
    key: e.id + "-register",
    kind: "Reminders",
    title: "Registration closes soon",
    body: e.title,
    event: e.id,
    deadline: e.deadline,
  });
}
export function tick(d, t = now()) {
  for (const e of d.events) {
    if (e.draft || e.cancelled) continue;
    contestAlerts(d, e, t, addNotice);
    if (t >= e.starts && !e.frozen) e.frozen = reportRows(d, e);
    if (t >= e.starts) continue;
    for (const r of e.responses) {
      const m = member(d, r.member);
      if (!m?.active || !r.remind || !visible(d, m, e) || quiet(m, t)) continue;
      const lead = (r.offset || m.prefs?.lead || 30) * 60000;
      if (
        !["Coding contest", "Hackathon", "Project competition"].includes(
          e.type,
        ) &&
        interested(e, m) &&
        e.deadline > t &&
        e.deadline - t <= lead
      )
        nudge(d, e, m);
      if (
        r.status === "Registered" &&
        e.starts - t <= lead &&
        (lead !== 1800000 ||
          !["Coding contest", "Hackathon", "Project competition"].includes(
            e.type,
          ))
      )
        addNotice(d, m, {
          key: e.id + "-start-" + e.rev,
          kind: "Reminders",
          title: "Starting soon",
          body: e.title,
          event: e.id,
          deadline: e.starts,
          revision: e.rev,
        });
    }
  }
  let day = new Date(t + 19800000);
  if (day.getUTCDay() === 1 && day.getUTCHours() >= 9)
    for (const m of d.members)
      if (m.active && m.prefs?.weekly && !quiet(m, t))
        addNotice(d, m, {
          key: "week-" + day.toISOString().slice(0, 10),
          kind: "Events",
          title: "Your week ahead",
          body:
            d.events.filter(
              (e) =>
                visible(d, m, e) &&
                !e.draft &&
                !e.cancelled &&
                e.starts > t &&
                e.starts < t + 604800000,
            ).length + " events begin this week.",
        });
}
function overview(d, m, items = myItems(d, m)) {
  const linked = items.filter((i) => i.kind === "Account").length;
  return {
    id: m.id,
    name: m.name,
    classId: m.classId,
    active: m.active,
    role: m.role,
    roll: m.roll,
    bio: m.bio,
    skills: m.skills,
    linked,
    percent:
      20 *
      [
        m.bio,
        m.skills,
        m.interests,
        linked,
        items.some((i) => i.kind === "Project"),
      ].filter(Boolean).length,
  };
}
const attendanceVersion = (r) =>
  [
    r?.version || 0,
    r?.review || "",
    r?.solved || 0,
    r?.history?.length || 0,
  ].join("/");
function eventView(d, m, e) {
  const { responses, frozen, ...base } = e,
    indexed = new Map(responses.map((r) => [r.member, r])),
    rows = reportRows(d, e)
      .filter((x) => inClass(d, m, x))
      .map((x) => ({ ...x, ...indexed.get(x.member) }));
  const verified = rows.filter((x) => x.review === "Verified").length,
    absent = rows.filter((x) => x.review === "Absent").length;
  return {
    ...base,
    mine: student(m) ? getResponse(e, m) : undefined,
    onRoster: student(m)
      ? !!participant(e, m) || (!frozen && rows.some((x) => x.member === m.id))
      : undefined,
    eligible: canNudge(d, m, e),
    attendance:
      !student(m) && !e.cancelled && !e.draft && e.ends <= Date.now()
        ? rows.map((x) => ({
            member: x.member,
            name: x.name,
            roll: x.roll || member(d, x.member)?.roll || "",
            classId: x.classId,
            mark:
              x.review === "Verified"
                ? "Attended"
                : x.review === "Absent"
                  ? "Not attended"
                  : "Pending",
            solved: x.review === "Verified" ? x.solved || 0 : 0,
            status: x.status || "No response",
            pendingProof: x.review === "Pending",
            stamp: attendanceVersion(x),
          }))
        : undefined,
    rows: teacher(m)
      ? rows
      : rep(m)
        ? rows.map(({ member, name, status, remind, nudged }) => ({
            member,
            name,
            status,
            remind,
            nudged,
          }))
        : [],
    report:
      student(m) && !rep(m)
        ? undefined
        : {
            total: rows.length,
            registered: rows.filter((x) => x.status === "Registered").length,
            verified,
            absent,
            unresolved: rows.length - verified - absent,
            pending: rows.filter((x) => x.review === "Pending").length,
          },
  };
}
function population(d, m) {
  const records = d.members.filter(
    (x) =>
      ["Administrator", "Dean", "Principal"].includes(m.role) ||
      (student(x) && inClass(d, m, x)) ||
      m.id === x.id ||
      (teacher(x) &&
        (m.role === "HoD"
          ? m.departments.includes(teachingDept(d, x))
          : d.classes.some((c) => scope(m, c) && scope(x, c)))),
  );
  const count = (items) => ({
    total: items.length,
    active: items.filter((x) => x.active && x.account).length,
    pending: items.filter((x) => x.active && !x.account).length,
    disabled: items.filter((x) => !x.active).length,
  });
  return {
    ...count(records),
    roles: roles.map((role) => ({
      role,
      ...count(records.filter((x) => x.role === role)),
    })),
    unique: new Set(
      records.filter((x) => x.account && x.active).map((x) => x.account),
    ).size,
  };
}
const publicMetrics = (sync, details = false) => {
  if (!sync) return sync;
  const { projects, languages, topics, recent, ...metrics } = sync;
  return details && recent ? { ...metrics, recent } : metrics;
};
function sheetTotals(c, students) {
  const pupilSets = students
    .filter((x) => x.classId === c.id && x.account)
    .map(
      (x) =>
        new Set((x.notebook || []).filter((q) => q.solved).map((q) => q.url)),
    );
  return c.sheets.map((s) => {
    const counts = pupilSets.map(
      (set) => s.questions.filter((q) => set.has(q.url)).length,
    );
    return {
      id: s.id,
      learners: counts.length,
      started: counts.filter(Boolean).length,
      finished: counts.filter((n) => n === s.questions.length).length,
    };
  });
}
export function view(d, m) {
  assert(m?.active, "Your access has changed. Sign in again.");
  const {
    account,
    inviteHash,
    starterHash,
    subscription,
    practiceDays,
    ...mine
  } = m;
  const students = d.members.filter(
    (x) => student(x) && x.active && inClass(d, m, x),
  );
  const studentIds = new Set(students.map((x) => x.id));
  const itemIndex = new Map();
  for (const item of d.items) {
    if (!itemIndex.has(item.member)) itemIndex.set(item.member, []);
    itemIndex.get(item.member).push(item);
  }
  const list = students.map((x) => overview(d, x, itemIndex.get(x.id) || []));
  const classes = d.classes
    .filter((c) => scope(m, c))
    .map((c) => {
      let rows = list.filter((x) => x.classId === c.id);
      return {
        ...c,
        ...(c.sheets?.length && !student(m)
          ? { sheetTotals: sheetTotals(c, students) }
          : {}),
        staff: staffFor(d, c),
        staffNames: Object.fromEntries(
          Object.entries(staffFor(d, c)).map(([role, id]) => [
            role,
            member(d, id)?.active ? member(d, id)?.name : "",
          ]),
        ),
        total: rows.length,
        linked: rows.filter((m) => m.linked).length,
        complete: rows.filter((m) => m.percent === 100).length,
      };
    });
  const events = d.events
    .filter((e) => see(d, m, e))
    .map((e) => eventView(d, m, e));
  return {
    demo: !!d.demo,
    adminTools: staffing(d, m),
    population: student(m) ? undefined : population(d, m),
    departmentProfiles: (d.departmentProfiles || []).filter(
      (x) =>
        ["Administrator", "Principal", "Dean"].includes(m.role) ||
        (m.role === "HoD" && m.departments.includes(x.department)) ||
        classes.some((c) => c.department === x.department),
    ),
    ranks: rankings(d, m),
    staffList: ["Dean", "Principal", "HoD"].includes(m.role)
      ? d.members
          .filter(
            (x) =>
              !student(x) &&
              (m.role !== "HoD" ||
                (teacher(x) && m.departments.includes(teachingDept(d, x)))),
          )
          .map((x) => ({
            name: x.name,
            role: x.role,
            departments: x.departments,
            joined: !!x.account,
            active: x.active,
          }))
      : [],

    platformReport: student(m)
      ? undefined
      : students.map((x) => ({
          id: x.id,
          name: x.name,
          roll: x.roll,
          classId: x.classId,
          lessons: Object.keys(x.lessons || {}).length,
          profiles: (itemIndex.get(x.id) || [])
            .filter((i) => i.kind === "Account")
            .map(
              ({
                name,
                detail,
                link,
                opens,
                lastOpened,
                sync,
                contestCursor,
                priorTotals,
                linkedAt,
                at,
                rounds,
                entries,
                historyAt,
                paused,
                tracking,
              }) => ({
                paused: !!paused,
                retrying: !!tracking?.failures,
                partial: !!tracking?.partial,
                publicCount: rounds?.length || 0,
                contestPending: !!contestCursor?.offset,
                priorTotals,
                linkedAt: linkedAt || at,
                publicPeriods:
                  historyAt || rounds?.length
                    ? publicPeriods(rounds, undefined, linkedAt || at)
                    : undefined,
                personalCount: entries?.length || 0,
                historyAt,
                name,
                detail,
                link,
                opens,
                lastOpened,
                sync: publicMetrics(sync),
              }),
            ),
        })),
    streaks: student(m)
      ? learnerStreaks(d, m, itemIndex.get(m.id) || [])
      : undefined,
    study: studyView(d, m),
    studio: studioView(d, m, classes),
    label: collegeName,
    classes,
    me: { ...mine, percent: overview(d, m).percent },
    events,
    members: admin(m)
      ? d.members.map((x) => ({
          id: x.id,
          name: x.name,
          classId: x.classId,
          active: x.active,
          role: x.role,
          roll: x.roll,
          joined: !!x.account,
          expires: x.expiry,
          shared: !!x.starterHash,
          email: x.email,
          departments: x.departments,
        }))
      : teacher(m)
        ? list
        : rep(m)
          ? students.map(({ name, classId, id, role, active }) => ({
              name,
              classId,
              id,
              role,
              active,
            }))
          : [],
    directory: student(m) ? students.map(({ name, id }) => ({ name, id })) : [],
    items: d.items
      .filter(
        (i) =>
          i.member === m.id ||
          (teacher(m) &&
            studentIds.has(i.member) &&
            ["Project", "Account", "Achievement"].includes(i.kind)),
      )
      .map(
        ({
          practiceDays,
          historyIndex,
          contestCursor,
          rounds,
          entries,
          ...item
        }) =>
          item.member === m.id
            ? {
                ...item,
                contestPending: !!contestCursor?.offset,
                rounds,
                entries,
              }
            : { ...item, sync: publicMetrics(item.sync) },
      ),
    inbox: d.inbox
      .filter(
        (i) =>
          i.member === m.id &&
          (!i.event || events.some((e) => e.id === i.event)),
      )
      .sort((a, b) => b.at - a.at)
      .slice(0, 300),
    teams: d.teams
      .filter(
        (tm) =>
          events.some((e) => e.id === tm.event) &&
          tm.users.some((x) => x.id === m.id && x.status !== "Declined"),
      )
      .map((tm) => ({
        ...tm,
        users: tm.users.map((x) => ({ ...x, name: member(d, x.id)?.name })),
      })),
    mentors: d.mentors.filter(
      (x) => x.member === m.id || (teacher(m) && inClass(d, m, x)),
    ),
    audit: admin(m) ? d.audit.slice(-180).reverse() : [],
    jobs: admin(m)
      ? d.jobs.reduce(
          (o, x) => ({ ...o, [x.status]: (o[x.status] || 0) + 1 }),
          {},
        )
      : {},
  };
}
export function audit(d, m, action, reference = "") {
  d.audit.push({ at: now(), actor: m.name, role: m.role, action, reference });
}
function announce(d, e, body) {
  for (let user of d.members.filter(
    (x) => student(x) && x.active && visible(d, x, e),
  )) {
    if (
      e.rev === 1 &&
      (user.prefs?.mute ||
        (user.prefs?.topics &&
          !user.prefs.topics
            .split(",")
            .some((tag) =>
              [e.platform, e.type, e.tags, e.title]
                .join(" ")
                .toLowerCase()
                .includes(tag.trim().toLowerCase()),
            )))
    )
      continue;
    addNotice(d, user, {
      key: e.id + "-" + e.rev,
      event: e.id,
      title:
        (e.cancelled
          ? "Cancelled"
          : e.rev === 1
            ? "New event"
            : "Event updated") +
        " · " +
        e.title,
      kind: "Events",
      body,
    });
  }
}
function newResponse(e, m) {
  let r = getResponse(e, m);
  if (!r) {
    r = { member: m.id, status: "No response", version: 0, history: [] };
    e.responses.push(r);
  }
  return r;
}
const affectsStandings = new Set([
  "attendance",
  "review",
  "event",
  "cancel",
  "access",
  "transfer",
  "deleteAccount",
]);
export function act(d, m, b) {
  assert(m?.active);
  const finish = affectsStandings.has(b.op) ? watchStandings(d) : undefined;
  const result = applyAction(d, m, b);
  finish?.();
  return result;
}
function applyAction(d, m, b) {
  const op = b.op,
    ad = admin(m),
    te = teacher(m),
    learner = student(m),
    cr = rep(m),
    now = Date.now();
  const who = member(d, b.id),
    e = d.events.find((x) => x.id === b.id);
  let result = {};
  if (op.startsWith("quiz")) {
    const r = practice(d, m, b);
    if (learner && op === "quizAnswer") recordPractice(d, m, now);
    return r;
  }
  switch (op) {
    case "classSheet":
    case "weeklyTarget":
    case "saveProblem":
    case "forgetProblem":
    case "importProblems":
      return changePractice(d, m, b, now) || {};
    case "class": {
      assert(canCreateClass(m, text(b.department, 75), d));
      let c = {
        id: id(),
        department: text(b.department, 75),
        name: text(b.name, 65),
        term: text(b.term, 40),
        programme: text(b.programme, 75, false),
      };
      assert(
        !d.classes.some((x) =>
          ["department", "name", "term", "programme"].every(
            (k) => c[k].toLowerCase() === x[k].toLowerCase(),
          ),
        ),
        "This class already exists.",
      );
      setStaff(d, m, c, b, true);
      d.classes.push(c);
      break;
    }
    case "staff": {
      const c = cls(d, b.id);
      assert(c);
      setStaff(d, m, c, b);
      break;
    }
    case "departmentProfile": {
      const department = text(b.department, 75);
      assert(
        departments(d).includes(department) &&
          (ad || (m.role === "HoD" && m.departments.includes(department))),
        "Choose your assigned department.",
      );
      const row = {
        department,
        code: text(b.code, 20),
        office: text(b.office, 80),
        contact: email(b.contact),
      };
      d.departmentProfiles = [
        ...(d.departmentProfiles || []).filter(
          (x) => x.department !== department,
        ),
        row,
      ];
      break;
    }
    case "department": {
      const dept = text(b.department, 75);
      assert(
        ad &&
          !dept.includes(",") &&
          !departments(d).some((u) => u.toLowerCase() === dept.toLowerCase()),
        "Enter a new department name.",
      );
      (d.departments ??= []).push(dept);
      break;
    }
    case "deleteAccount":
    case "cancelInvite":
      return removeFromCollege(d, m, who, b);
    case "invite":
      canInvite(d, m, b);
      result.invites = [invite(d, b)];
      audit(
        d,
        m,
        "Invited " + d.members.at(-1).name + " · " + d.members.at(-1).role,
        d.members.at(-1).id,
      );
      return result;
    case "renew":
      assert(ad && who?.active && !who.account);
      result.invites = [reissue(d, who)];
      if (b.starterHash) who.starterHash = b.starterHash;
      break;
    case "import": {
      assert(
        grants[m.role]?.includes("Student") &&
          scope(m, cls(d, b.classId)) &&
          b.rows instanceof Array &&
          b.rows.length > 0 &&
          b.rows.length <= 500,
        "Choose a roster with 1 to 500 data rows.",
      );
      result.rows = [];
      let accepted = [];
      for (const [i, row] of b.rows.entries()) {
        try {
          let role = row.role || "Student";
          if (role === "Student" || role === "Class Rep")
            assert(
              String(row.roll || "").trim().length,
              "Register number required.",
            );
          assert(
            ["Student", "Teacher", "Class Rep"].includes(role),
            "Choose Student, Class Rep or Teacher.",
          );
          canInvite(d, m, { role, classId: b.classId });
          accepted.push(
            invite(d, {
              email: row.email,
              phone: row.phone,
              starterHash: b.preview ? "preview" : b.starterHash,
              name: row.name,
              roll: row.roll,
              role,
              classId: b.classId,
            }),
          );
          result.rows.push({ row: i + 2, ok: true });
        } catch (err) {
          if (!(err instanceof Validation)) throw err;
          result.rows.push({ row: i + 2, issue: err.message });
        }
      }
      if (b.preview) return result;
      assert(
        accepted.length > 0 && b.expected === accepted.length,
        "Roster changed. Preview the import again.",
      );
      result.invites = accepted;
      break;
    }
    case "access": {
      assert(
        ad &&
          who &&
          m.id !== who.id &&
          (!who.account || who.account !== m.account),
      );
      if (admin(who) && who.active)
        assert(
          d.members.some(
            (x) => x.id !== who.id && admin(x) && x.active && x.account,
          ),
          "Keep an active administrator.",
        );
      who.active = !who.active;
      if (!who.active) {
        delete who.inviteHash;
        delete who.subscription;
      }
      break;
    }
    case "transfer": {
      assert(ad && who && cls(d, b.classId) && student(who));
      assert(who.classId !== b.classId, "Choose another class.");
      d.history.push({ member: who.id, from: who.classId, until: now });
      if (d.learning?.[who.id]?.run?.task) delete d.learning[who.id].run;
      who.classId = b.classId;
      addNotice(d, who, {
        key: id(),
        title: "Class assignment changed",
        kind: "Class",
        body: cls(d, b.classId).name,
      });
      break;
    }
    case "lesson": {
      const lesson = catalog
        .flatMap((c) => c.lessons)
        .find((l) => l.id === b.id);
      assert(learner && lesson, "Choose a lesson from your library.");
      assert(
        typeof b.answer === "string" &&
          b.answer.trim().toLowerCase() === lesson.answer.toLowerCase(),
        "Try the exercise again.",
      );
      (m.lessons ??= {})[b.id] ??= now;
      recordPractice(d, m, now);
      break;
    }
    case "practiceDay": {
      const item = d.items.find(
        (i) => i.member === m.id && i.id === b.id && i.kind === "Account",
      );
      assert(
        learner && setCheckIn(item, b, now),
        "Choose a recent day on your own linked check-in platform.",
      );
      break;
    }
    case "platformOpen": {
      const item = d.items.find(
        (i) => i.member === m.id && i.kind === "Account" && i.id === b.id,
      );
      assert(
        item && destination(item.name),
        "Choose one of your linked platforms.",
      );
      item.opens = (item.opens || 0) + 1;
      item.lastOpened = now;
      break;
    }
    case "study":
      study(d, m, b);
      if (learner) recordPractice(d, m, now);
      return {};
    case "profile":
      Object.assign(m, {
        bio: text(b.bio, 500, false),
        skills: text(b.skills, 250, false),
        interests: text(b.interests, 250, false),
        goal: text(b.goal, 160, false),
        minutes: integer(b.minutes || 30, 240),
        portfolio: link(b.portfolio),
      });
      break;
    case "prefs": {
      const previousPhone = m.phone;
      if (b.phone !== undefined) m.phone = phone(b.phone);
      const waOn = !!b.whatsapp;
      if (waOn && m.phone !== previousPhone && m.prefs?.whatsapp)
        assert(
          b.waReconfirm,
          "Confirm WhatsApp permission for the new number, or turn off WhatsApp before saving.",
        );
      const p = {
        sms: !!m.phone && !!b.sms,
        weekly: !!b.weekly,
        mute: !!b.mute,
        lead: integer(b.lead, 10080),
        from: text(b.from, 5, false),
        until: text(b.until, 5, false),
        topics: text(b.topics, 300, false),
        email: !!b.email,
        push: !!b.push,
      };
      if (p.push && b.subscription) {
        const endpoint = link(b.subscription.endpoint);
        assert(
          /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|web\.push\.apple\.com)$/.test(
            new URL(endpoint).host,
          ),
          "Unsupported push provider.",
        );
        m.subscription = {
          endpoint,
          keys: {
            auth: text(b.subscription.keys.auth, 160),
            p256dh: text(b.subscription.keys.p256dh, 220),
          },
        };
      }
      if (!p.push) delete m.subscription;
      m.prefs = p;
      consent(m, waOn);
      break;
    }
    case "studentResults": {
      // Fetch large histories only for the selected learner, under the
      // same class/department rules as the connection report.
      assert(!learner && who?.active && student(who) && inClass(d, m, who));
      return {
        profiles: myItems(d, who)
          .filter((i) => i.kind === "Account")
          .map(
            ({
              name,
              detail,
              rounds,
              contestCursor,
              priorTotals,
              linkedAt,
              at,
              entries,
              sync,
              historyAt,
              historyFailed,
              practiceFailed,
              paused,
              tracking,
              opens,
            }) => ({
              paused: !!paused,
              retrying: !!tracking?.failures,
              partial: !!tracking?.partial,
              name,
              detail,
              rounds,
              entries,
              contestPending: !!contestCursor?.offset,
              priorTotals,
              linkedAt: linkedAt || at,
              sync: publicMetrics(sync, true),
              historyAt,
              historyFailed,
              practiceFailed,
              opens,
            }),
          ),
      };
    }
    case "recordResults": {
      assert(learner);
      const profile = myItems(d, m).find(
        (i) => i.id === b.id && i.kind === "Account",
      );
      if (b.priorTotals !== undefined) {
        assert(
          profile && profile.name === b.name && profile.detail === b.handle,
          "Reopen the linked profile.",
        );
        if (b.priorTotals === null) {
          delete profile.priorTotals;
          result.message = "Earlier totals removed";
          break;
        }
        const { date } = b.priorTotals;
        const stamp = Date.parse(date + "T00:00:00+05:30");
        assert(
          typeof date === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            stamp > 0 &&
            stamp <= (profile.linkedAt || profile.at || now) &&
            new Date(stamp + 19800000).toISOString().slice(0, 10) === date,
          "Choose a valid date on or before the profile link date.",
        );
        const prior = { date };
        for (const key of ["attempted", "solved", "submissions", "contests"]) {
          const value = b.priorTotals[key];
          if (value == null || value === "") continue;
          assert(
            ["number", "string"].includes(typeof value) &&
              /^\d{1,7}$/.test(String(value)),
            "Use whole numbers from 0 to 9,999,999.",
          );
          prior[key] = Number(value);
        }
        assert(Object.keys(prior).length > 1, "Enter at least one total.");
        assert(
          !(
            prior.solved > prior.attempted ||
            prior.attempted > prior.submissions ||
            prior.solved > prior.submissions
          ),
          "Check the totals. Solves cannot exceed attempts, and attempts cannot exceed submissions.",
        );
        profile.priorTotals = prior;
        result.message = "Earlier totals saved as self-reported";
        break;
      }
      const count = manualResults(profile, b, now, assert, id);
      result.message = b.remove
        ? "Personal result removed"
        : count
          ? count + (count === 1 ? " result added" : " results added")
          : "These results are already saved";
      break;
    }
    case "tracking": {
      const a = myItems(d, m).find(
        (x) => x.id === b.id && x.kind === "Account",
      );
      assert(
        learner &&
          a &&
          a.name === b.name &&
          a.detail === b.handle &&
          typeof b.paused === "boolean",
        "Reopen your own linked profile to change tracking.",
      );
      a.paused = b.paused;
      a.tracking = { version: id() };
      break;
    }
    case "item": {
      assert(learner || ((ad || te) && b.kind === "Account"));
      const kind = text(b.kind);
      assert(
        [
          "Project",
          "Goal",
          "Practice",
          "Account",
          "Achievement",
          "Course",
        ].includes(kind),
      );
      const name = text(b.name, 120);
      let detail = text(b.detail, 650, false),
        url = link(b.link);
      let obj = d.items.find(
        (x) => x.member === m.id && x.id === b.id && x.kind === kind,
      );
      if (b.id) assert(obj);
      if (kind === "Account") {
        const match = resolveProfile(name, detail, url);
        assert(
          match,
          "Enter a username or a matching HTTPS public profile link for this platform.",
        );
        detail = match.handle;
        url = match.link;
        assert(
          !myItems(d, m).some(
            (x) => x.id !== b.id && x.kind === kind && x.name === name,
          ),
          "This platform is linked already.",
        );
      }
      if (!obj) d.items.push((obj = { id: id(), kind, member: m.id, at: now }));
      if (kind === "Account" && (obj.detail !== detail || obj.name !== name)) {
        obj.linkedAt = now;
        delete obj.historyIndex;
        delete obj.priorTotals;
        delete obj.contestCursor;
        delete obj.rounds;
        delete obj.entries;
        delete obj.historyAt;
        delete obj.historyFailed;
        delete obj.practiceFailed;
        delete obj.practiceDays;
        delete obj.opens;
        delete obj.lastOpened;
        delete obj.sync;
        delete obj.syncError;
        obj.tracking = { version: id() };
        delete obj.paused;
      }
      Object.assign(obj, {
        name,
        detail,
        tags: text(b.tags, 250, false),
        link: url,
        progress: integer(b.progress),
        due: date(b.due),
      });
      break;
    }
    case "remove":
      assert(
        learner ||
          ((ad || te) &&
            myItems(d, m).some((i) => i.id === b.id && i.kind === "Account")),
      );
      d.items = d.items.filter((x) => x.member !== m.id || x.id !== b.id);
      break;
    case "mentor": {
      if (learner) {
        const req = {
          id: id(),
          member: m.id,
          name: m.name,
          classId: m.classId,
          topic: text(b.topic, 400),
          at: now,
          status: "Open",
        };
        d.mentors.unshift(req);
        for (const x of d.members.filter((x) => teacher(x) && inClass(d, x, m)))
          addNotice(d, x, {
            key: req.id,
            kind: "Class",
            title: "Mentoring request",
            body: req.topic,
            sender: m.name,
          });
      } else {
        const req = d.mentors.find((x) => x.id === b.id);
        assert(te && req && inClass(d, m, req));
        req.reply = text(b.reply, 600);
        req.status = b.closed ? "Closed" : "Answered";
        addNotice(d, member(d, req.member), {
          key: id(),
          title: "Mentoring update",
          kind: "Class",
          body: req.reply,
          sender: m.name,
        });
      }
      break;
    }
    case "post": {
      assert(!learner || cr);
      let title = text(b.title),
        body = text(b.body, 1200),
        k = id();
      let people = d.members.filter(
        (x) =>
          student(x) &&
          x.active &&
          inClass(d, m, x) &&
          (!b.classId || x.classId === b.classId),
      );
      assert(people.length, "No eligible students in this class.");
      for (let x of people)
        addNotice(d, x, { key: k, title, body, sender: m.name, kind: "Class" });
      result.message = "Posted to " + people.length + " students";
      break;
    }
    case "read":
      d.inbox
        .filter((n) => n.member === m.id && (!b.id || n.id === b.id))
        .forEach((n) => (n.read = true));
      return result;
    case "dismiss":
      d.inbox = d.inbox.filter((n) => n.member !== m.id || n.id !== b.id);
      return result;
    case "competitions": {
      assert(
        !learner &&
          Array.isArray(b.rows) &&
          b.rows.length > 0 &&
          b.rows.length <= 50 &&
          scope(m, cls(d, b.classId)),
        "Choose a class and upload 1–50 competitions.",
      );
      const trial = structuredClone(d);
      for (const [index, row] of b.rows.entries()) {
        try {
          assert(
            ["Coding contest", "Hackathon", "Project competition"].includes(
              row.type,
            ) && row.link,
            "Use a supported category and an HTTPS registration link.",
          );
          act(trial, m, {
            op: "event",
            draft: true,
            classId: b.classId,
            title: row.title,
            platform: row.platform,
            type: row.type,
            link: row.link,
            starts: row.starts,
            ends: row.ends,
            deadline: row.deadline,
            max: row.max,
            body: row.body,
            organizer: row.organizer,
          });
        } catch (error) {
          if (error instanceof Validation)
            throw new Validation("Row " + (index + 2) + " · " + error.message);
          throw error;
        }
      }
      d.events = trial.events;
      result.message = b.rows.length + " competition drafts added";
      break;
    }
    case "event": {
      assert(!learner);
      if (b.id)
        assert(
          e &&
            visible(d, m, e) &&
            (e.author === m.id || ad) &&
            !e.cancelled &&
            now < e.starts &&
            e.rev === b.rev,
          "Event changed or already started. Refresh.",
        );
      const audience =
        e?.audience ||
        d.classes
          .filter((c) => scope(m, c) && (!b.classId || c.id === b.classId))
          .map((c) => c.id);
      assert(
        audience.length && audience.every((i) => scope(m, cls(d, i))),
        "Select an authorized class.",
      );
      const info = {
        title: text(b.title),
        platform: text(b.platform, 60),
        type: text(b.type, 60),
        body: text(b.body, 1600, false),
        tags: text(b.tags, 200, false),
        venue: text(b.venue, 160, false),
        organizer: text(b.organizer, 100, false),
        difficulty: text(b.difficulty, 40, false),
        fee: text(b.fee, 60, false),
        prize: text(b.prize, 120, false),
        eligibility: text(b.eligibility, 250, false),
        link: link(b.link),
        max: integer(b.max || 1, 50),
        starts: date(b.starts),
        ends: date(b.ends),
        deadline: date(b.deadline),
        audience,
        draft: !!b.draft,
      };
      assert(
        info.ends > info.starts &&
          info.starts >= info.deadline &&
          info.deadline > now,
        "Choose a future deadline, followed by start and end times.",
      );
      assert(
        !d.events.some(
          (q) =>
            q.id !== b.id &&
            !q.cancelled &&
            q.title.toLowerCase() === info.title.toLowerCase() &&
            q.starts === info.starts &&
            q.audience.some((i) => audience.includes(i)),
        ),
        "This event already exists.",
      );
      let obj = e;
      if (!obj) {
        obj = { id: id(), author: m.id, responses: [], changes: [], rev: 0 };
        d.events.push(obj);
      }
      if (e && !e.draft) {
        assert(!info.draft, "Published events cannot return to draft.");
        const before = Object.fromEntries(
          Object.keys(info)
            .filter((k) => k !== "audience" && info[k] !== e[k])
            .map((k) => [k, e[k]]),
        );
        assert(Object.keys(before).length, "No event changes to save.");
        obj.changes.push({ at: now, reason: text(b.reason, 220), before });
      }
      Object.assign(obj, info);
      if (!obj.draft) {
        obj.rev++;
        announce(d, obj, b.reason || obj.platform + " · Registration open");
      }
      result.eventId = obj.id;
      break;
    }
    case "cancel":
      assert(
        e &&
          visible(d, m, e) &&
          (e.author === m.id || ad) &&
          !e.cancelled &&
          now < e.ends,
      );
      e.cancelled = true;
      e.rev++;
      e.changes.push({
        reason: text(b.reason, 220),
        at: now,
        before: { status: "Scheduled" },
      });
      if (!e.draft) announce(d, e, b.reason);
      break;
    case "save":
    case "respond": {
      assert(learner && visible(d, m, e) && !e.cancelled && !e.draft);
      let r = newResponse(e, m);
      if (op === "save") {
        r.saved = !r.saved;
        break;
      }
      assert(now < e.deadline, "Registration is closed.");
      assert(["Interested", "Registered", "Declined"].includes(b.status));
      r.status = b.status;
      r.remind = r.status !== "Declined" && !!b.remind;
      r.offset = integer(b.offset || 30, 10080);
      r.history.push({ at: now, status: r.status });
      break;
    }
    case "remind": {
      assert(te || cr);
      let ids = canNudge(d, m, e);
      for (const x of ids) nudge(d, e, member(d, x));
      result.message =
        ids.length + " reminder" + (ids.length === 1 ? "" : "s") + " sent";
      result.sent = ids.length;
      break;
    }
    case "proof": {
      assert(
        learner &&
          e &&
          !e.draft &&
          !e.cancelled &&
          participant(e, m) &&
          now >= e.starts,
        "Evidence is available to participants after the start.",
      );
      const r = newResponse(e, m);
      assert(
        r.review !== "Verified" &&
          r.review !== "Absent" &&
          r.review !== "Pending",
        "This result is already under review or final.",
      );
      const proof = link(b.link);
      assert(proof || b.file, "Attach a result URL or a file.");
      let attachment = "";
      if (b.file) {
        assert(
          /^data:(application\/pdf|image\/(png|jpeg));base64,/.test(b.file),
          "Use a PDF, PNG or JPEG.",
        );
        const bytes = Buffer.from(b.file.split(",")[1], "base64"),
          sig = bytes.toString("hex", 0, 4);
        const content =
          sig === "25504446"
            ? "application/pdf"
            : sig === "89504e47"
              ? "image/png"
              : sig.startsWith("ffd8ff")
                ? "image/jpeg"
                : "";
        assert(
          content && bytes.length <= 2 * 1024 * 1024,
          "Choose a valid file up to 2 MB.",
        );
        attachment = id();
        result.store = {
          id: attachment,
          body: "data:" + content + ";base64," + bytes.toString("base64"),
        };
      }
      r.version++;
      r.review = "Pending";
      r.link = proof;
      r.file = attachment;
      r.result = text(b.result, 400);
      r.feedback = "";
      r.history.push({
        at: now,
        version: r.version,
        link: r.link,
        file: attachment,
        result: r.result,
      });
      const cl = e.frozen.find((x) => x.member === m.id).classId;
      for (const x of d.members.filter(
        (x) => teacher(x) && scope(x, cls(d, cl)),
      ))
        addNotice(d, x, {
          key: id(),
          kind: "Results",
          title: "Evidence ready · " + m.name,
          event: e.id,
          body: e.title,
        });
      break;
    }
    case "attendance": {
      assert(
        (te || ad) &&
          e &&
          see(d, m, e) &&
          !e.draft &&
          !e.cancelled &&
          e.ends <= now &&
          e.frozen &&
          scope(m, cls(d, b.classId)),
        "Choose a completed event in your class.",
      );
      const allowed = new Set(
        e.frozen
          .filter((row) => row.classId === b.classId)
          .map((row) => row.member),
      );
      assert(
        Array.isArray(b.rows) &&
          b.rows.length &&
          b.rows.length <= allowed.size &&
          new Set(b.rows.map((x) => x.member)).size === b.rows.length,
        "Choose different students in this class.",
      );
      const updates = b.rows.map((change) => {
        const x = member(d, change.member);
        assert(
          x &&
            allowed.has(x.id) &&
            (!x.account || m.account !== x.account) &&
            ["Attended", "Not attended"].includes(change.mark),
          "Check the class and attendance selection.",
        );
        assert(
          change.stamp === attendanceVersion(getResponse(e, x)),
          "Attendance has changed. Refresh and check the results.",
        );
        const solved = integer(change.solved, 500);
        assert(
          change.mark === "Attended" || !solved,
          "An absent student cannot have solved problems.",
        );
        return {
          x,
          solved,
          decision: change.mark === "Attended" ? "Verified" : "Absent",
        };
      });
      for (const { x, solved, decision } of updates) {
        const r = newResponse(e, x);
        r.history.push({
          at: now,
          by: m.name,
          decision,
          previous: r.review || "Pending",
          previousSolved: r.solved || 0,
          solved,
          comment: "Class attendance",
          version: r.version,
        });
        r.review = decision;
        r.solved = solved;
        r.feedback =
          decision === "Verified"
            ? "Attendance confirmed · " + solved + " problems solved."
            : "Marked absent at roll call. Contact your teacher for corrections.";
        if (x.account)
          addNotice(d, x, {
            key: id(),
            title: e.title + " · " + r.review,
            event: e.id,
            body: r.feedback,
            kind: "Results",
            sender: m.name,
          });
      }
      result.message = "Attendance saved for " + updates.length + " students";
      break;
    }
    case "review": {
      assert(te && see(d, m, e) && !e.cancelled);
      const x = member(d, b.member);
      assert(
        x &&
          (!x.account || x.account !== m.account) &&
          e.frozen?.some((p) => p.member === x.id && inClass(d, m, p)),
      );
      const r = newResponse(e, x);
      assert(
        ["Verified", "Correction requested", "Rejected", "Absent"].includes(
          b.review,
        ),
      );
      assert(
        r.version === b.version &&
          (b.review === "Absent"
            ? !r.review && now >= e.ends
            : r.review === "Pending"),
        "The evidence changed. Refresh before deciding.",
      );
      r.feedback = text(b.feedback, 420, b.review !== "Verified");
      r.solved = b.review === "Verified" ? integer(b.solved, 500) : 0;
      r.review = b.review;
      r.history.push({
        at: now,
        by: m.name,
        decision: r.review,
        comment: r.feedback,
        version: r.version,
      });
      addNotice(d, x, {
        key: id(),
        title: e.title + " · " + r.review,
        event: e.id,
        body: r.feedback || "Your result has been verified.",
        kind: "Results",
        sender: m.name,
      });
      break;
    }
    case "team": {
      assert(
        learner &&
          visible(d, m, e) &&
          !e.cancelled &&
          e.max > 1 &&
          now < e.deadline,
      );
      const team = d.teams.find((q) => q.id === b.team && q.event === e.id);
      const joined = () =>
        d.teams.some(
          (q) =>
            q.event === e.id &&
            q.users.some((u) => u.id === m.id && u.status === "Joined"),
        );
      if (b.action === "create") {
        assert(!joined(), "You are already in a team.");
        d.teams.push({
          id: id(),
          event: e.id,
          owner: m.id,
          name: text(b.name, 80),
          project: text(b.project, 180),
          users: [{ id: m.id, status: "Joined" }],
        });
      } else if (b.action === "invite") {
        const x = member(d, b.member);
        assert(
          team?.owner === m.id &&
            x?.active &&
            x.classId === m.classId &&
            student(x) &&
            !team.users.some((u) => u.id === x.id),
        );
        assert(
          team.users.filter((u) => u.status !== "Declined").length < e.max,
          "No team places left.",
        );
        team.users.push({ id: x.id, status: "Invited" });
        addNotice(d, x, {
          key: id(),
          event: e.id,
          kind: "Events",
          title: "Team invitation",
          body: "Open Teams to respond to " + team.name + ".",
        });
      } else if (["accept", "decline"].includes(b.action)) {
        const u = team?.users.find(
          (u) => u.id === m.id && u.status === "Invited",
        );
        assert(u);
        if (b.action === "accept")
          assert(
            !joined() &&
              team.users.filter((x) => x.status === "Joined").length < e.max,
            "Already joined or team full.",
          );
        u.status = b.action === "accept" ? "Joined" : "Declined";
      } else {
        assert(b.action === "update" && team?.owner === m.id);
        team.link = link(b.link);
        team.project = text(b.project, 180);
      }
      break;
    }
    default:
      throw new Validation("Unknown action.");
  }
  audit(d, m, op, b.id || "");
  return result;
}
export function demo() {
  const d = fresh("KIT Coimbatore");
  d.demo = true;
  for (const [department, name] of [
    ["AI & Data Science", "Year 2 · Section A"],
    ["AI & Data Science", "Year 2 · Section B"],
    ["Computer Science", "Year 1 · Section A"],
  ])
    d.classes.push({
      id: id(),
      department,
      name,
      term: "2026–27",
      programme: "B.Tech",
    });
  const names = [
    "Priya S",
    "Arjun K",
    "Meera S",
    "Kavitha R",
    "Arun V",
    "Sanjay K",
    "Campus Admin",
    "Hari P",
    "Isha M",
    "Kavin V",
    "Nila P",
  ];
  for (let i = 0; i < 23; i++) {
    const role = roles[i] || "Student",
      classId = d.classes[i < 11 ? 0 : i < 17 ? 1 : 2].id;
    const m = {
      id: id(),
      role,
      classId: i < 3 || i >= 7 ? classId : "",
      name: names[i] || "Learner " + (i - 10),
      roll: i < 2 || i > 6 ? "DS" + (120 + i) : "",
      account: id(),
      email: "person" + i + "@example.invalid",
      active: true,
      departments:
        role === "Dean"
          ? ["AI & Data Science", "Computer Science"]
          : ["AI & Data Science"],
      prefs: {},
      skills: "React, Python, SQL",
      interests: "Data science, web development",
      bio: i % 5 !== 3 ? "Learning through small projects." : "",
      at: now(),
    };
    d.members.push(m);
    if (student(m)) {
      if (i % 4 !== 3)
        d.items.push({
          id: id(),
          member: m.id,
          kind: "Account",
          name: "CodeChef",
          detail: "learner_" + i,
          at: now(),
        });
      d.items.push({
        id: id(),
        member: m.id,
        kind: "Project",
        name: "Portfolio website",
        tags: "React · TypeScript",
        progress: 68,
        at: now(),
      });
    }
  }
  const mentor = {
    ...d.members[2],
    id: id(),
    account: id(),
    name: "Dinesh R",
    email: "mentor@example.invalid",
    prefs: {},
  };
  d.members.splice(11, 0, mentor);
  d.classes[0].staff = { adviser: d.members[2].id, mentor: mentor.id };
  const [a, cr, te] = d.members;
  for (const o of [
    { kind: "Account", name: "HackerRank", detail: "learner_priya" },
    {
      kind: "Project",
      name: "Campus navigator",
      tags: "Python · Graphs",
      progress: 100,
    },
    {
      kind: "Project",
      name: "Study tracker",
      tags: "JavaScript · Supabase",
      progress: 42,
    },
    {
      kind: "Goal",
      name: "Complete 15 practice problems",
      progress: 40,
      tags: "Arrays",
    },
    {
      kind: "Practice",
      name: "Two-pointer search",
      progress: 40,
      tags: "Arrays",
      detail: "Check the bounds on empty inputs.",
    },
  ])
    d.items.push({ id: id(), member: a.id, at: now(), ...o });
  const days = 86400000;
  [
    "Campus Code Sprint",
    "Build for Campus",
    "SQL workshop",
    "Python lab assessment",
  ].forEach((title, i) => {
    const starts = now() + [2, 5, 8, -1][i] * days;
    let e = {
      id: id(),
      title,
      platform: ["CodeChef", "Devfolio", "HackerRank", "LeetCode"][i],
      type: ["Coding contest", "Hackathon", "Workshop", "Assessment"][i],
      tags: [
        "Arrays, Python",
        "React, Web development",
        "SQL, Data science",
        "Python",
      ][i],
      audience: [a.classId],
      organizer: te.name,
      author: te.id,
      venue: i === 1 ? "Innovation lab" : "Lab C204",
      draft: false,
      rev: 1,
      body: [
        "Solve three programming problems and discuss your approaches.",
        "Form a team to design a useful campus tool.",
        "Practice joins, grouping and window functions.",
        "Submit your assessed lab work for teacher review.",
      ][i],
      starts,
      ends: starts + 7200000,
      deadline: starts - 14400000,
      max: i === 1 ? 4 : 1,
      changes: [],
      responses: [],
    };
    d.events.push(e);
    if (!i)
      for (const [j, m] of [
        a,
        d.members[7],
        d.members[8],
        d.members[9],
        d.members[10],
      ].entries())
        Object.assign(newResponse(e, m), {
          status: j < 3 ? "Interested" : "Registered",
          remind: j < 2,
        });
    if (i === 3)
      Object.assign(newResponse(e, d.members[7]), {
        review: "Pending",
        status: "Registered",
        version: 1,
        link: "https://example.org/",
        result: "Finished both exercises.",
      });
  });
  [
    "Project review on Friday",
    "Library hours extended",
    "Mentor meetings",
  ].forEach((title, i) => {
    for (const m of d.members.filter(student))
      addNotice(d, m, {
        key: id(),
        title,
        body: [
          "Bring a working prototype for the review.",
          "The library is open until 7 PM this week.",
          "Book a meeting with your assigned teacher.",
        ][i],
        sender: ["Meera S", "Campus office", "AI & Data Science"][i],
        kind: "Class",
        at: now() - [720000, 86400000, 3 * 86400000][i],
        read: !!i,
      });
  });
  tick(d);
  return d;
}
