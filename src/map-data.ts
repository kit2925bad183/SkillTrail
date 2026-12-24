import type { Model, Obj } from "./core";
import { kitDay, dayMs, summarize } from "../server/streaks.mjs";
import type { Result } from "./history";
export const iso = (n: number) =>
  new Date(n * dayMs).toISOString().slice(0, 10);
const labelFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});
export const dayLabel = (n: number) => labelFormat.format(n * dayMs);
export const monday = (day: number) => day - ((day + 3) % 7);
export function activity(d: Model, contests: Result[], site = "") {
  const today: number = d.streaks.today;
  const log = new Map<number, Set<string>>();
  const add = (date: number, source: string, detail: string) => {
    if (
      (site && source !== site) ||
      !Number.isInteger(date) ||
      date <= today - 365 ||
      date > today
    )
      return;
    if (!log.has(date)) log.set(date, new Set());
    log.get(date)!.add(detail);
  };
  for (const row of d.streaks.rows) {
    for (const n of row.calendar || row.recent || [])
      add(
        n,
        row.name,
        row.name +
          " · " +
          (row.source === "manual"
            ? "personal check-in"
            : row.source === "public"
              ? "public activity"
              : "practice"),
      );
  }
  for (const c of contests)
    add(
      kitDay(c.at),
      c.platform,
      c.platform + " · " + c.title + " (" + c.source + ")",
    );
  for (const q of d.me.notebook || []) {
    if (q.solved) add(q.solved, q.platform, q.title + " · personal solve");
    for (const day of q.reviewDays || (q.lastReview ? [q.lastReview] : []))
      add(day, q.platform, q.title + " · review");
  }
  const days = Array.from(log.keys());
  return {
    today,
    log,
    week: days.filter((n) => n >= monday(today)).length,
    ...summarize(days, today),
  };
}

export function classRows(classes: Obj[], ranks: Obj[]) {
  const grouped = new Map<string, Obj[]>();
  for (const r of ranks) {
    if (!grouped.has(r.classId)) grouped.set(r.classId, []);
    grouped.get(r.classId)!.push(r);
  }
  return classes.map((c) => {
    const members = grouped.get(c.id) || [];
    const count = (key: string) => members.filter((x) => x[key] > 0).length;
    const sum = (key: string) => members.reduce((n, x) => n + x[key], 0);
    const joined = members.length;
    return {
      id: c.id,
      name: c.name,
      department: c.department,
      joined,
      pending: Math.max(0, c.total - joined),
      linked: count("platforms"),
      active: count("attended"),
      quizzed: count("solved"),
      attended: sum("attended"),
      problems: sum("problems"),
      quiz: sum("solved"),
      registrations: sum("registered"),
      members,
    };
  });
}
export function due(q: Obj, today: number) {
  return !!q.review && q.review <= today;
}
export function combineSheet(source: Obj[], saved: Obj[]) {
  const byUrl = new Map(saved.map((q) => [q.url, q]));
  return source.map((q) => byUrl.get(q.url) || q);
}
