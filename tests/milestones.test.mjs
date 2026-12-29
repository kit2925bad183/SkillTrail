import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { act, demo, view, tick } from "../server/campus.mjs";
import { rankings } from "../server/kit.mjs";
import { rankChange, lessonMoment, roundMoment } from "../src/milestones.ts";
import { catalog } from "../server/library.mjs";

const java = JSON.parse(
  readFileSync(
    new URL("../server/questions/java.json", import.meta.url),
    "utf8",
  ),
);
function play(d, m, { star = false, level = "Easy", right = true } = {}) {
  act(d, m, { op: "quizStart", level, count: 5, course: "java" });
  const { id: run, ids } = d.learning[m.id].run;
  const q = java.find((x) => x.id === ids[0]);
  if (star) act(d, m, { op: "quizStar", run, pos: 0 });
  act(d, m, {
    op: "quizAnswer",
    pos: 0,
    run,
    choice: right ? q.correct : (q.correct + 1) % 4,
  });
  return view(d, m).studio.run.feedback;
}
function order(d, m) {
  return rankings(d, m).list.findIndex((r) => r.me) + 1;
}
test("First solve records an actual college climb and a class-only setback without leaking another learner's history", () => {
  const d = demo(),
    [student, rep, teacher] = d.members;
  const prior = order(d, student),
    classBefore = order(d, rep);
  assert(!rankings(d, student).movement);
  assert.equal(play(d, student, { star: true }).firstSolve, true);
  const after = rankings(d, student);
  assert.equal(order(d, student), 1);
  assert.equal(after.movement.from, prior);
  assert.equal(after.movement.to, 1);
  assert.equal(
    rankChange(after.movement).label,
    "Up " + (prior - 1) + " places",
  );
  const repChange = rankings(d, rep).movement;
  assert.equal(repChange.from, classBefore);
  assert.equal(repChange.to, classBefore + 1);
  assert.equal(rankChange(repChange).label, "Down 1 place");
  assert(!rankings(d, teacher).movement);
  assert(!after.list.some((row) => row.movement || row.id));
  const restored = JSON.parse(JSON.stringify(d));
  assert.deepEqual(
    rankings(restored, restored.members[0]).movement,
    after.movement,
  );
  const old = structuredClone(d.rankMoves);
  assert.equal(play(d, student, { level: "Saved" }).firstSolve, false);
  assert.deepEqual(d.rankMoves, old);
  const run = d.learning[student.id].run;
  act(d, student, { op: "quizNext", run: run.id, pos: 0 });
  const s = view(d, student).studio;
  assert.equal(roundMoment(s.run, s.courses[0]).points, 0);
  assert.equal(rankings(d, student).list.find((x) => x.me).points, 1);
});
test("Unrelated classes, missed answers, lessons and unchanged standings cannot invent a rank move", () => {
  const d = demo(),
    [student, rep] = d.members;
  const outside = d.members.find(
    (m) => m.role === "Student" && m.classId !== rep.classId,
  );
  play(d, student, { right: false });
  const l = catalog[0].lessons[0];
  act(d, student, { op: "lesson", id: l.id, answer: l.answer });
  assert(!d.rankMoves);
  play(d, outside);
  assert(!rankings(d, rep).movement);
  assert(!rankChange({ from: 1, to: 1, at: Date.now() }));
  assert(!rankChange({ from: 0, to: 2, at: Date.now() }));
  assert(!rankChange());
});
test("Attendance and its correction reverse the movement, and failed writes leave it untouched", () => {
  const d = demo(),
    [student, rep, teacher] = d.members;
  const event = d.events[0],
    before = order(d, student);
  event.starts = Date.now() - 700000;
  event.ends = Date.now() - 60000;
  event.deadline = event.starts;
  tick(d);
  const update = (mark) => {
    const current = view(d, teacher)
      .events.find((e) => e.id === event.id)
      .attendance.find((x) => x.member === student.id);
    return {
      op: "attendance",
      id: event.id,
      classId: current.classId,
      rows: [{ ...current, mark, solved: 0 }],
    };
  };
  const save = update("Attended");
  act(d, teacher, save);
  assert.equal(rankings(d, student).movement.to, 1);
  const snapshot = structuredClone(d.rankMoves);
  assert.throws(() => act(d, teacher, save));
  assert.deepEqual(d.rankMoves, snapshot);
  act(d, teacher, update("Not attended"));
  assert.equal(rankings(d, student).movement.to, before);
  assert.equal(rankings(d, student).movement.from, 1);
  assert.equal(rankChange(rankings(d, rep).movement).label, "Up 1 place");
});
test("Rank movements clear on scope changes and account removal", () => {
  const d = demo(),
    [student, rep, , , , , admin] = d.members;
  play(d, student);
  assert(rankings(d, rep).movement);
  act(d, admin, { op: "transfer", id: rep.id, classId: d.classes[1].id });
  assert(!rankings(d, rep).movement && !d.rankMoves[rep.id]);
  act(d, admin, {
    op: "deleteAccount",
    id: student.id,
    confirmEmail: student.email,
    memberIds: [student.id],
  });
  assert(!d.rankMoves[student.id]);
});
test("Different lesson and course milestones use different feedback", () => {
  const msgs = [1, 2, 3].map((count) => lessonMoment("Java", count, 3, false));
  assert.equal(new Set(msgs.map((m) => m.tone)).size, 3);
  assert.match(msgs[2].title, /Java course complete/);
  assert.match(lessonMoment("Java", 3, 3, true).title, /Every course/);
});
test("Quiz results distinguish levels, all 200 solves, assignment, mixed scores, and older rounds", () => {
  const course = {
    name: "Java",
    solved: 70,
    sizes: { Easy: 70, Medium: 65, Hard: 65 },
    byLevel: { Easy: 70, Medium: 0, Hard: 0 },
  };
  const round = {
    size: 5,
    score: 5,
    review: Array.from({ length: 5 }, () => ({
      firstSolve: true,
      level: "Easy",
    })),
  };
  const win = roundMoment(round, course);
  assert.equal(win.title, "Easy complete!");
  assert.equal(win.points, 5);
  const all = roundMoment(round, {
    ...course,
    solved: 200,
    byLevel: course.sizes,
  });
  assert.match(all.detail, /200 questions/);
  const review = roundMoment(
    {
      ...round,
      task: "x",
      review: round.review.map((a) => ({ ...a, firstSolve: false })),
    },
    course,
  );
  assert.equal(review.title, "Perfect round!");
  assert.equal(review.points, 0);
  assert.equal(review.round, "Class assignment");
  const older = (score) =>
    roundMoment({ ...round, review: Array(5).fill({}), score }, course);
  assert.equal(older(5).points, undefined);
  assert.match(older(4).detail, /one answer/);
  assert.equal(new Set([0, 2, 3, 4, 5].map((n) => older(n).title)).size, 5);
});
