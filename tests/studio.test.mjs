import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { demo, act, view } from "../server/campus.mjs";
const courses = ["java", "python", "c", "cpp", "dsa"];
const banks = courses.map((id) =>
  JSON.parse(
    readFileSync(
      new URL("../server/questions/" + id + ".json", import.meta.url),
      "utf8",
    ),
  ),
);
const answers = new Map(banks.flat().map((q) => [q.id, q.correct]));
test("Five 200-question courses have distinct examples, four choices and three difficulty levels", () => {
  assert.equal(answers.size, 1000);
  for (const bank of banks) {
    assert.equal(bank.length, 200);
    assert.deepEqual(
      ["Easy", "Medium", "Hard"].map(
        (l) => bank.filter((q) => q.level === l).length,
      ),
      [70, 65, 65],
    );
    assert.equal(new Set(bank.map((q) => q.code || q.prompt)).size, 200);
    for (const q of bank) {
      assert(q.prompt && q.topic && q.explanation);
      assert.equal(q.choices.length, 4);
      assert.equal(new Set(q.choices).size, 4);
      assert(q.choices[q.correct]);
      assert(!/@[A-Z]\b/.test(q.code + q.prompt + q.explanation));
    }
  }
});
test("All 1,000 questions can be played, graded and reviewed without leaking answers before a choice", () => {
  const d = demo(),
    m = d.members[0];
  for (const course of courses) {
    act(d, m, { op: "quizStart", course, level: "Mixed", count: 200 });
    const { id: run, ids } = d.learning[m.id].run;
    assert.equal(new Set(ids).size, 200);
    const initial = view(d, m).studio.run;
    assert(
      !(
        "correct" in initial.question ||
        "explanation" in initial.question ||
        initial.ids ||
        initial.feedback
      ),
    );
    assert.throws(() => act(d, m, { op: "quizNext", pos: 0, run }));
    for (const [pos, id] of ids.entries()) {
      const b = { run, pos, op: "quizAnswer", choice: answers.get(id) };
      act(d, m, b);
      assert.throws(() => act(d, m, b));
      act(d, m, { op: "quizNext", pos, run });
    }
    let s = view(d, m).studio;
    assert.equal(s.run.score, 200);
    assert.equal(s.run.review.length, 200);
    assert.equal(s.courses.find((c) => c.id === course).solved, 200);
  }
  assert.equal(view(d, m).studio.streak, 1000);
});
test("Saved and missed questions persist and a successful retry clears the review queue", () => {
  const d = demo(),
    m = d.members[0];
  const info = () => view(d, m).studio;
  const start = (level) =>
    act(d, m, { op: "quizStart", course: "java", level, count: 5 });
  start("Easy");
  const a = info().run,
    id = a.question.id;
  act(d, m, { op: "quizStar", run: a.id, pos: 0 });
  act(d, m, {
    op: "quizAnswer",
    run: a.id,
    pos: 0,
    choice: (answers.get(id) + 1) % 4,
  });
  assert.equal(info().run.feedback.right, false);
  assert.equal(info().run.feedback.correct, answers.get(id));
  assert.equal(view(structuredClone(d), m).studio.run.feedback.right, false);
  start("Saved");
  assert.equal(info().run.question.id, id);
  start("Review");
  assert.equal(info().run.question.id, id);
  const run = info().run.id;
  act(d, m, { op: "quizAnswer", run, pos: 0, choice: answers.get(id) });
  assert.equal(info().courses[0].missed, 0);
  assert.equal(info().courses[0].total, 2);
  assert.throws(() => start("Review"));
});
test("Admins and assigned teaching staff can assign. Results respect scope and assignments close after one round or the deadline", () => {
  const d = demo(),
    [learner, rep, teacher, hod, dean, principal, owner] = d.members;
  const plan = {
    op: "quizAssign",
    classId: learner.classId,
    title: "Weekly test",
    course: "java",
    level: "Hard",
    count: 5,
    due: Date.now() + 360000,
  };
  for (const m of [teacher, hod]) {
    const copy = structuredClone(d);
    act(copy, m, plan);
    assert.throws(() =>
      act(copy, m, { ...plan, classId: copy.classes.at(-1).id }),
    );
  }
  for (const m of [learner, rep, dean, principal]) {
    assert.throws(() => act(d, m, plan));
    assert.throws(() =>
      act(d, m, {
        op: "invite",
        role: "Student",
        email: "a@example.invalid",
        name: "A",
        classId: learner.classId,
      }),
    );
    assert.throws(() =>
      act(d, m, {
        op: "import",
        classId: learner.classId,
        rows: [{ name: "B", email: "b@example.invalid", roll: "023" }],
        expected: 1,
      }),
    );
  }
  act(d, owner, plan);
  const task = d.assignments[0].id;
  const start = { op: "quizStart", task, course: "java" };
  assert.throws(() => act(d, d.members.at(-1), start));
  act(d, learner, start);
  assert.throws(() => act(d, learner, start));
  const { id: run, ids } = d.learning[learner.id].run;
  for (const [pos, id] of ids.entries()) {
    act(d, learner, { op: "quizAnswer", run, pos, choice: answers.get(id) });
    act(d, learner, { op: "quizNext", run, pos });
  }
  assert.throws(() => act(d, learner, start));
  for (const m of [learner, rep, hod, dean, principal]) {
    const s = view(d, m).studio;
    assert(!s.students && !s.assignments[0].scores && !s.assignments[0].ids);
  }
  for (const m of [teacher, owner]) {
    const a = view(d, m).studio.assignments[0];
    assert.equal(a.completed, 1);
    assert.equal(a.scores.find((p) => p.name === learner.name).score, 5);
  }
  d.assignments[0].due = Date.now() - 1;
  assert.throws(() => act(d, rep, start));
});
