import { kitDay } from "./streaks.mjs";
import { practice } from "./studio.mjs";
import { consent } from "./whatsapp.mjs";
import { id, key, demo, tick } from "./campus.mjs";
export function sampleCampus(tour = false) {
  const d = demo(),
    now = Date.now();
  if (tour) {
    const [c, other] = d.classes;
    c.name = "AIDS-A";
    other.name = "AIDS-B";
    c.department = other.department = "AIDS";
    for (const m of d.members)
      m.departments = m.departments.map((x) =>
        x === "AI & Data Science" ? "AIDS" : x,
      );
    const students = d.members.filter(
      (m) => ["Student", "Class Rep"].includes(m.role) && m.classId === c.id,
    );
    for (let i = students.length + 1; i <= 62; i++) {
      d.members.push({
        ...structuredClone(students[0]),
        id: id(),
        account: id(),
        name: "Sample student " + i,
        roll: "DEMO" + String(i).padStart(3, "0"),
        email: "sample" + i + "@example.invalid",
        bio: "",
        skills: "",
        interests: "",
      });
    }
    // Reserved example numbers and no external links in preview mode.
    [d.members[0], d.members[1], d.members[2], d.members[11]].forEach(
      (x, i) => {
        x.phone = "+1202555010" + i;
        consent(x, true, i === 0, now);
      },
    );
    const upcoming = d.events[0];
    upcoming.starts = now + 25 * 60000;
    upcoming.ends = upcoming.starts + 2 * 3600000;
    upcoming.deadline = now + 18 * 60000;
    // Include all students in the original completed classroom example.
    for (const e of d.events) delete e.frozen;
  }
  // Streak examples exist only on this fictional campus.
  const first = d.members[0],
    today = kitDay(now);
  const days = (offsets) => offsets.map((n) => today - n);
  first.practiceDays = days([7, 6, 5, 4, 3, 2, 1, 0]);
  d.items.find(
    (i) => i.member === first.id && i.name === "CodeChef",
  ).practiceDays = days([10, 9, 8, 7, 6, 3, 2, 1]);
  d.items.push(
    {
      id: id(),
      kind: "Account",
      name: "Codeforces",
      member: first.id,
      detail: "sample_learner",
      at: now,
      practiceDays: days([10, 7, 5, 4, 3, 2, 1, 0]),
      sync: { at: now, solved: 18, window: 23, tracked: true },
      historyAt: now,
      rounds: [
        {
          id: "sample-a",
          at: now - 5 * 86400000,
          title: "Sample Div. 3 round",
          rank: 831,
          rating: 1372,
          delta: 48,
          solved: 4,
        },
        {
          id: "sample-b",
          at: now - 12 * 86400000,
          title: "Sample Educational Round",
          rank: 1205,
          rating: 1324,
          delta: 15,
          solved: 3,
        },
      ],
    },
    {
      id: id(),
      kind: "Account",
      name: "LeetCode",
      member: first.id,
      detail: "sample_learner",
      at: now,
      practiceDays: days([9, 8, 7, 3, 1, 0]),
      entries: [
        {
          id: id(),
          at: now - 9 * 86400000,
          title: "Sample Weekly Contest",
          rank: 1502,
          solved: 2,
        },
      ],
    },
  );
  // Show example progress only in the isolated, non-delivering preview.
  const pupils = d.members.filter((m) =>
    ["Student", "Class Rep"].includes(m.role),
  );
  d.learning = {};
  pupils.forEach((p, i) => {
    const answers = {};
    for (let k = 1; k <= 12 + ((i * 29 + 36) % 81); k++)
      answers["java-" + String(k).padStart(3, "0")] = {
        tries: 1,
        correct: 1,
        last: true,
        time: now - k * 100000,
      };
    d.learning[p.id] = { answers, stars: {}, streak: 0, history: [] };
  });
  for (let n = 0; n < 3; n++) {
    const starts = now - (n + 2) * 86400000;
    d.events.push({
      ...d.events[0],
      id: key(),
      title: ["Algorithm Friday", "Array Challenge", "KIT Code League"][n],
      starts,
      deadline: starts - 3600000,
      ends: starts + 3600000,
      audience: d.classes.map((c) => c.id),
      responses: pupils
        .filter((p, i) => i === 0 || (i + n) % 4 !== 2)
        .map((p, i) => ({
          member: p.id,
          status: "Registered",
          review: "Verified",
          result: "Practice contest",
          history: [],
          version: 1,
          solved: 1 + ((i + n + 2) % 6),
        })),
    });
  }
  if (tour)
    practice(d, d.members[2], {
      op: "quizAssign",
      course: "java",
      classId: d.classes[0].id,
      title: "Java foundations",
      level: "Easy",
      count: 5,
      due: now + 7 * 86400000,
    });
  tick(d);
  return d;
}
