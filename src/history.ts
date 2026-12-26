import type { Obj } from "./core";
import { names } from "../server/platforms.mjs";
import { kitDay } from "../server/streaks.mjs";

const key = (name: string) =>
  (name || "").toLowerCase().replace(/[\s._-]/g, "");
const sites = new Map(names.map((n) => [key(n), n]));
export const siteName = (name: string) => sites.get(key(name)) || name || "KIT";
export type Result = {
  id: string;
  platform: string;
  at: number;
  title: string;
  source: "KIT" | "Public" | "Personal";
  status: string;
  dateKind?: string;
  attempted?: number;
  submissions?: number;
  solved?: number;
  rank?: number;
  rating?: number;
  delta?: number;
  signup?: string;
  eventType?: string;
};

// Campus results remain attached to the student's class record even if
// they connected the account later, changed their handle or unlinked it.
export function campusHistory(
  events: Obj[],
  studentId?: string,
  now = Date.now(),
): Result[] {
  const rows: Result[] = [];
  for (const e of events) {
    if (e.draft || e.cancelled || e.ends > now) continue;
    const entry = studentId
      ? e.attendance?.find((r: Obj) => r.member === studentId)
      : e.mine;
    if (!entry && (studentId || !e.onRoster)) continue;
    const review = entry?.review;
    const status = studentId
      ? entry.mark
      : review === "Verified"
        ? "Attended"
        : review === "Absent"
          ? "Not attended"
          : review || "Pending";
    rows.push({
      id: e.id,
      platform: siteName(e.platform),
      title: e.title,
      at: e.starts,
      source: "KIT",
      eventType: e.type,
      signup: entry?.status,
      status,
      solved: status === "Attended" ? entry.solved || 0 : undefined,
    });
  }
  return rows;
}

export function allResults(profiles: Obj[], campus: Result[]): Result[] {
  const rows = [...campus];
  for (const account of profiles) {
    for (const row of account.rounds || [])
      rows.push({
        ...row,
        platform: account.name,
        source: "Public",
        status: "Public result",
      });
    for (const row of account.entries || [])
      rows.push({
        ...row,
        platform: account.name,
        source: "Personal",
        status: "Self-reported",
      });
  }
  return rows.sort((a, b) => b.at - a.at);
}

export function totals(rows: Result[]) {
  const confirmed = rows.filter(
    (x) => x.source === "KIT" && x.status === "Attended",
  );
  return {
    attended: confirmed.length,
    missed: rows.filter(
      (x) => x.source === "KIT" && x.status === "Not attended",
    ).length,
    pending: rows.filter(
      (x) =>
        x.source === "KIT" && !["Attended", "Not attended"].includes(x.status),
    ).length,
    solved: confirmed.reduce((n, x) => n + (x.solved || 0), 0),
    public: rows.filter((x) => x.source === "Public").length,
    personal: rows.filter((x) => x.source === "Personal").length,
  };
}

export function contestURL(row: Result) {
  if (row.source !== "Public") return "";
  if (row.platform === "Codeforces" && /^\d+$/.test(row.id))
    return "https://codeforces.com/contest/" + row.id;
  if (row.platform === "AtCoder" && /^[\w-]+$/.test(row.id))
    return "https://atcoder.jp/contests/" + row.id;
  return "";
}

// Only code contests contribute to the personal contest overview. The original
// source rows remain available in Activity & results and KIT points never change.
export const hackSites = ["Unstop", "Devfolio"];
export const courseSites = ["Skill India", "NPTEL"];
export const codingSites = names.filter(
  (n) => ![...hackSites, ...courseSites].includes(n),
);

const titleKey = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const linkKey = (url?: string) =>
  url?.split(/[?#]/)[0].replace(/\/+$/, "").replace("://www.", "://") || "";

export function contestHistory(rows: Result[], events: Obj[]) {
  const codes = new Map(
    events.filter((e) => e.link).map((e) => [e.id, linkKey(e.link)]),
  );
  const unique: Result[] = [];
  const byName = new Map<string, number>(),
    byUrl = new Map<string, number>();
  // Prefer a verified class result, then a public result, then a personal entry.
  for (const source of ["KIT", "Public", "Personal"]) {
    for (const row of rows) {
      if (row.source !== source) continue;
      if (
        source === "KIT"
          ? row.status !== "Attended" || row.eventType !== "Coding contest"
          : [...hackSites, ...courseSites].includes(row.platform)
      )
        continue;
      const key = JSON.stringify([
        row.platform,
        titleKey(row.title),
        kitDay(row.at),
      ]);
      const url =
        source === "KIT" ? codes.get(row.id) : linkKey(contestURL(row));
      const pos =
        (source === "Public" && url ? byUrl.get(url) : undefined) ??
        byName.get(key);

      // A title can be reused for separate rounds. Never collapse IDs from
      // the same source or attach unverified solves to a verified result.
      if (pos != null && unique[pos].source !== source) {
        byName.set(key, pos);
        continue;
      }
      if (url && source === "KIT") byUrl.set(url, unique.length);
      byName.set(key, unique.length);
      unique.push(row);
    }
  }
  return unique.sort((a, b) => b.at - a.at);
}

export function contestsFor(
  rows: Result[],
  schedule: Obj[],
  now: number,
  site = "",
) {
  const past = rows.filter((r) => !site || r.platform === site);
  const events = schedule.filter(
    (e) => e.type === "Coding contest" && (!site || e.platform === site),
  );
  const unknown = past.filter((r) => r.solved == null).length;
  return {
    past,
    events,
    next: events.find((e) => e.starts > now),
    attended: past.length,
    unknown,
    verified: past.filter((r) => r.source === "KIT").length,
    public: past.filter((r) => r.source === "Public").length,
    personal: past.filter((r) => r.source === "Personal").length,
    solved:
      unknown && unknown === past.length
        ? null
        : past.reduce((n, r) => n + (r.solved ?? 0), 0),
  };
}

export function upcomingEvents(events: Obj[], feed: Obj[], now: number) {
  const classroom: Obj[] = events
    .filter((e) => !e.draft)
    .map((e) => ({ ...e, platform: siteName(e.platform) }));
  // Keep class deadlines, responses and cancellations authoritative even
  // when a public listing uses a different title for the same contest.
  const match = (e: Obj) =>
    JSON.stringify([e.platform, e.type, e.starts, titleKey(e.title)]);
  const listed = new Map(feed.map((e) => [match(e), e.link]));
  const links = new Set(classroom.map((e) => linkKey(e.link)).filter(Boolean));
  const keys = new Set(classroom.map(match));
  return [
    ...classroom.map((e) =>
      e.link || !listed.has(match(e))
        ? e
        : { ...e, link: listed.get(match(e)) },
    ),
    ...feed.filter((e) => !keys.has(match(e)) && !links.has(linkKey(e.link))),
  ]
    .filter((e) => !e.cancelled && !e.draft && e.ends > now)
    .sort((a, b) => a.starts - b.starts);
}

export function registration(e: Obj, now: number) {
  if (e.draft || e.cancelled || now >= e.ends) return "Closed";
  if (e.mine?.status === "Registered") return "Registered";
  if (now >= e.starts) return "Live now";
  if (!e.external && !(now < e.deadline)) return "Registration closed";
  return "Register";
}
