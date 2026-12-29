import { profileState } from "./progress";
import { Radio } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ChevronRight,
  CircleCheck,
  CodeXml,
  Flame,
  History,
  Layers,
  Rocket,
  Trophy,
} from "lucide-react";
import { api, useApp, when, Field, Form, Modal, type Obj } from "./core";
import { PlatformLogo, Platforms } from "./kit";
import { Streaks } from "./streaks";
import { Results } from "./results";
import { catalog } from "../server/library.mjs";
import { destination } from "../server/platforms.mjs";
import {
  allResults,
  campusHistory,
  codingSites,
  contestHistory,
  contestURL,
  contestsFor,
  courseSites,
  hackSites,
  registration,
  upcomingEvents,
  type Result,
} from "./history";
import "./opportunities.css";

const sections = [
  ["", "All in one", Layers, "#00796b"],
  ["coding", "Coding platforms", CodeXml, "#265ec6"],
  ["hackathons", "Hackathons", Rocket, "#7841b5"],
  ["courses", "Courses", BookOpen, "#b04722"],
  ["activity", "Activity & results", History, "#14687d"],
  ["profiles", "Profiles & streaks", Flame, "#af3c62"],
] as const;
const calendars = new Map(
  Object.entries({
    CodeChef: "https://www.codechef.com/contests",
    LeetCode: "https://leetcode.com/contest/",
    Codeforces: "https://codeforces.com/contests",
    HackerRank: "https://www.hackerrank.com/contests",
    HackerEarth: "https://www.hackerearth.com/challenges/",
    AtCoder: "https://atcoder.jp/contests/",
    GeeksforGeeks: "https://www.geeksforgeeks.org/contests/",
    Kaggle: "https://www.kaggle.com/competitions",
  }),
);
const tones = new Map(
  Object.entries({
    CodeChef: "#995423",
    LeetCode: "#ad6607",
    Codeforces: "#2855bb",
    HackerRank: "#057458",
    HackerEarth: "#4b46bd",
    AtCoder: "#334b69",
    GitHub: "#674092",
    Codolio: "#ae3e30",
    GeeksforGeeks: "#167539",
    Kaggle: "#02749b",
    Unstop: "#264baf",
    Devfolio: "#0875b9",
    NPTEL: "#8f2634",
    "Skill India": "#c14d1c",
  }),
);
const accent = (color: string) => ({ "--accent": color }) as CSSProperties;
const tone = (site: string) => accent(tones.get(site) || "#127272");
const dayFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const stamp = (t: number) => dayFormat.format(t);
const total = (n: number | null) =>
  n == null ? "—" : n.toLocaleString("en-IN");

function useSchedule(enabled: boolean) {
  const { d } = useApp();
  const [feed, update] = useState<Obj>();
  const active = enabled && !d.demo && !d.tour;
  useEffect(() => {
    if (!active) return;
    const c = new AbortController();
    let busy = false,
      last = 0;
    async function read() {
      if (busy || document.hidden || Date.now() - last < 60000) return;
      if (navigator.onLine === false) {
        update({ events: [], unavailable: true });
        return;
      }
      busy = true;
      try {
        const result = await api(
          "contestSchedule",
          { actor: d.me.id },
          c.signal,
        );
        if (!Array.isArray(result.events)) throw Error();
        if (!c.signal.aborted) {
          last = Date.now();
          update(result);
        }
      } catch {
        if (!c.signal.aborted) update({ events: [], unavailable: true });
      } finally {
        busy = false;
      }
    }
    void read();
    const timer = window.setInterval(read, 600000);
    document.addEventListener("visibilitychange", read);
    window.addEventListener("online", read);
    return () => {
      document.removeEventListener("visibilitychange", read);
      window.removeEventListener("online", read);
      c.abort();
      window.clearInterval(timer);
    };
  }, [active, d.me.id]);
  return active ? feed : { events: [], preview: true };
}

