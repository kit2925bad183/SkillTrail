import { kitDay } from "./streaks.mjs";

const safeKey = (value) =>
  typeof value === "string" && /^[\w.-]{1,100}$/.test(value);
export function publicSubmissions(rows, handle, at, start = 0) {
  const cf = start === 0;
  const seen = new Set();
  const items = [];
  for (const row of rows) {
    const seconds = cf ? row.creationTimeSeconds : row.epoch_second;
    if (!Number.isSafeInteger(seconds)) throw Error("Missing submission time");
    if (seconds <= 0 || seconds < start || seconds * 1000 > at) continue;
    if (
      cf &&
      row.author?.members &&
      !row.author.members.some(
        (m) => m.handle?.toLowerCase() === handle.toLowerCase(),
      )
    )
      continue;
    if (!cf && row.user_id !== handle) throw Error("Wrong account");
    const problem = row.problem;
    const contest = cf ? (problem?.contestId ?? row.contestId) : row.contest_id;
    const key = cf
      ? String(contest ?? problem?.name ?? "").slice(0, 120) +
        "/" +
        problem?.index
      : row.problem_id;
    if (
      cf
        ? !safeKey(problem?.index) || (!contest && !problem?.name)
        : !safeKey(key)
    )
      continue;
    if (row.id != null) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
    }
    const label = cf
      ? (typeof problem.name === "string" && problem.name.trim()) ||
        "Problem " + key
      : key;
    items.push({
      row,
      key,
      contest,
      at: seconds * 1000,
      label: label.slice(0, 100),
      ok: cf ? row.verdict === "OK" : row.result === "AC",
    });
  }
  if (
    rows.length &&
    !items.length &&
    !rows.every((x) => (x.epoch_second ?? x.creationTimeSeconds) < start)
  )
    throw Error("No valid records");
  return items.sort((a, b) => b.at - a.at);
}
export function problemCounts(items) {
  const all = new Set(),
    accepted = new Set();
  for (const i of items) {
    all.add(i.key);
    if (i.ok) accepted.add(i.key);
  }
  return {
    attempted: all.size,
    solved: accepted.size,
    submissions: items.length,
  };
}

// Only bounded problem descriptions and aggregate counts leave this module.
// A later failure on a previously accepted problem does not erase the solve.
export function activityMetrics(items, at) {
  const today = kitDay(at);
  const recent = new Map();
  for (const i of items) {
    if (recent.size >= 8 && !recent.has(i.key)) continue;
    if (!recent.has(i.key))
      recent.set(i.key, {
        title: i.label,
        at: i.at,
        submissions: 0,
        solved: false,
        attempts: [0, 0, 0],
      });
    const problem = recent.get(i.key);
    problem.submissions++;
    if (i.ok) {
      problem.solved = true;
      problem.lastSolve ??= i.at;
    }
    const age = today - kitDay(i.at);
    if (age < 1) problem.attempts[0]++;
    if (age < 7) problem.attempts[1]++;
    if (age < 30) problem.attempts[2]++;
  }
  const { attempted, solved, submissions } = problemCounts(items);
  const periods = Object.fromEntries(
    [1, 7, 30].map((days) => [
      days,
      problemCounts(items.filter((i) => kitDay(i.at) > today - days)),
    ]),
  );
  return {
    attempted,
    solved,
    window: submissions,
    periods,
    lastActivityAt: items[0]?.at,
    recent: [...recent.values()],
  };
}

// Only enrich official placed rounds with submissions inside the actual
// contest interval. Later practice on the same tasks never proves attendance.
export function enrichAtCoder(rounds, items, contests, start) {
  const byId = new Map(contests.map((c) => [c.id, c]));
  return rounds.map((round) => {
    const contest = byId.get(round.id);
    const begin = contest?.start_epoch_second,
      duration = contest?.duration_second;
    if (
      !Number.isSafeInteger(begin) ||
      !Number.isSafeInteger(duration) ||
      duration <= 0 ||
      begin < start ||
      (begin + duration) * 1000 !== round.at
    )
      return round;
    const official = items.filter(
      (i) => i.contest === round.id && i.at >= begin * 1000 && i.at < round.at,
    );
    return official.length ? { ...round, ...problemCounts(official) } : round;
  });
}
