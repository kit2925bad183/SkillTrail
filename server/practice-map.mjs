import { assert, text, id, audit } from "./campus.mjs";
import { learners, scopes } from "./kit.mjs";
import { kitDay } from "./streaks.mjs";
import { problemPage, levels } from "./problem-page.mjs";

function details(input) {
  const page = problemPage(input?.url);
  assert(page, "Use a supported HTTPS problem page. Check the question link.");
  assert(levels.includes(input.level), "Choose a difficulty.");
  return {
    ...page,
    title: text(input.title, 100),
    topic: text(input.topic, 50),
    level: input.level,
    sheet: text(input.sheet, 50),
  };
}

export function changePractice(d, m, b, now) {
  const today = kitDay(now);
  if (b.op === "classSheet") {
    const group = d.classes.find((c) => c.id === b.classId);
    assert(["Administrator", "Teacher"].includes(m.role) && scopes(m, group));
    const sheets = group.sheets || [];
    if (b.remove) {
      assert(
        sheets.some((s) => s.id === b.remove),
        "This sheet has already changed.",
      );
      group.sheets = sheets.filter((s) => s.id !== b.remove);
      audit(d, m, "Removed practice sheet", group.id);
      return;
    }
    assert(sheets.length < 8, "Remove an old sheet before publishing another.");
    const name = text(b.name, 50);
    assert(
      !sheets.some((s) => s.name.toLowerCase() === name.toLowerCase()),
      "Choose a different sheet name.",
    );
    assert(
      Array.isArray(b.questions) &&
        b.questions.length > 0 &&
        b.questions.length <= 60,
      "Select 1 to 60 questions.",
    );
    const questions = b.questions.map((x) => details({ ...x, sheet: name }));
    assert(
      new Set(questions.map((x) => x.url)).size === questions.length,
      "Remove duplicate links first.",
    );
    group.sheets = [...sheets, { id: id(), name, questions, at: now }];
    audit(d, m, "Published practice sheet", group.id);
    return;
  }
  assert(learners(m));
  if (b.op === "weeklyTarget") {
    assert(
      Number.isInteger(b.goal) && b.goal >= 1 && b.goal <= 7,
      "Choose 1 to 7 days.",
    );
    m.weeklyTarget = b.goal;
    return;
  }
  const rows = m.notebook || [];
  if (b.op === "forgetProblem") {
    assert(
      rows.some((q) => q.id === b.id && q.version === b.version),
      "Reload to see your latest changes.",
    );
    m.notebook = rows
      .filter((q) => q.id !== b.id)
      .map((q) =>
        q.related === b.id ? { ...q, related: "", version: q.version + 1 } : q,
      );
    return;
  }
  if (b.op === "importProblems") {
    assert(
      Array.isArray(b.questions) &&
        b.questions.length > 0 &&
        b.questions.length <= 60,
      "Import 1 to 60 questions.",
    );
    const existing = new Set(rows.map((q) => q.url));
    const additions = [];
    for (const input of b.questions) {
      const q = details(input);
      if (existing.has(q.url)) continue;
      existing.add(q.url);
      additions.push({ ...q, id: id(), version: 1, at: now, state: "To do" });
    }
    assert(additions.length, "All these questions are already saved.");
    assert(
      rows.length + additions.length <= 300,
      "Your workspace holds up to 300 questions.",
    );
    m.notebook = [...rows, ...additions];
    return {
      message:
        additions.length +
        (additions.length === 1 ? " question" : " questions") +
        " saved. Duplicate links were skipped.",
    };
  }
  assert(b.op === "saveProblem");
  const q = details(b);
  const old = rows.find((x) => x.url === q.url);
  assert(
    !old ? !b.id : old.id === b.id && old.version === b.version,
    "This question is already saved or has changed. Reopen it to edit.",
  );
  assert(old || rows.length < 300, "Your workspace holds up to 300 questions.");
  assert(
    ["To do", "Trying", "Solved"].includes(b.state),
    "Choose a question status.",
  );
  const review = b.review || 0;
  assert(
    !review ||
      (Number.isInteger(review) &&
        review > 0 &&
        review <= today + 730 &&
        (old?.lastReview !== today || review > today)),
    "Check the revision date.",
  );
  const related = b.related ? rows.find((r) => r.id === b.related) : null;
  assert(
    !b.related || (related && related !== old),
    "Choose another saved question.",
  );
  const solved = b.state === "Solved";
  const entry = {
    ...q,
    id: old?.id || id(),
    version: (old?.version || 0) + 1,
    at: now,
    state: b.state,
    star: b.star === true,
    note: text(b.note, 1200, false),
    tags: text(b.tags, 100, false),
    related: related?.id || "",
    review,
    solved: solved ? old?.solved || today : 0,
    reviews: old?.reviews || 0,
    lastReview: old?.lastReview || 0,
    reviewDays: old?.reviewDays || [],
  };
  if (b.revise === true) {
    assert(
      old?.review && old.review <= today && old.lastReview !== today,
      "This review is not due today.",
    );
    entry.review = today + [3, 7, 14, 30][Math.min(entry.reviews, 3)];
    entry.lastReview = today;
    entry.reviewDays = [
      ...entry.reviewDays.filter((n) => n > today - 365),
      today,
    ];
    entry.reviews++;
  }
  m.notebook = [entry, ...rows.filter((r) => r !== old)];
}