export function Registration({ event: e, now }: { event: Obj; now: number }) {
  const { act, d, busy } = useApp();
  const [confirming, confirm] = useState(false);
  const state = registration(e, now);
  if (state === "Registered")
    return (
      <span className="registered regText">
        <CircleCheck />
        Registered
      </span>
    );
  if (state !== "Register") return <span className="oppStatus">{state}</span>;
  const label = "Register for " + e.title;
  return (
    <>
      {e.link ? (
        <a
          className="oppRegister"
          aria-label={label}
          title={"Open " + new URL(e.link).hostname}
          href={e.link}
          target="_blank"
          rel="noreferrer"
          onClick={(ev) => {
            if (registration(e, Date.now()) !== "Register") ev.preventDefault();
          }}
        >
          Register <ArrowUpRight />
        </a>
      ) : (
        <button
          className="oppRegister"
          aria-label={label}
          onClick={() => confirm(true)}
        >
          Register <ChevronRight />
        </button>
      )}
      {e.link && !e.external && (
        <button className="oppDetails" onClick={() => confirm(true)}>
          Confirm at KIT
        </button>
      )}
      {confirming && (
        <Modal title="Record registration" close={() => confirm(false)}>
          <Form
            submit="Confirm registration"
            blocked={busy}
            onSave={async (v) => {
              const res = await act(
                "respond",
                {
                  id: e.id,
                  status: "Registered",
                  remind: !!v.remind,
                  offset: e.mine?.offset || d.me.prefs?.lead || 30,
                },
                "Registration recorded",
              );
              if (res.error) throw Error(res.error);
              confirm(false);
            }}
          >
            <strong>{e.title}</strong>
            <p>
              {e.platform} · {when(e.starts, true)} IST
            </p>
            <p>
              Complete the organizer’s registration first. This saves your
              response for KIT. Staff confirm attendance after the event.
            </p>
            {e.link && (
              <a href={e.link} target="_blank" rel="noreferrer">
                Open registration page <ArrowUpRight />
              </a>
            )}
            <Field
              type="checkbox"
              name="confirmed"
              required
              label="I have registered with the organizer"
            />
            <Field
              type="checkbox"
              name="remind"
              value={e.mine?.remind}
              label={
                "Remind me " +
                (e.mine?.offset || d.me.prefs?.lead || 30) +
                " minutes before the start"
              }
            />
          </Form>
        </Modal>
      )}
    </>
  );
}

