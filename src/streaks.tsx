import { useState, useRef, useEffect } from "react";
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Flame,
  RefreshCw,
  Check,
  CalendarDays,
  ExternalLink,
} from "lucide-react";
import { useApp, Card, ago, type Obj } from "./core";
import { PlatformLogo } from "./kit";
import { destination } from "../server/platforms.mjs";
import "./streaks.css";

const dayMs = 86400000;
const dateLabel = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  weekday: "short",
});
const label = (day: number) => dateLabel.format(day * dayMs);
const count = (n: number) => n + (n === 1 ? " day" : " days");
const sources: Record<string, string> = {
  Codeforces:
    "Accepted submissions among your latest 1,000 public submissions on Codeforces.",
  GitHub:
    "Public pushes reported by GitHub in up to 300 recent events from the past 30 days. Private activity is excluded. Pushes can take time to appear.",
  AtCoder:
    "Accepted submissions from the past 30 calendar days via AtCoder Problems, a community service. Refresh sends your public handle to that service.",
};
function activityText(x: Obj) {
  const s = x?.sync;
  if (!s) return "";
  if (s.repositories !== undefined)
    return (
      s.repositories +
      " public repositories" +
      (s.pushes !== undefined ? " · " + s.pushes + " recent pushes" : "")
    );
  return (
    (s.attempted != null ? s.attempted + " attempted · " : "") +
    s.solved +
    " distinct problems solved in " +
    s.window +
    " recent submissions" +
    (s.limited ? " · Partial history" : "")
  );
}
function Badge({ name }: { name: string }) {
  return name === "SkillTrail" ? (
    <span className="plogo">
      <img src="/brand/mark-128.png" alt="" />
    </span>
  ) : (
    <PlatformLogo name={name} />
  );
}
function Week({ row, today }: { row: Obj; today: number }) {
  return (
    <span
      className="activityWeek"
      role="img"
      aria-label={
        row.name +
        " · " +
        row.recent.filter((n: number) => n > today - 7).length +
        " active days in the past week"
      }
    >
      {Array.from({ length: 7 }, (_, i) => {
        const day = today - 6 + i,
          active = row.recent.includes(day);
        return (
          <i
            key={day}
            className={active ? "isActive" : ""}
            title={
              label(day) + (active ? " · Active" : " · No activity recorded")
            }
          />
        );
      })}
    </span>
  );
}
function streakLabel(r: Obj) {
  return r.source === "public" && !r.refreshed
    ? "Refresh to start"
    : count(r.current);
}
export function Streaks({ compact = false }: { compact?: boolean }) {
  const { d, id, go, open, busy, act, syncProfile, checks } = useApp();
  const [expanded, expand] = useState(id || "");
  const focus = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!compact && id && !id.startsWith("results:") && focus.current)
      focus.current.scrollIntoView({ block: "center" });
  }, [id, compact]);
  if (!d.streaks) return null;
  const rows: Obj[] = d.streaks.rows,
    today: number = d.streaks.today;
  const intro = rows.length === 1;
  if (compact) {
    const top = [...rows].sort(
      (a, b) => b.current - a.current || b.best - a.best,
    );
    return (
      <Card
        title="Practice streaks"
        cls="streakPreview"
        action={
          <button
            className="text"
            onClick={() => go("Platform Hub", "profiles")}
          >
            View all <ChevronRight size={16} />
          </button>
        }
      >
        <div className="miniStreaks">
          {top.slice(0, 4).map((r) => (
            <button
              key={r.id}
              className="miniStreak"
              aria-label={r.name + " streak · " + streakLabel(r)}
              onClick={() => go("Platform Hub", r.id)}
            >
              <span className="streakLine">
                <Badge name={r.name} />
                <strong>{r.name}</strong>
              </span>
              <span className="streakLine">
                <Flame size={19} className="streakFire" />
                <b>{streakLabel(r)}</b>
              </span>
              <Week row={r} today={today} />
              <small>
                {r.source === "manual" && r.best > 0 ? "Self-reported · " : ""}
                {r.last === today
                  ? "Active today"
                  : r.last === today - 1
                    ? "Practised yesterday"
                    : r.best
                      ? "Best · " + count(r.best)
                      : r.source === "manual"
                        ? "Log your practice"
                        : r.source === "public"
                          ? "Public activity"
                          : "Practise today"}
              </small>
            </button>
          ))}
          {intro && (
            <button className="connectStreak" onClick={() => open("Account")}>
              <CalendarDays size={22} />
              <span>
                Link a platform <ArrowRight size={15} />
                <small>
                  Track your daily practice on CodeChef, LeetCode and more.
                </small>
              </span>
            </button>
          )}
        </div>
        <small className="weekCaption">
          Last 7 days · Today is on the right · India time
          {d.demo ? " · Sample activity" : ""}
        </small>
      </Card>
    );
  }
  async function checkIn(r: Obj, a: Obj | undefined, day: number) {
    if (!a) return;
    const active = !r.recent.includes(day);
    await act(
      "practiceDay",
      { id: r.id, name: r.name, handle: a.detail, day, active },
      r.name + (active ? " · Practice logged" : " · Check-in removed"),
    );
  }
  return (
    <Card
      title="Practice streaks"
      cls="streakPanel"
      action={<span className="streakZone">India time</span>}
    >
      <p className="streakBlurb">
        One active day counts once per platform. Yesterday’s streak continues
        until midnight today.{" "}
        {d.demo
          ? "This preview uses sample activity."
          : "Streaks are personal and carry no ranking points."}
      </p>
      {rows.map((r) => {
        const a = d.items.find((x) => x.member === d.me.id && x.id === r.id);
        const working =
          a && checks[a.id + "/" + a.name + "/" + a.detail] === "Checking…";
        const known = r.source !== "public" || !!r.refreshed;
        const manual = r.source === "manual",
          campus = r.source === "campus",
          show = r.id === expanded,
          active = r.last === today;
        const site = a && destination(a.name, a.detail, a.link);
        const description = campus
          ? "Answer a quiz or Study lab question, or complete a lesson. This counts practice days separately from your correct-answer streak."
          : manual
            ? "Select a day to record practice or select it again to undo. Check-ins are self-reported. Opening a link does not count."
            : sources[r.name];
        return (
          <div
            className={"streakRow" + (show ? " expanded" : "")}
            key={r.id}
            ref={show ? focus : null}
            data-platform={r.name}
          >
            <div className="streakHead">
              <button
                className="streakToggle"
                aria-label={r.name + " activity details"}
                aria-expanded={show}
                onClick={() => expand(show ? "" : r.id)}
              >
                <span className="streakLine">
                  <Badge name={r.name} />
                  <span>
                    <strong>{r.name}</strong>
                    <small>
                      {campus
                        ? "In-app practice"
                        : manual
                          ? "Self-reported"
                          : r.name === "GitHub"
                            ? "Public pushes"
                            : "Accepted submissions"}
                    </small>
                  </span>
                </span>
                <span className="streakCounts">
                  <b>
                    <Flame size={17} className="streakFire" />
                    {known ? count(r.current) : "—"}
                  </b>
                  <small>
                    {known ? "Best · " + count(r.best) : "Awaiting refresh"}
                  </small>
                </span>
                <span className="streakTrend">
                  <Week row={r} today={today} />
                  <small>
                    {active
                      ? "Active today"
                      : r.last === today - 1
                        ? "Active yesterday"
                        : r.last
                          ? "Last · " + label(r.last)
                          : "Last 7 days"}
                  </small>
                </span>
                <ChevronDown className="streakChevron" size={17} />
              </button>
              <div className="streakActions">
                {campus ? (
                  <button className="linebtn" onClick={() => go("Quiz studio")}>
                    Practise <ArrowRight size={15} />
                  </button>
                ) : manual ? (
                  <button
                    className={active ? "linebtn logged" : "linebtn"}
                    disabled={busy}
                    aria-label={
                      (active ? "Undo today on " : "Log today on ") + r.name
                    }
                    onClick={() => checkIn(r, a, today)}
                  >
                    {active ? (
                      <>
                        <Check size={15} />
                        Undo today
                      </>
                    ) : (
                      "Log today"
                    )}
                  </button>
                ) : d.demo ? (
                  <small>Sample data</small>
                ) : (
                  <button
                    className="linebtn"
                    disabled={busy || working || !a}
                    onClick={() => a && syncProfile(a)}
                    aria-label={"Refresh " + r.name + " activity"}
                  >
                    <RefreshCw size={15} />
                    {working ? "Checking…" : "Refresh"}
                  </button>
                )}
                {!campus && !manual && (
                  <small>
                    {r.refreshed
                      ? ago(r.refreshed)
                      : r.name === "AtCoder"
                        ? "AtCoder Problems"
                        : "Public feed"}
                  </small>
                )}
              </div>
            </div>
            {show && (
              <div className="streakDetail">
                <div className="between">
                  <strong>Last 14 days</strong>
                  <small>
                    {r.recent.length} active ·{" "}
                    {known
                      ? r.total + " recorded overall"
                      : "Refresh to load history"}
                  </small>
                </div>
                <div className="streakCalendar">
                  {Array.from({ length: 14 }, (_, idx) => {
                    const date = today - 13 + idx,
                      yes = r.recent.includes(date);
                    const body = (
                      <>
                        <span>
                          {idx === 13
                            ? "Today"
                            : label(date).split(",")[0].slice(0, 3)}
                        </span>
                        <b>{new Date(date * dayMs).getUTCDate()}</b>
                        <i>{yes ? <Check size={14} /> : "·"}</i>
                      </>
                    );
                    const name =
                      r.name +
                      " · " +
                      label(date) +
                      (yes ? " · Active" : " · No activity recorded");
                    return manual ? (
                      <button
                        type="button"
                        key={date}
                        title={name}
                        aria-label={name}
                        disabled={busy}
                        aria-pressed={yes}
                        onClick={() => checkIn(r, a, date)}
                      >
                        {body}
                      </button>
                    ) : (
                      <span
                        key={date}
                        title={name}
                        aria-label={name}
                        className={yes ? "done" : ""}
                      >
                        {body}
                      </span>
                    );
                  })}
                </div>
                <p>{description}</p>
                {a && (
                  <div className="streakMeta">
                    <span>
                      @{a.detail} · {a.opens || 0} opens from SkillTrail
                      {a.sync && " · " + activityText(a)}
                    </span>
                    {site?.profile && (
                      <a
                        href={site.profile}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => act("platformOpen", { id: r.id })}
                      >
                        Profile <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      {intro && (
        <p className="streakBlurb">
          Choose a platform below and save your username to start another
          streak.
        </p>
      )}
      <small className="weekCaption">
        Select a platform row to see 14 days. Public feeds can lag. Current and
        best streaks use recorded days and may differ from the platform’s own
        calendar.
      </small>
    </Card>
  );
}
