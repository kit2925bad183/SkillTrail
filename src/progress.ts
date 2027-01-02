import type { Obj } from "./core";
import { publicSources } from "../server/streaks.mjs";
import { contestSources } from "../server/platforms.mjs";

export const metricNames = {
  registered: "Registrations",
  attended: "Events attended",
  problems: "Contest problems solved",
  solved: "Quiz questions solved",
};
export type Metric = keyof typeof metricNames;

// These are the same competition types and review states used for KIT rankings.
// Neither an external round nor a click on Register proves attendance.
export function scoreEvents(events: Obj[], metric: Metric) {
  return events
    .filter(
      (e) =>
        !e.cancelled &&
        !e.draft &&
        ["Coding contest", "Hackathon", "Project competition"].includes(
          e.type,
        ) &&
        (metric === "registered"
          ? e.mine?.status === "Registered"
          : metric !== "solved" &&
            e.mine?.review === "Verified" &&
            (metric !== "problems" || e.mine.solved > 0)),
    )
    .sort((a, b) => b.starts - a.starts);
}

export function profileState(a: Obj, clist: boolean) {
  const last = Math.max(a.sync?.at || 0, a.historyAt || 0);
  const direct = publicSources.includes(a.name),
    contests = contestSources.includes(a.name);
  const state = (
    label: string,
    tone: "info" | "ok" | "warn" | "muted",
    note: string,
  ) => ({ label, tone, note, last });
  if (a.paused) return state("Paused", "muted", "Background checks paused");
  if (!direct && !contests)
    return state("Manual", "muted", "Personal entries only");
  if (contests && !clist)
    return state("Manual", "muted", "CLIST setup required for ranked contests");
  if (a.retrying || a.tracking?.failures)
    return state("Retrying", "warn", "Provider unavailable");
  if (
    a.partial ||
    a.historyFailed ||
    a.practiceFailed ||
    a.tracking?.partial ||
    a.sync?.pageFailed
  )
    return state("Partial", "warn", "Some results unavailable");
  if (a.sync?.historyPending || a.contestPending)
    return state("Importing", "info", "Loading earlier results");
  if (!last) return state("Waiting", "info", "Awaiting first update");
  return state(
    contests
      ? "Ranked only"
      : a.name === "GitHub"
        ? "Public pushes"
        : "Submissions",
    "ok",
    contests
      ? "CLIST standings"
      : a.name === "GitHub"
        ? "Public repositories and pushes"
        : "Submissions and contest records",
  );
}

export function groupConnections(people: Obj[], site: string, clist: boolean) {
  const linked: Obj[] = [],
    missing: Obj[] = [],
    paused: Obj[] = [],
    issues: Obj[] = [];
  for (const person of people) {
    const profiles: Obj[] = person.profiles.filter(
      (a: Obj) => !site || site === a.name,
    );
    if (!profiles.length) {
      missing.push(person);
      continue;
    }
    linked.push(person);
    if (profiles.some((a) => a.paused)) paused.push(person);
    if (profiles.some((a) => profileState(a, clist).tone === "warn"))
      issues.push(person);
  }
  return {
    "All students": people,
    Linked: linked,
    "Not linked": missing,
    "Needs attention": issues,
    Paused: paused,
  };
}

export function followingEvents(events: Obj[], now: number) {
  const visible = events
    .filter((e) => !e.draft && !e.cancelled && e.ends > now)
    .sort((a, b) => a.starts - b.starts);
  const [featured, ...remaining] = visible;
  return { featured, remaining };
}

// Compare within the selected standings, before a name search hides rows.
// Equal scores can still have different places after attendance tie-breaks.
export function standing(rows: Obj[]) {
  const index = rows.findIndex((row) => row.me);
  if (index < 0) return null;
  const score = rows[index].points;
  const gap = index ? rows[index - 1].points - score : 0;
  return {
    place: index + 1,
    points:
      score.toLocaleString("en-IN") + (score === 1 ? " point" : " points"),
    note:
      index === 0
        ? "First place"
        : gap === 0
          ? "Level on points with #" + index
          : gap.toLocaleString("en-IN") +
            (gap === 1 ? " point" : " points") +
            " behind #" +
            index,
  };
}

export function weekSummary(days: number, goal: number) {
  const n = Math.abs(days - goal);
  const unit = n === 1 ? "day" : "days";
  return n === 0
    ? "Goal reached"
    : n + " " + unit + (days > goal ? " above target" : " to go");
}
