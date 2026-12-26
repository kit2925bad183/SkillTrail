import { kitDay, publicPeriods } from "../server/streaks.mjs";
import type { Obj } from "./core";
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
        : s && kitDay(s.at) === today
          ? s.periods?.[period]
          : undefined;
    if (sample?.attempted != null) {
      attempted += sample.attempted;
      solved += sample.solved;
      submissions += sample.submissions ?? sample.window;
      feeds++;
      platforms.add(a.name);
      limited ||= !!s.limited;
      if (sample.attempted) last = Math.max(last, s.lastActivityAt || 0);
    } else if (["Codeforces", "AtCoder"].includes(a.name)) unavailable++;
    const count = a.publicCount ?? a.rounds?.length;
    if (a.historyAt || count > 0) {
      const dates: Obj = a.publicPeriods ?? publicPeriods(a.rounds, today);
      if (!period || dates.day === today) {
        histories++;
        contests += period ? dates[period] : count || 0;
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
