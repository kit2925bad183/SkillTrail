import { useState } from "react";
import { Activity, CheckCheck, Send, Target, Trophy } from "lucide-react";
import { when, ago, type Obj } from "./core";
import { PlatformLogo } from "./kit";
import { activityTotals } from "./activity";
import { kitDay } from "../server/streaks.mjs";
import "./activity.css";

export function PublicActivity({
  profiles,
  group = false,
}: {
  profiles: Obj[];
  group?: boolean;
}) {
  const [period, change] = useState(0);
  const now = Date.now(),
    today = kitDay(now),
    stats = activityTotals(profiles, period, today);
  const feeds = profiles.filter(
    (a) => a.name === "Codeforces" || a.name === "AtCoder",
  );
  if (!feeds.length && !stats.histories) return null;
  const recent: Obj[] = group
    ? []
    : feeds
        .filter((a) => !period || (a.sync && kitDay(a.sync.at) === today))
        .flatMap((a) =>
          (a.sync?.recent || []).map((r: Obj) => ({
            ...r,
            name: a.name,
            submissions: period
              ? (r.attempts?.[[1, 7, 30].indexOf(period)] ?? r.submissions)
              : r.submissions,
            solved: period
              ? !!r.lastSolve && kitDay(r.lastSolve) > today - period
              : r.solved,
          })),
        )
        .filter((r) => !period || kitDay(r.at) > today - period)
        .sort((a, b) => b.at - a.at)
        .slice(0, 8);
  const metrics = [
    { icon: Target, label: "Problems attempted", value: stats.attempted },
    { icon: CheckCheck, label: "Problems solved", value: stats.solved },
    { icon: Send, label: "Submissions", value: stats.submissions },
    {
      icon: Trophy,
      label: group ? "Contest entries" : "Contests attended",
      value: stats.contests,
    },
  ];
  const interrupted = profiles.filter(
    (a) =>
      a.paused ||
      a.retrying ||
      a.partial ||
      a.tracking?.partial ||
      a.tracking?.failures,
  ).length;
  return (
    <section
      className="publicActivity"
      aria-label={group ? "Class public activity" : "Public coding activity"}
    >
      <div className="publicHead">
        <strong>
          <Activity size={18} />
          {group ? "Class activity" : "Public activity"}
        </strong>
        <select
          aria-label="Public activity period"
          value={period}
          onChange={(e) => change(Number(e.target.value))}
        >
          <option value={0}>Available history</option>
          <option value={1}>Today</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </div>
      <div className="activityTiles">
        {metrics.map(({ icon: Icon, label, value }) => (
          <div key={label}>
            <span>
              <Icon size={16} />
              {label}
            </span>
            <b>{value?.toLocaleString("en-IN") ?? "—"}</b>
          </div>
        ))}
      </div>
      <small>
        {stats.feeds
          ? "Problems on " +
            stats.platforms.join(" and ") +
            " count once per " +
            (group ? "student and " : "") +
            "platform. Repeat tries count as submissions."
          : "No submission data for this period."}{" "}
        {group
          ? "Contest entries count one public result per student per contest."
          : "Contest counts use public results only."}{" "}
        {stats.limited ? "Provider limits may leave gaps. " : ""}
        {stats.unavailable
          ? stats.unavailable +
            (stats.unavailable === 1
              ? " feed awaiting data. "
              : " feeds awaiting data. ")
          : ""}
        {interrupted
          ? "Includes saved data from paused or delayed profiles. "
          : ""}
        {period
          ? "Dates follow IST."
          : "Up to 1,000 recent Codeforces submissions, 30 days of AtCoder activity and 100 contests per profile."}
      </small>
      {!group && !!stats.last && (
        <small className="publicTime">
          Latest submission · {when(stats.last, true)} IST
        </small>
      )}
      {!group && !!recent.length && (
        <details className="activityProblems">
          <summary>Recent problems · {recent.length}</summary>
          {recent.map((row, i) => (
            <div key={row.name + "/" + i}>
              <PlatformLogo name={row.name} />
              <div>
                <strong>{row.title}</strong>
                <small>
                  {row.name} · {when(row.at, true)} IST · {row.submissions}{" "}
                  {row.submissions === 1 ? "submission" : "submissions"}
                </small>
              </div>
              <span data-solved={row.solved}>
                {row.solved ? "Solved" : "Attempted"}
              </span>
            </div>
          ))}
          <small>
            Each row shows the last submission time. A problem counts as solved
            if any try in this period was accepted.
          </small>
        </details>
      )}
      {group && !!stats.last && (
        <small className="publicTime">
          Most recent submission · {ago(stats.last)}
        </small>
      )}
    </section>
  );
}
