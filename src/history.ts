import type { Obj } from "./core";
import { names } from "../server/platforms.mjs";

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
