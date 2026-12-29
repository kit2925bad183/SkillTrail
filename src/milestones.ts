export const colours = ["mint", "iris", "blue", "rose", "amber"] as const;

type Answer = { firstSolve?: boolean; level?: string };
type Progress = {
  solved: number;
  name: string;
  sizes: Record<string, number>;
  byLevel: Record<string, number>;
};
type Round = { score: number; size: number; review: Answer[]; task?: string };

export function rankChange(move?: { from: number; to: number; at: number }) {
  if (
    !move ||
    ![move.from, move.to].every((p) => Number.isSafeInteger(p) && p > 0) ||
    move.from === move.to ||
    !Number.isFinite(move.at)
  )
    return;
  const count = Math.abs(move.from - move.to);
  const up = move.from > move.to;
  return {
    up,
    label:
      (up ? "Up " : "Down ") + count + (count === 1 ? " place" : " places"),
    previous: move.from,
    at: move.at,
  };
}

export function lessonMoment(
  name: string,
  count: number,
  total: number,
  allDone: boolean,
) {
  if (allDone)
    return {
      tone: "gold",
      title: "Every course complete!",
      detail: "You finished the whole course library.",
    };
  if (count === total)
    return {
      tone: "gold",
      title: name + " course complete!",
      detail: "All " + total + " lessons finished.",
    };
  const left = total - count;
  return {
    tone: count === 1 ? "mint" : "iris",
    title:
      count === 1
        ? "Great start!"
        : left === 1
          ? "One more to go!"
          : "Nicely done!",
    detail: count + " of " + total + " " + name + " lessons complete.",
  };
}

export function roundMoment(run: Round, course: Progress) {
  const fresh = run.review.filter((a) => a.firstSolve);
  const levels = Object.keys(course.sizes);
  const total = levels.reduce((sum, l) => sum + course.sizes[l], 0);
  const cleared = levels.filter(
    (l) =>
      course.byLevel[l] === course.sizes[l] && fresh.some((a) => a.level === l),
  );
  const points =
    run.review.length === run.size &&
    run.review.every((a) => typeof a.firstSolve === "boolean")
      ? fresh.length
      : undefined;
  const misses = run.size - run.score;
  const detail = misses
    ? "Review " +
      (misses === 1 ? "one answer" : misses + " answers") +
      " below."
    : "Every answer was correct.";
  const round = run.task ? "Class assignment" : "Quiz round";
  if (fresh.length && total && course.solved === total)
    return {
      tone: "gold",
      title: course.name + " bank complete!",
      detail: "You solved all " + total + " questions across every level.",
      points,
      round,
    };
  if (cleared.length)
    return {
      tone: "iris",
      title: cleared.join(" + ") + " complete!",
      detail:
        "You solved every question in " +
        course.name +
        " at " +
        cleared.join(" and ") +
        " level.",
      points,
      round,
    };
  if (!misses)
    return { tone: "gold", title: "Perfect round!", detail, points, round };
  if (run.score >= run.size * 0.7)
    return { tone: "mint", title: "Strong finish!", detail, points, round };
  if (run.score >= run.size * 0.5)
    return {
      tone: "blue",
      title: "You’re making progress!",
      detail,
      points,
      round,
    };
  return {
    tone: "iris",
    title: run.score ? "Keep building!" : "Take another look",
    detail: run.score
      ? detail
      : "Start with the first explanation below and try again.",
    points,
    round,
  };
}
