import { scopes, watchStandings } from "./kit.mjs";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { assert, text, addNotice, audit } from "./campus.mjs";
const levels = ["Easy", "Medium", "Hard"];
const courses = ["java", "python", "c", "cpp", "dsa"].map((id, i) => {
  const questions = JSON.parse(
    readFileSync(
      new URL("./questions/" + id + ".json", import.meta.url),
      "utf8",
    ),
  );
  const sizes = Object.fromEntries(
    levels.map((l) => [l, questions.filter((q) => q.level === l).length]),
  );
  return {
    id,
    name: ["Java", "Python", "C", "C++", "DSA in Java"][i],
    questions,
    sizes,
  };
});
const byId = new Map(courses.flatMap((c) => c.questions.map((q) => [q.id, q])));
function stats(l, course) {
  const answers = l?.answers || {};
  let solved = 0,
    tried = 0,
    missed = 0,
    total = 0,
    correct = 0,
    starred = 0;
  const byLevel = { Easy: 0, Medium: 0, Hard: 0 };
  if (l)
    for (const id of Object.keys(answers)) {
      if (!id.startsWith(course.id + "-")) continue;
      const q = byId.get(id);
      if (!q) continue;
      const a = answers[q.id];
      if (a) {
        tried++;
        total += a.tries;
        correct += a.correct;
        if (a.correct) {
          solved++;
          byLevel[q.level]++;
        }
        if (!a.last) missed++;
      }
    }
  if (l?.stars)
    for (const [id, yes] of Object.entries(l.stars))
      if (yes && id.startsWith(course.id + "-")) starred++;
  return { solved, tried, missed, total, correct, byLevel, starred };
}
function pack(run, l) {
  if (!run) return null;
  const { ids, results, ...rest } = run;
  const info = {
    ...rest,
    size: ids.length,
    score: results.filter((r) => r.right).length,
    answered: results.length,
  };
  const q = byId.get(ids[run.pos]);
  if (!q)
    return {
      ...info,
      review: results.map((r, j) => {
        const q = byId.get(ids[j]);
        return {
          topic: q.topic,
          level: q.level,
          firstSolve: r.firstSolve,
          right: r.right,
          correct: q.choices[q.correct],
          selected: q.choices[r.choice],
          explanation: q.explanation,
          prompt: q.prompt,
          code: q.code,
        };
      }),
    };
  const { correct, explanation, ...shown } = q;
  return {
    ...info,
    question: shown,
    starred: !!l.stars?.[q.id],
    feedback: results[run.pos]
      ? { ...results[run.pos], correct, explanation }
      : undefined,
  };
}
const learner = (m) => ["Student", "Class Rep"].includes(m.role);
export function studioView(d, m, classes) {
  const l = d.learning?.[m.id],
    eligible = learner(m);
  const pupils = d.members.filter(
    (x) => x.active && learner(x) && classes.some((c) => c.id === x.classId),
  );
  const sets = (d.assignments || []).filter((a) =>
    classes.some((c) => c.id === a.classId),
  );
  let result = {
    courses: courses.map((c) => ({
      id: c.id,
      name: c.name,
      sizes: c.sizes,
      ...stats(l, c),
    })),
    assignments: sets.map((a) => {
      const all = pupils.filter((p) => p.classId === a.classId);
      return {
        id: a.id,
        classId: a.classId,
        course: a.course,
        level: a.level,
        due: a.due,
        count: a.ids.length,
        title: a.title,
        assignedBy: a.assignedBy,
        done: a.done[m.id],
        completed: all.filter((p) => a.done[p.id]).length,
        total: all.length,
        scores: ["Teacher", "Administrator"].includes(m.role)
          ? all.map((p) => ({
              name: p.name,
              roll: p.roll,
              score: a.done[p.id]?.score,
              at: a.done[p.id]?.at,
            }))
          : undefined,
      };
    }),
  };
  {
    result.run = pack(l?.run, l);
    result.streak = l?.streak || 0;
    result.history = l?.history?.slice(-12).reverse() || [];
  }
  if (m.role !== "Student") {
    const totals = pupils.map((p) => ({
      id: p.id,
      classId: p.classId,
      name: p.name,
      stats: courses.map((c) => stats(d.learning?.[p.id], c)),
    }));
    const combine = (rows) =>
      courses.map((c, i) => ({
        id: c.id,
        started: rows.filter((t) => t.stats[i].tried).length,
        ...Object.fromEntries(
          ["solved", "tried", "correct", "total"].map((k) => [
            k,
            rows.reduce((s, t) => s + t.stats[i][k], 0),
          ]),
        ),
      }));
    result.groups = classes.map((c) => {
      const rows = totals.filter((t) => t.classId === c.id);
      return { id: c.id, learners: rows.length, stats: combine(rows) };
    });
    if (["Teacher", "Administrator"].includes(m.role)) result.students = totals;
  }
  return result;
}
export function practice(d, m, b) {
  const course = courses.find((c) => c.id === b.course);
  if (b.op === "quizAssign") {
    assert(
      ["Teacher", "HoD", "Administrator"].includes(m.role) &&
        course &&
        d.classes.some((c) => c.id === b.classId && scopes(m, c)),
    );
    assert(
      levels.includes(b.level) &&
        [5, 10, 20].includes(b.count) &&
        Number.isSafeInteger(b.due) &&
        b.due > Date.now() &&
        b.due < 8640000000000000,
      "Choose the level, size and a future due date.",
    );
    const ids = course.questions
      .filter((q) => q.level === b.level)
      .map((q) => q.id);
    const offset =
      ((d.assignments || []).filter(
        (a) => a.course === course.id && a.level === b.level,
      ).length *
        10) %
      ids.length;
    const assignment = {
      id: randomUUID(),
      classId: b.classId,
      course: course.id,
      title: text(b.title, 95),
      assignedBy: m.name,
      level: b.level,
      ids: ids.concat(ids).slice(offset, offset + b.count),
      due: b.due,
      done: {},
    };
    (d.assignments ??= []).unshift(assignment);
    audit(d, m, "Assigned " + assignment.title);
    for (const x of d.members.filter(
      (x) => x.classId === b.classId && x.active && learner(x),
    ))
      addNotice(d, x, {
        kind: "Class",
        sender: m.name,
        key: assignment.id,
        assignment: assignment.id,
        title: assignment.title,
        body:
          "Open Quiz studio to practice " +
          course.name +
          " · " +
          b.level +
          " · " +
          b.count +
          " questions.",
        read: false,
      });
    return {};
  }

  d.learning ??= {};
  const l = (d.learning[m.id] ??= {
    answers: {},
    history: [],
    stars: {},
    streak: 0,
  });
  if (b.op === "quizStart") {
    assert(course);
    const pending =
      l.run?.task &&
      d.assignments?.find(
        (a) => a.id === l.run.task && a.classId === m.classId,
      );
    assert(
      !pending || pending.due <= Date.now() || pending.done[m.id],
      "Finish your active assignment before starting another round.",
    );
    let ids,
      level = b.level,
      task;
    if (b.task) {
      assert(learner(m));
      task = d.assignments?.find(
        (a) =>
          a.id === b.task && a.classId === m.classId && a.course === b.course,
      );
      assert(
        task && !task.done[m.id] && task.due > Date.now(),
        "This assignment is closed.",
      );
      ids = task.ids;
      level = task.level;
    } else {
      assert(
        [...levels, "Mixed", "Review", "Saved"].includes(level) &&
          [5, 10, 20, 200].includes(b.count),
        "Select a practice level and length.",
      );
      const pool = course.questions.filter(
        (q) =>
          level === "Mixed" ||
          level === q.level ||
          (level === "Saved" && l.stars[q.id]) ||
          (level === "Review" && l.answers[q.id]?.last === false),
      );
      const weight = (q) =>
        !l.answers[q.id] ? 0 : l.answers[q.id].last ? 2 : 1;
      if (level === "Mixed") {
        const groups = levels.map((level) =>
          pool.filter((q) => q.level === level),
        );
        pool.splice(
          0,
          pool.length,
          ...Array.from({ length: 70 }, (_, i) => groups.map((g) => g[i]))
            .flat()
            .filter(Boolean),
        );
      }
      ids = pool
        .sort(
          (a, b) =>
            weight(a) - weight(b) ||
            (l.answers[a.id]?.time || 0) - (l.answers[b.id]?.time || 0),
        )
        .slice(0, b.count)
        .map((q) => q.id);
    }
    assert(ids.length, "No questions in this filter yet.");
    l.run = {
      id: randomUUID(),
      ids,
      course: course.id,
      level,
      task: task?.id,
      pos: 0,
      results: [],
    };
    return {};
  }
  const run = l.run;
  assert(
    run && run.id === b.run && run.pos === b.pos && run.pos < run.ids.length,
    "This round changed. Refresh and try again.",
  );
  const q = byId.get(run.ids[run.pos]);
  const task =
    run.task &&
    d.assignments?.find((x) => x.id === run.task && x.classId === m.classId);
  if (run.task && b.op === "quizAnswer")
    assert(
      task && task.due > Date.now(),
      "This assignment has closed. Start a practice round.",
    );
  if (b.op === "quizStar") {
    l.stars[q.id] = !l.stars[q.id];
    return {};
  }
  if (b.op === "quizAnswer") {
    assert(
      Number.isInteger(b.choice) &&
        b.choice >= 0 &&
        b.choice < 4 &&
        !run.results[run.pos],
      "Choose one answer per question.",
    );
    const right = b.choice === q.correct;
    const a = (l.answers[q.id] ??= { correct: 0, tries: 0 });
    const firstSolve = right && a.correct === 0;
    const finish =
      firstSolve && learner(m) ? watchStandings(d, m.id) : undefined;
    a.time = Date.now();
    a.tries++;
    a.last = right;
    if (right) a.correct++;
    l.streak = right ? l.streak + 1 : 0;
    finish?.();
    run.results.push({ right, choice: b.choice, firstSolve });
    if (run.results.length === run.ids.length) {
      const summary = {
        at: Date.now(),
        course: run.course,
        level: run.level,
        count: run.ids.length,
        score: run.results.filter((x) => x.right).length,
      };
      l.history.push(summary);
      if (task) task.done[m.id] = summary;
    }
    return {};
  }
  assert(
    b.op === "quizNext" && run.results[run.pos],
    "Check your answer before moving on.",
  );
  run.pos++;
  return {};
}
