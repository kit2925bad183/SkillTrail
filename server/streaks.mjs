// Calendar day indices use the KIT time zone (UTC+05:30), independent of the
// server timezone and device clock. Keep only distinct dates in campus storage.
import { mergeRounds } from "./results.mjs";
import { names } from "./platforms.mjs";
export const publicSources = ["Codeforces", "GitHub", "AtCoder"];
export const dayMs = 86400000;
export const istOffset = 19800000;
export const kitDay = (time = Date.now()) =>
  Math.floor((time + istOffset) / dayMs);
export const kitYear = (time) => new Date(time + istOffset).getUTCFullYear();
export const historyDays = 14;

export function normalDays(days, today = kitDay()) {
  return [
    ...new Set(
      days.filter((n) => Number.isSafeInteger(n) && n > 0 && n <= today),
    ),
  ].sort((a, b) => a - b);
}

export function summarize(days, today = kitDay()) {
  const sorted = normalDays(days, today);
  let previous = 0,
    run = 0,
    best = 0;
  for (const day of sorted) {
    run = day === previous + 1 ? run + 1 : 1;
    if (run > best) best = run;
    previous = day;
  }
  const last = sorted.at(-1);
  return {
    current: last >= today - 1 ? run : 0,
    best,
    total: sorted.length,
    last: last ?? null,
    recent: sorted.filter((day) => day > today - historyDays),
  };
}

function campusDays(campus, member) {
  if (member.practiceDays) return member.practiceDays;
  // Migrate available timestamps only. Previous rounds did not keep a day log.
  const log = campus.learning?.[member.id];
  const times = [
    ...Object.values(member.lessons || {}),
    ...Object.values(log?.answers || {}).map((x) => x.time),
    ...(log?.history || []).map((x) => x.at),
  ];
  return normalDays(
    times.filter((t) => Number.isFinite(t) && t > 0).map((t) => kitDay(t)),
  );
}
export function recordPractice(campus, member, at) {
  const today = kitDay(at);
  member.practiceDays = normalDays(
    [...campusDays(campus, member), today],
    today,
  );
}
export function learnerStreaks(campus, member, items, at = Date.now()) {
  const today = kitDay(at);
  const linked = items.filter(
    (i) =>
      i.kind === "Account" && i.member === member.id && names.includes(i.name),
  );
  const activity = (days) => ({
    ...summarize(days, today),
    calendar: normalDays(days, today).filter((n) => n > today - 365),
  });
  return {
    today,
    rows: [
      {
        id: "kit",
        name: "SkillTrail",
        source: "campus",
        ...activity(campusDays(campus, member)),
      },
      ...linked.map((i) => ({
        id: i.id,
        name: i.name,
        source: publicSources.includes(i.name) ? "public" : "manual",
        ...activity(i.practiceDays || []),
        refreshed: i.sync?.tracked ? i.sync.at : null,
      })),
    ],
  };
}
// Check-ins set an explicit desired state so a retried write can't flip a day.
export function setCheckIn(item, body, at) {
  const today = kitDay(at);
  if (
    !item ||
    item.kind !== "Account" ||
    !names.includes(item.name) ||
    publicSources.includes(item.name) ||
    item.name !== body.name ||
    item.detail !== body.handle ||
    typeof body.active !== "boolean" ||
    !Number.isSafeInteger(body.day) ||
    body.day > today ||
    body.day <= today - historyDays
  )
    return false;
  const set = new Set(item.practiceDays || []);
  if (body.active) set.add(body.day);
  else set.delete(body.day);
  item.practiceDays = normalDays([...set], today);
  return true;
}
// Public APIs return a limited rolling history. Retain dates already observed
// without saving submission content, event bodies, source code, or repositories.
export function saveActivity(item, snapshot) {
  const { days, rounds, historyFailed, practiceFailed, index, ...metrics } =
    snapshot;
  if (rounds) {
    item.rounds = mergeRounds(item.rounds, rounds);
    if (!historyFailed) item.historyAt = metrics.at;
    item.historyFailed = historyFailed;
    item.practiceFailed = !!practiceFailed;
  }
  if (practiceFailed) return;
  if (index) item.historyIndex = index;
  else if (metrics.scanned) delete item.historyIndex;
  const today = kitDay(metrics.at);
  item.practiceDays = normalDays(
    [...(item.practiceDays || []), ...days],
    today,
  );
  item.sync = { ...metrics, tracked: true };
}

// Only counts go to the class list. Authorized detail views request the
// selected learner's rounds separately.
export function publicPeriods(rounds = [], today = kitDay(), linkedAt) {
  const totals = { day: today, 1: 0, 7: 0, 30: 0 };
  if (linkedAt) {
    totals[-1] = rounds.filter((r) => r.at < linkedAt).length;
    totals[-2] = rounds.length - totals[-1];
  }
  for (const row of rounds) {
    const year = kitYear(row.at);
    totals[year] = (totals[year] || 0) + 1;
    const age = today - kitDay(row.at);
    if (age >= 0) for (const days of [1, 7, 30]) if (age < days) totals[days]++;
  }
  return totals;
}
