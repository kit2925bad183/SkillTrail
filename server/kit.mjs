import { assert, text, key, roles } from "./campus.mjs";
export const collegeName = "KALAIGNARKARUNANIDHI INSTITUTE OF TECHNOLOGY - CBE";
export const grants = {
  Administrator: [
    "Student",
    "Class Rep",
    "Teacher",
    "HoD",
    "Dean",
    "Principal",
    "Administrator",
  ],
  Principal: ["Dean", "HoD"],
  Dean: ["HoD", "Teacher"],
  HoD: ["Teacher", "Student", "Class Rep"],
  Teacher: ["Student", "Class Rep"],
};
export const learners = (m) => m.role === "Student" || m.role === "Class Rep";
export const scopes = (m, c) =>
  !!c &&
  (["Administrator", "Principal", "Dean"].includes(m.role) ||
    (m.role === "HoD"
      ? m.departments.includes(c.department)
      : m.role === "Teacher" && c.staff
        ? [c.staff.adviser, c.staff.mentor].includes(m.id)
        : m.classId === c.id));
export function teachingDept(d, m) {
  return (
    m.departments?.[0] ||
    d.classes.find((c) => c.id === m.classId)?.department ||
    ""
  );
}
export function departments(d) {
  return [
    ...new Set([
      ...(d.departments || []),
      ...d.classes.map((c) => c.department),
      ...d.members
        .filter((x) => x.role === "HoD" || x.role === "Teacher")
        .flatMap((x) => x.departments),
    ]),
  ].filter(Boolean);
}
export function phone(raw) {
  const n = String(raw || "").replace(/[\s()-]/g, "");
  if (!n) return "";
  if (/^[6-9]\d{9}$/.test(n)) return "+91" + n;
  assert(
    /^\+[1-9]\d{7,14}$/.test(n),
    "Use a mobile number with country code, such as +91 followed by ten digits.",
  );
  return n;
}
export function canInvite(d, m, b) {
  const role = text(b.role);
  assert(grants[m.role]?.includes(role), "You cannot create that role.");
  if (learners({ role })) {
    assert(
      scopes(
        m,
        d.classes.find((c) => c.id === b.classId),
      ),
      "Select a class you manage.",
    );
  }
  if (role === "Teacher") {
    const c = d.classes.find((c) => c.id === b.classId);
    const dept = c?.department || text(b.department, 75);
    assert(
      (!b.classId || c) &&
        departments(d).includes(dept) &&
        (m.role !== "HoD" || m.departments.includes(dept)),
      "Choose a department you manage.",
    );
  }
  if (role === "HoD")
    assert(
      !String(b.department).includes(",") && text(b.department, 75),
      "Select one department.",
    );
}
export function canCreateClass(m, dept, d) {
  return (
    m.role === "Administrator" ||
    (m.role === "HoD" && m.departments.includes(dept)) ||
    (m.role === "Teacher" && teachingDept(d, m) === dept)
  );
}
export function staffFor(d, c) {
  if (c.staff) return c.staff;
  const people = d.members.filter(
    (x) => x.role === "Teacher" && x.classId === c.id,
  );
  return { adviser: people[0]?.id || "", mentor: people[1]?.id || "" };
}
export function setStaff(d, m, c, b, creating = false) {
  assert(canCreateClass(m, c.department, d) && (creating || scopes(m, c)));
  const staff = { adviser: b.adviser || "", mentor: b.mentor || "" };
  if (m.role === "Teacher")
    assert(
      staff.adviser === m.id || staff.mentor === m.id,
      "Select yourself as adviser or mentor.",
    );
  const pair = [staff.adviser, staff.mentor]
    .filter(Boolean)
    .map((id) =>
      d.members.find(
        (x) =>
          x.id === id &&
          x.active &&
          x.role === "Teacher" &&
          teachingDept(d, x) === c.department,
      ),
    );
  assert(
    pair.every(Boolean) &&
      new Set(pair.map((x) => x.email)).size === pair.length,
    "Choose two different teachers from this department.",
  );
  assert(pair.length === 2, "Choose both the class adviser and mentor.");
  c.staff = staff;
}
export function staffing(d, m) {
  const assign = grants[m.role] || [];
  const all = ["Administrator", "Dean", "Principal"].includes(m.role);
  const units = departments(d).filter(
    (dept) => all || canCreateClass(m, dept, d),
  );
  const faculty = d.members
    .filter(
      (t) =>
        t.role === "Teacher" && t.active && units.includes(teachingDept(d, t)),
    )
    .map((t) => ({
      id: t.id,
      name: t.name,
      department: teachingDept(d, t),
      pending: !t.account,
    }));
  return {
    assign,
    units,
    faculty,
    canCreate: ["Administrator", "HoD", "Teacher"].includes(m.role),
  };
}
export function portals(d) {
  return (d.portals ??= Object.fromEntries(roles.map((r) => [r, key()])));
}
export function roleFor(d, token) {
  if (!token) return "Student";
  const r = Object.keys(portals(d)).find((r) => d.portals[r] === token);
  assert(
    r,
    "This sign-in link is invalid. Ask your administrator for your current link.",
  );
  return r;
}
function byStanding(a, b) {
  return (
    b.points - a.points ||
    b.attended - a.attended ||
    a.name.localeCompare(b.name)
  );
}
function standings(d, m) {
  const byId = new Map(d.classes.map((c) => [c.id, c]));
  const self = byId.get(m?.classId);
  const students = d.members.filter(
    (x) =>
      x.active &&
      x.account &&
      learners(x) &&
      byId.has(x.classId) &&
      (!m || m.role === "Student" || scopes(m, byId.get(x.classId))),
  );
  const rows = new Map(
    students.map((x) => {
      const c = byId.get(x.classId);
      const solved = Object.values(d.learning?.[x.id]?.answers || {}).filter(
        (a) => a.correct,
      ).length;
      return [
        x.id,
        {
          name: x.name,
          me: x.id === m?.id,
          section: c.name,
          dept: c.department,
          classId: c.id,
          attended: 0,
          registered: 0,
          problems: 0,
          solved,
          platforms: 0,
          points: 0,
        },
      ];
    }),
  );
  for (const e of d.events) {
    if (
      e.draft ||
      e.cancelled ||
      !["Coding contest", "Hackathon", "Project competition"].includes(e.type)
    )
      continue;
    for (const r of e.responses) {
      const row = rows.get(r.member);
      if (!row) continue;
      if (r.status === "Registered") row.registered++;
      if (r.review === "Verified") {
        row.attended++;
        row.problems += r.solved || 0;
      }
    }
  }
  if (m)
    for (const i of d.items)
      if (i.kind === "Account" && rows.has(i.member))
        rows.get(i.member).platforms++;
  const list = Array.from(rows.values());
  for (const row of list)
    row.points = row.attended * 20 + row.problems * 5 + row.solved;
  list.sort(byStanding);
  return { list, rows, self, students };
}

