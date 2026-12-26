import { kitDay, publicPeriods } from "../server/streaks.mjs";
import type { Obj } from "./core";
export function historyYears(profiles: Obj[]) {
  const years = new Set<number>();
  for (const a of profiles) {
    const dates = a.publicPeriods ?? publicPeriods(a.rounds);
    for (const key of [
      ...Object.keys(dates),
      ...Object.keys(a.sync?.periods || {}),
    ]) {
      if (Number(key) >= 1970) years.add(Number(key));
    }
  }
  return Array.from(years).sort((a, b) => b - a);
}
export function activityTotals(profiles: Obj[], period = 0, today = kitDay()) {
  let attempted = 0,
    solved = 0,
    submissions = 0,
    contests = 0,
    feeds = 0,
    histories = 0,
    limited = false,
    unavailable = 0;
  const platforms = new Set<string>();
  let last = 0;
  for (const a of profiles) {
    const s = a.sync;
    const sample =
      period === 0
        ? s
        : period >= 1970 && s?.scanned
          ? (s.periods[period] ??
            (s.limited
              ? undefined
              : { attempted: 0, solved: 0, submissions: 0 }))
          : s && (period < 0 || kitDay(s.at) === today)
            ? s.periods?.[period]
            : undefined;
    if (sample?.attempted != null) {
      attempted += sample.attempted;
      solved += sample.solved;
      submissions += sample.submissions ?? sample.window;
      feeds++;
      platforms.add(a.name);
      limited ||= !!s.limited;
      if (sample.attempted)
        last = Math.max(last, sample.lastActivityAt || s.lastActivityAt || 0);
    } else if (["Codeforces", "AtCoder"].includes(a.name)) unavailable++;
    const count = a.publicCount ?? a.rounds?.length;
    if (a.historyAt || count > 0) {
      const dates: Obj =
        a.publicPeriods ?? publicPeriods(a.rounds, today, a.linkedAt || a.at);
      if (
        !period ||
        period >= 1970 ||
        (period < 0 ? dates[period] != null : dates.day === today)
      ) {
        histories++;
        contests += period ? dates[period] || 0 : count || 0;
      }
    }
  }
  return {
    attempted: feeds ? attempted : null,
    solved: feeds ? solved : null,
    submissions: feeds ? submissions : null,
    contests: histories ? contests : null,
    feeds,
    histories,
    limited,
    last,
    unavailable,
    platforms: [...platforms],
  };
}
export function activityLabel(profiles: Obj[]) {
  const t = activityTotals(profiles);
  return [
    t.feeds ? t.attempted + " attempted · " + t.solved + " solved" : "",
    t.histories ? t.contests + " public contests" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