function Previous({
  rows,
  label,
  expanded = false,
}: {
  rows: Result[];
  label: string;
  expanded?: boolean;
}) {
  const { go } = useApp();
  const [limit, more] = useState(5);
  if (!rows.length) return null;
  return (
    <details className="oppPast" open={expanded}>
      <summary>
        {label} · {rows.length}
      </summary>
      <ul>
        {rows.slice(0, limit).map((r) => {
          const url = contestURL(r);
          return (
            <li key={r.source + r.platform + r.id}>
              <PlatformLogo name={r.platform} />
              <div className="grow">
                {r.source === "KIT" ? (
                  <button
                    className="oppTitle"
                    onClick={() => go("My events", r.id)}
                  >
                    <strong>{r.title}</strong>
                  </button>
                ) : url ? (
                  <a href={url} target="_blank" rel="noreferrer">
                    {r.title} <ArrowUpRight />
                  </a>
                ) : (
                  <strong>{r.title}</strong>
                )}
                <small>
                  {r.platform} · {when(r.at)} ·{" "}
                  {r.source === "KIT" ? "KIT · " + r.status : r.status}
                </small>
              </div>
              <b>
                {[
                  r.attempted != null ? r.attempted + " attempted" : "",
                  r.solved != null ? r.solved + " solved" : "",
                  r.rank ? "Rank #" + total(r.rank) : "",
                  r.rating != null ? "Rating " + r.rating : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </b>
            </li>
          );
        })}
      </ul>
      {limit < rows.length && (
        <button className="text" onClick={() => more(limit + 5)}>
          Show more results
        </button>
      )}
    </details>
  );
}

function EventRows({ events, now }: { events: Obj[]; now: number }) {
  const limit = 3 + events.filter((e) => e.starts <= now).length;
  const { go } = useApp();
  const [expanded, show] = useState(false);
  if (!events.length) return null;
  return (
    <>
      <ul className="oppList">
        {events.slice(0, expanded ? events.length : limit).map((e) => {
          const details = (
            <>
              <strong>{e.title}</strong>
              <small>
                {e.platform} ·{" "}
                {e.external ? "Public contest" : "KIT · " + e.type}
                {e.max > 1 && " · Up to " + e.max + " members"}
              </small>
            </>
          );
          return (
            <li key={e.id} style={tone(e.platform)}>
              <PlatformLogo name={e.platform} />
              {e.external ? (
                <a
                  className="oppTitle"
                  target="_blank"
                  rel="noreferrer"
                  href={e.link}
                >
                  {details}
                </a>
              ) : (
                <button
                  className="oppTitle"
                  onClick={() => go("Discover", e.id)}
                >
                  {details}
                </button>
              )}
              <div className="oppTime">
                <strong>{when(e.starts, true)} IST</strong>
                <small>
                  {now >= e.starts
                    ? "Live · Ends "
                    : e.deadline > now
                      ? "Register by "
                      : "Ends "}
                  {stamp(now < e.deadline ? e.deadline : e.ends)}
                </small>
              </div>
              <div className="oppAction">
                <Registration event={e} now={now} />
                {!e.external &&
                  (!e.link || registration(e, now) !== "Register") && (
                    <button
                      className="oppDetails"
                      onClick={() => go("Discover", e.id)}
                    >
                      View details
                    </button>
                  )}
              </div>
            </li>
          );
        })}
      </ul>
      {events.length > limit && (
        <button
          className="text oppMore"
          aria-expanded={expanded}
          onClick={() => show(!expanded)}
        >
          {expanded ? "Show fewer" : "Show all " + events.length + " events"}
        </button>
      )}
    </>
  );
}

function SourceLinks({
  sites,
  contests = false,
}: {
  sites: string[];
  contests?: boolean;
}) {
  const { d, act } = useApp();
  return (
    <div className="oppSources">
      {sites.map((site) => {
        const target = destination(site)!;
        const account = d.items.find(
          (x) =>
            x.member === d.me.id && x.kind === "Account" && x.name === site,
        );
        return (
          <a
            key={site}
            href={contests ? calendars.get(site) : target.content}
            style={tone(site)}
            target="_blank"
            rel="noreferrer"
            onClick={() => {
              if (account) void act("platformOpen", { id: account.id });
            }}
          >
            <PlatformLogo name={site} />
            {site}
            <ArrowUpRight />
          </a>
        );
      })}
    </div>
  );
}

function FeedNote({ feed }: { feed?: Obj }) {
  return (
    <small role="status">
      {!feed ? (
        "Checking public contests…"
      ) : feed.preview ? (
        "Sample KIT schedule"
      ) : feed.unavailable ? (
        "Public dates unavailable. Showing KIT events only."
      ) : (
        <>
          Public dates from{" "}
          <a
            href="https://contest-hive.github.io/docs/platforms/all"
            target="_blank"
            rel="noreferrer"
          >
            Contest Hive
          </a>{" "}
          ·{" "}
          {feed.stale
            ? "Last saved update"
            : feed.partial
              ? "Partial update"
              : "Updated"}{" "}
          {stamp(feed.updated)} IST
        </>
      )}
    </small>
  );
}
// Keep the overview compact. Full history, external resources and the
// course catalogue live in their respective tabs.
function Overview({
  events,
  rows,
  feed,
  now,
}: {
  events: Obj[];
  rows: Result[];
  feed?: Obj;
  now: number;
}) {
  const { d, go, open, checks } = useApp();
  const [expanded, more] = useState(false);
  const [filter, choose] = useState("");
  const accounts = d.items.filter(
    (a) => a.kind === "Account" && a.member === d.me.id,
  );
  const history = contestHistory(rows, d.events);
  const stats = contestsFor(history, events, now);
  const enrolled = (e: Obj) => e.mine?.status === "Registered";
  const types = [...new Set<string>(events.map((e) => e.type))];
  if (filter && !["registered", "live", ...types].includes(filter))
    types.push(filter);
  const schedule = events.filter(
    (e) =>
      !filter ||
      (filter === "registered"
        ? enrolled(e)
        : filter === "live"
          ? e.starts <= now
          : e.type === filter),
  );
  const hackathons = rows.filter(
    (r) =>
      r.source === "KIT" &&
      ["Hackathon", "Project competition"].includes(r.eventType || "") &&
      r.status === "Attended",
  ).length;
  const courses = catalog.filter((c) =>
    c.lessons.every((l) => d.me.lessons?.[l.id]),
  ).length;
  const routes = [
    {
      title: "Coding contests",
      count: total(stats.attended),
      text: "attended",
      action: "coding",
      Icon: Trophy,
      color: "#225fba",
      sub:
        stats.solved == null
          ? "Solves unavailable"
          : total(stats.solved) +
            (stats.unknown ? " known" : "") +
            " contest solves",
    },
    {
      title: "Hackathons & projects",
      count: total(hackathons),
      text: "verified",
      action: "hackathons",
      Icon: Rocket,
      color: "#7740bc",
      sub:
        events.filter((e) =>
          ["Hackathon", "Project competition"].includes(e.type),
        ).length + " open or upcoming",
    },
    {
      title: "Course progress",
      count: total(courses),
      text: "of " + catalog.length + " complete",
      action: "courses",
      Icon: BookOpen,
      color: "#007563",
      sub:
        catalog.flatMap((c) => c.lessons).filter((l) => d.me.lessons?.[l.id])
          .length + " lessons finished",
    },
  ];
  return (
    <>
      <div className="pulsePaths">
        {routes.map(({ title, count, text, action, Icon, color, sub }) => (
          <button
            key={action}
            className="pulsePath"
            style={accent(color)}
            onClick={() => go("Platform Hub", action)}
          >
            <span className="pathGlyph">
              <Icon size={22} />
            </span>
            <span className="pathName">{title}</span>
            <ArrowRight size={17} />
            <span className="pathCount">
              <b>{count}</b> {text}
            </span>
            <small>{sub}</small>
          </button>
        ))}
      </div>
      <section
        className="oppBlock pulseTable"
        style={accent("#027969")}
        aria-label="Platform tracker"
      >
        <div className="oppHeader">
          <h2>
            <Radio />
            Platform tracker
          </h2>
          <button
            className="text"
            onClick={() => go("Platform Hub", "activity")}
          >
            Full history <ArrowRight size={16} />
          </button>
        </div>
        {accounts.length ? (
          <>
            <div className="pulseGrid columnNames" aria-hidden="true">
              <span>Account</span>
              <span>Tracking</span>
              <span>Last update · IST</span>
              <span>Public activity</span>
              <span>Next contest · IST</span>
            </div>
            {accounts.slice(0, expanded ? accounts.length : 4).map((a) => {
              const state = profileState(a, !!d.clist);
              const syncing =
                checks[a.id + "/" + a.name + "/" + a.detail] === "Checking…";
              const next = events.find(
                (e) => e.type === "Coding contest" && e.platform === a.name,
              );
              const publicCount =
                a.historyAt || a.rounds?.length ? a.rounds?.length || 0 : null;
              const activity =
                a.sync?.repositories != null
                  ? (a.sync.pushes ?? "—") + " pushes"
                  : a.sync?.solved != null
                    ? a.sync.solved + " solved"
                    : publicCount !== null
                      ? publicCount + " contests"
                      : "—";
              return (
                <button
                  className="pulseGrid pulseRow"
                  key={a.id}
                  onClick={() => go("Platform Hub", "activity/" + a.name)}
                  aria-label={"View " + a.name + " results"}
                >
                  <span className="pulseWho">
                    <PlatformLogo name={a.name} />
                    <span>
                      <strong>{a.name}</strong>
                      <small>@{a.detail}</small>
                    </span>
                  </span>
                  <span
                    className="sourcePip"
                    data-tone={syncing ? "info" : state.tone}
                    title={state.note}
                  >
                    {syncing ? "Checking…" : state.label}
                  </span>
                  <span
                    title={
                      state.last ? when(state.last, true) + " IST" : state.note
                    }
                  >
                    <small>Last update · IST</small>
                    {state.last ? stamp(state.last) : "—"}
                  </span>
                  <span>
                    <small>Public activity</small>
                    {activity}
                  </span>
                  <span title={next?.title}>
                    <small>Next contest · IST</small>
                    {next
                      ? next.starts <= now
                        ? "Live now"
                        : stamp(next.starts)
                      : !feed && calendars.has(a.name)
                        ? "Checking…"
                        : "—"}
                  </span>
                  <ChevronRight size={17} />
                </button>
              );
            })}
            <div className="pulseNote">
              <small>
                Select an account to see its records. A dash means data is
                unavailable.
              </small>
              {accounts.length > 4 && (
                <button
                  className="text"
                  aria-expanded={expanded}
                  onClick={() => more(!expanded)}
                >
                  {expanded
                    ? "Show fewer"
                    : "All " + accounts.length + " accounts"}
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="pulseEmpty">
            <div className="pulseStack">
              {["Codeforces", "CodeChef", "LeetCode"].map((n) => (
                <PlatformLogo key={n} name={n} />
              ))}
            </div>
            <div>
              <strong>Start with a public username</strong>
              <small>
                Bring your available contest history and practice into
                SkillTrail.
              </small>
            </div>
            <button className="linebtn" onClick={() => open("Account")}>
              Connect account <ArrowRight size={15} />
            </button>
          </div>
        )}
      </section>
      <section
        className="oppBlock"
        aria-label="Combined schedule"
        style={accent("#3056a6")}
      >
        <div className="oppHeader">
          <h2>
            <CalendarClock />
            Event schedule
          </h2>
          <select
            aria-label="Schedule filter"
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All events</option>
            <option value="live">Live now</option>
            <option value="registered">Registered at KIT</option>
            {types.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </div>
        {schedule.length ? (
          <EventRows key={filter} events={schedule} now={now} />
        ) : (
          <p className="oppEmpty">
            {!feed
              ? "Checking schedules…"
              : filter
                ? "No matches for this filter."
                : "There are no events on the current schedule."}
          </p>
        )}
        <div className="oppFoot">
          <FeedNote feed={feed} />
          <button className="text" onClick={() => go("Calendar")}>
            Campus calendar <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </>
  );
}

function Coding({
  events,
  rows,
  feed,
  site,
  now,
}: {
  events: Obj[];
  rows: Result[];
  feed?: Obj;
  site: string;
  now: number;
}) {
  const { go, d, open } = useApp();

  const past = contestHistory(rows, d.events);
  const schedule = events.filter((e) => e.type === "Coding contest");
  const sites = [
    ...new Set([
      ...codingSites,
      ...past.map((r) => r.platform),
      ...schedule.map((e) => e.platform),
    ]),
  ];
  const scope = sites.includes(site) ? site : "";
  const stats = contestsFor(past, schedule, now, scope);
  const next = stats.next;
  const profiles = d.items.filter(
    (a) => a.member === d.me.id && a.kind === "Account",
  );
  const account = profiles.find((a) => a.name === scope);
  const choose = (name: string) =>
    go("Platform Hub", name ? "site/" + name : "coding");
  const view = () => go("Platform Hub", "activity/" + scope);
  const summary = sites
    .map((name) => ({ name, ...contestsFor(past, schedule, now, name) }))
    .sort(
      (a, b) => b.attended - a.attended || Number(!!b.next) - Number(!!a.next),
    );
  return (
    <section
      className="oppBlock oppCoding"
      aria-label="Coding contests"
      style={accent("#2456b5")}
    >
      <div className="oppHeader">
        <h2>
          {scope ? <PlatformLogo name={scope} /> : <CodeXml />}
          {scope || "Coding contests"}
        </h2>
        <select
          aria-label="Coding platform"
          value={scope}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All platforms</option>
          {sites.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="oppNumbers">
        <button onClick={view}>
          <span>
            <Trophy />
            Contests attended
          </span>
          <b>{total(stats.attended)}</b>
          <small>
            {stats.verified} KIT · {stats.public} public · {stats.personal}{" "}
            personal
          </small>
        </button>
        <button onClick={view}>
          <span>
            <CircleCheck />
            Problems solved
          </span>
          <b>{total(stats.solved)}</b>
          <small>
            {stats.unknown
              ? "Missing counts for " + stats.unknown + " of " + stats.attended
              : "From contest results"}
          </small>
        </button>
        <div className="oppNext">
          <span>
            <CalendarClock />
            Next contest
          </span>
          {next ? (
            <div>
              <PlatformLogo name={next.platform} />
              <div>
                <strong>{next.title}</strong>
                <small>
                  {next.platform} · {stamp(next.starts)} IST
                </small>
                <div className="oppAction">
                  <Registration key={next.id} event={next} now={now} />
                  {!next.external && (
                    <button
                      className="oppDetails"
                      onClick={() => go("Discover", next.id)}
                    >
                      Details
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <strong>
                {feed ? "No upcoming date listed" : "Checking dates…"}
              </strong>
            </div>
          )}
        </div>
      </div>
      <EventRows
        key={scope}
        events={stats.events.filter((e) => e.id !== next?.id)}
        now={now}
      />
      {feed && !next && (!scope || calendars.has(scope)) && (
        <div className="oppFoot">
          <small>Check the organizer’s calendar for new dates.</small>
          <SourceLinks
            contests
            sites={scope ? [scope] : ["CodeChef", "LeetCode", "Codeforces"]}
          />
        </div>
      )}
      <div className="oppFoot">
        <FeedNote feed={feed} />
        <button className="text" onClick={view}>
          View results <ArrowRight />
        </button>
      </div>
      {scope ? (
        <div className="oppFoot oppSingle">
          <button className="text" onClick={() => choose("")}>
            All coding platforms
          </button>
          {codingSites.includes(scope) && (
            <button
              className="text"
              onClick={() => open("Account", account || { name: scope })}
            >
              {account ? "Manage @" + account.detail : "Link " + scope}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="oppHeading">
            <h3>By platform</h3>
          </div>
          <div className="oppCompare">
            {summary.map((x) => (
              <button
                key={x.name}
                style={tone(x.name)}
                onClick={() => choose(x.name)}
              >
                <span>
                  <PlatformLogo name={x.name} />
                  <strong>{x.name}</strong>
                  <ChevronRight />
                </span>
                <b>
                  {x.attended} attended · {total(x.solved)} solved
                </b>
                <small>
                  {x.next
                    ? "Next · " + stamp(x.next.starts) + " IST"
                    : feed
                      ? "No upcoming date listed"
                      : "Checking dates…"}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      <Previous
        key={"past/" + scope}
        rows={stats.past}
        label="Past contests"
        expanded={!!scope}
      />
      <small className="oppNote">
        Totals include verified KIT contests, public rounds and self-reported
        entries. Only KIT verification earns contest points. A dash means solve
        counts are unavailable.
      </small>
    </section>
  );
}

function Hackathons({
  events,
  now,
  rows,
}: {
  events: Obj[];
  now: number;
  rows: Result[];
}) {
  const items = events.filter(
    (e) => e.type === "Hackathon" || e.type === "Project competition",
  );
  return (
    <section
      className="oppBlock"
      aria-label="Hackathons"
      style={accent("#783cb2")}
    >
      <div className="oppHeader">
        <h2>
          <Rocket />
          Hackathons <span>{items.length}</span>
        </h2>
        <SourceLinks sites={hackSites} />
      </div>
      {items.length ? (
        <EventRows events={items} now={now} />
      ) : (
        <p className="oppEmpty">
          No upcoming KIT hackathons. Explore open challenges on Unstop or
          Devfolio.
        </p>
      )}
      <Previous
        rows={rows.filter((r) =>
          r.source === "KIT"
            ? r.eventType === "Hackathon" ||
              r.eventType === "Project competition"
            : hackSites.includes(r.platform),
        )}
        label="Past hackathons and projects"
      />
    </section>
  );
}

function Courses({
  events,
  now,
  rows,
}: {
  events: Obj[];
  now: number;
  rows: Result[];
}) {
  const { go, d, open } = useApp();
  const done = d.me.lessons || {};
  const mine = d.items.filter(
    (x) => x.kind === "Course" && x.member === d.me.id,
  );
  const items = events.filter(
    (e) => e.type === "Course" || e.type === "Certification",
  );
  return (
    <section
      className="oppBlock"
      aria-label="Courses"
      style={accent("#b14a22")}
    >
      <div className="oppHeader">
        <h2>
          <BookOpen />
          Courses <span>{catalog.length + items.length + mine.length}</span>
        </h2>
        <SourceLinks sites={courseSites} />
      </div>
      {!!items.length && <EventRows events={items} now={now} />}
      <div className="oppHeading">
        <h3>Course library</h3>
        <button className="text" onClick={() => go("Course library")}>
          Open library <ArrowRight />
        </button>
      </div>
      <div className="oppBooks">
        {catalog.map((c) => {
          const count = c.lessons.filter((l) => done[l.id]).length;
          return (
            <button
              key={c.id}
              style={accent(c.color)}
              onClick={() => go("Course library", c.id)}
            >
              <span style={{ background: c.color }}>{c.badge}</span>
              <div>
                <strong>{c.name}</strong>
                <small>
                  {count} / {c.lessons.length} lessons ·{" "}
                  {count === c.lessons.length
                    ? "Review"
                    : count
                      ? "Continue"
                      : "Start"}
                </small>
                <progress
                  value={count}
                  max={c.lessons.length}
                  aria-label={c.name + " lessons"}
                />
              </div>
            </button>
          );
        })}
      </div>
      <div className="oppHeading">
        <h3>My courses</h3>
        <button className="text" onClick={() => open("Course")}>
          Add course
        </button>
      </div>
      {mine.map((c) => (
        <div className="oppFoot" key={c.id}>
          <button className="text" onClick={() => open("Course", c)}>
            {c.name} · {c.progress}%
          </button>
          {c.link && (
            <a href={c.link} rel="noreferrer" target="_blank">
              Open course <ArrowUpRight />
            </a>
          )}
        </div>
      ))}
      {!mine.length && (
        <small>
          Track courses from other providers in your Skill passport.
        </small>
      )}
      <Previous
        rows={rows.filter((r) =>
          r.source === "KIT"
            ? r.eventType === "Course" || r.eventType === "Certification"
            : courseSites.includes(r.platform),
        )}
        label="Past courses and certifications"
      />
    </section>
  );
}

export function LearnerHub() {
  const { id, go, d } = useApp();
  const site = id.startsWith("site/") ? id.slice(5) : "";
  const tab =
    id.startsWith("activity/") || id.startsWith("results:")
      ? "activity"
      : site
        ? "coding"
        : sections.some(([key]) => key === id)
          ? id
          : "profiles";
  const coding = tab === "" || tab === "coding";
  const feed = useSchedule(coding);
  const browsing = tab !== "activity" && tab !== "profiles";
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (!browsing) return;
    // Wake at a real deadline or start/end boundary, not on a constant render loop.
    const time = Date.now();
    let wake = time + 600000;
    for (const e of [...d.events, ...(feed?.events || [])]) {
      for (const t of [e.starts, e.ends, e.deadline])
        if (t > time && t < wake) wake = t;
    }
    const refresh = () => set(Date.now());
    const timer = window.setTimeout(refresh, wake - time + 10);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [browsing, d.events, feed?.updated, now]);
  const time = Date.now();
  const events = browsing
    ? upcomingEvents(d.events, feed?.events || [], time)
    : [];
  const rows = browsing
    ? allResults(
        d.items.filter((x) => x.kind === "Account" && x.member === d.me.id),
        campusHistory(d.events, undefined, time),
      )
    : [];
  return (
    <>
      <div className="oppNav" role="group" aria-label="Platform Hub sections">
        {sections.map(([key, label, Icon, color]) => (
          <button
            key={key}
            style={accent(color)}
            aria-pressed={tab === key}
            onClick={() => go("Platform Hub", key)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
      {!tab && <Overview events={events} rows={rows} feed={feed} now={time} />}
      {tab === "coding" && (
        <Coding
          events={events}
          now={time}
          rows={rows}
          site={site}
          feed={feed}
        />
      )}
      {tab === "hackathons" && (
        <Hackathons events={events} now={time} rows={rows} />
      )}
      {tab === "courses" && <Courses events={events} now={time} rows={rows} />}
      {tab === "activity" && (
        <Results
          key={id}
          initial={id.startsWith("activity/") ? id.slice(9) : ""}
        />
      )}
      {tab === "profiles" && (
        <>
          <Streaks />
          <Platforms />
        </>
      )}
    </>
  );
}