// Keep internal identifiers out of the public standings. The class order is
// the same stable ordering as the college list restricted to that class.
function positions({ list, rows, students }) {
  const ordinal = new Map(),
    seen = new Map();
  list.forEach((row, i) => {
    const withinClass = (seen.get(row.classId) || 0) + 1;
    seen.set(row.classId, withinClass);
    ordinal.set(row, { college: i + 1, withinClass });
  });
  const snapshot = new Map();
  for (const x of students) {
    const place = ordinal.get(rows.get(x.id));
    const rep = x.role === "Class Rep";
    snapshot.set(x.id, {
      scope: rep ? x.classId : "college",
      place: rep ? place.withinClass : place.college,
    });
  }
  return snapshot;
}

// Called only around writes that can change the board. Each learner has at
// most one movement, so reads, repeats and idle refreshes generate no history.
export function watchStandings(d, firstSolveBy) {
  const board = standings(d);
  const before = positions(board);
  return () => {
    // A new quiz solve changes exactly one point. Reuse the private rows to
    // avoid recounting every student's answers and events for a second time.
    // Start in membership order so exact ties stay stable.
    const scorer = board.rows.get(firstSolveBy);
    if (scorer) {
      scorer.points++;
      board.list = Array.from(board.rows.values()).sort(byStanding);
    }
    const after = positions(scorer ? board : standings(d));
    const now = Date.now();
    for (const [id, previous] of before) {
      const current = after.get(id);
      if (!current || previous.scope !== current.scope) {
        if (d.rankMoves) delete d.rankMoves[id];
      } else if (current.place !== previous.place) {
        (d.rankMoves ??= {})[id] = {
          from: previous.place,
          to: current.place,
          scope: current.scope,
          at: now,
        };
      }
    }
  };
}

export function rankings(d, m) {
  const { list, self } = standings(d, m);
  const move = learners(m) && d.rankMoves?.[m.id];
  const scope = m.role === "Class Rep" ? m.classId : "college";
  return {
    list,
    ...(move && move.scope === scope && list[move.to - 1]?.me
      ? { movement: { from: move.from, to: move.to, at: move.at } }
      : {}),
    dept: self?.department,
    scopes:
      m.role === "Class Rep" || m.role === "Teacher"
        ? ["Class"]
        : m.role === "HoD"
          ? ["Class", "Department"]
          : ["Class", "Department", "College"],
  };
}
export function contestAlerts(d, e, t, notice) {
  if (
    !["Coding contest", "Hackathon", "Project competition"].includes(e.type) ||
    t >= e.starts
  )
    return;
  const registration =
    t < e.deadline &&
    e.deadline <= e.starts - 1800000 &&
    e.deadline - t <= 1800000;
  const starting = e.starts - t <= 1800000;
  if (!registration && !starting) return;
  const responses = new Map(e.responses.map((r) => [r.member, r]));
  const start = new Date(e.starts).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  const audience = d.classes.filter((c) => e.audience.includes(c.id));
  for (const p of d.members) {
    const staff = p.role === "Teacher";
    if (
      !p.active ||
      !p.account ||
      (!learners(p) && !staff) ||
      !audience.some((c) => scopes(p, c))
    )
      continue;
    const response = responses.get(p.id);
    if (
      response?.status === "Declined" ||
      (registration && response?.status === "Registered")
    )
      continue;
    const registered = response?.status === "Registered";
    const action = staff
      ? "Please remind your students to " +
        (t < e.deadline ? "register and attend." : "attend.")
      : registered
        ? "You are registered. Join on time."
        : t < e.deadline
          ? "Register now and join on time."
          : "Registration has closed. Join if already registered.";
    notice(d, p, {
      key:
        "contest-" +
        e.id +
        "-" +
        e.rev +
        "-" +
        (starting ? "start" : "register"),
      kind: "Reminders",
      event: e.id,
      automatic: true,
      revision: e.rev,
      deadline: starting ? e.starts : e.deadline,
      title: registration
        ? "Registration closing · " + e.title
        : "Starting soon · " + e.title,
      body: e.title + " begins at " + start + " IST. " + action,
    });
  }
}
