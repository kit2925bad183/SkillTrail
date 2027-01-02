import { weekSummary } from "./progress";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  CodeXml,
  Download,
  Flame,
  GraduationCap,
  Layers,
  Medal,
  Printer,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import {
  useApp,
  Title,
  isStudent,
  className,
  saveFile,
  csv,
  type Obj,
} from "./core";
import { PlatformLogo } from "./kit";
import { destination } from "../server/platforms.mjs";
import {
  allResults,
  campusHistory,
  contestHistory,
  contestsFor,
  type Result,
} from "./history";
import { activity, classRows, dayLabel, due, monday } from "./map-data";
import { Sheets } from "./sheets";
import "./skill-map.css";

const labels: Record<string, string> = {
  Teacher: "Your classes",
  HoD: "Department progress",
  Principal: "College participation",
  Dean: "Academic progress",
  Administrator: "College overview",
  "Class Rep": "Your class",
};
const tabs = [
  ["Progress", Activity],
  ["Question sheets", Layers],
  ["Interview prep", Clock3],
  ["Portfolio", Medal],
  ["Class insights", Users],
] as const;
export function SkillMap() {
  const { d, id, go } = useApp(),
    learner = isStudent(d.me),
    rep = d.me.role === "Class Rep";
  const [capture, setCapture] = useState(
    id.startsWith("capture/") ? id.slice(8) : "",
  );
  const [tab, change] = useState(
    capture || id === "sheets"
      ? 1
      : learner
        ? id === "interview"
          ? 2
          : id === "portfolio"
            ? 3
            : 0
        : 4,
  );
  const [filter, filterBy] = useState("");
  const select = (n: number, next = "") => {
    setCapture("");
    filterBy(next);
    change(n);
    window.scrollTo(0, 0);
  };
  const profiles = d.items.filter(
    (x) => x.kind === "Account" && x.member === d.me.id,
  );
  const results = learner
    ? contestHistory(allResults(profiles, campusHistory(d.events)), d.events)
    : [];
  const log = learner ? activity(d, results) : null;
  const book: Obj[] = d.me.notebook || [];
  const dueCount = book.filter((q) => due(q, d.streaks?.today)).length;
  return (
    <div className="smap">
      <Title
        title="Skill Map"
        sub={
          learner
            ? "Your coding activity, practice and projects in one place."
            : labels[d.me.role] + " · KIT Coimbatore"
        }
      >
        <button className="linebtn" onClick={() => go("Platform Hub")}>
          <CodeXml /> Platform Hub
        </button>
        <button
          className="primary"
          onClick={() => go(learner ? "Quiz studio" : "Reports")}
        >
          {learner ? "Start a quiz" : "View reports"} <ArrowRight />
        </button>
      </Title>
      <div role="group" className="smNav" aria-label="Skill Map sections">
        {tabs.map(
          ([label, Icon], i) =>
            (learner ? i !== 4 || rep : [1, 4].includes(i)) && (
              <button
                key={i}
                aria-pressed={tab === i}
                onClick={() => select(i)}
              >
                <Icon />
                {label}
                {i === 1 && dueCount > 0 && <b>{dueCount}</b>}
              </button>
            ),
        )}
      </div>
      {tab === 0 && log && (
        <Progress
          log={log}
          book={book}
          results={results}
          profiles={profiles}
          select={select}
        />
      )}
      {(tab === 1 || tab === 2) && (
        <Sheets
          key={tab + filter}
          capture={capture}
          start={filter}
          interview={tab === 2}
        />
      )}
      {tab === 3 && log && (
        <Portfolio profiles={profiles} log={log} book={book} />
      )}
      {tab === 4 && <Insights sheets={() => select(1)} />}
    </div>
  );
}
type Summary = ReturnType<typeof activity>;
function Panel({
  title,
  extra,
  children,
  style = "",
}: {
  title: string;
  extra?: ReactNode;
  children: ReactNode;
  style?: string;
}) {
  return (
    <section className={"smPanel " + style}>
      <header>
        <h2>{title}</h2>
        {extra}
      </header>
      {children}
    </section>
  );
}
function Stats({ items }: { items: [string, number | string, string][] }) {
  return (
    <div className="smStats">
      {items.map(([label, value, detail]) => (
        <div key={label}>
          <b>{label}</b>
          <strong>{value}</strong>
          <small>{detail}</small>
        </div>
      ))}
    </div>
  );
}
function Meter({ n, total = 100 }: { n: number; total?: number }) {
  return (
    <div className="smMeter">
      <i
        style={{ width: Math.min(100, total ? (n * 100) / total : 0) + "%" }}
      />
    </div>
  );
}
function Heatmap({ data }: { data: Summary }) {
  const { log, today } = data;
  const [length, setLength] = useState(182),
    [selected, pick] = useState(today);
  const wrap = useRef<HTMLDivElement>(null);
  const start = today - length + 1,
    first = monday(start),
    weeks = Math.floor((today - first) / 7) + 1;
  useEffect(() => {
    if (wrap.current) wrap.current.scrollLeft = wrap.current.scrollWidth;
  }, [length, today]);
  const date = Math.max(start, Math.min(today, selected));
  const hint = (i: number) =>
    dayLabel(i) + " · " + (log.get(i)?.size || 0) + " activities";
  const month = (n: number) =>
    new Date(n * 86400000).toLocaleString("en-IN", {
      month: "short",
      timeZone: "UTC",
    });
  return (
    <Panel
      title="Activity calendar"
      style="smHeat"
      extra={
        <select
          aria-label="Activity period"
          value={length}
          onChange={(e) => setLength(+e.target.value)}
        >
          <option value={84}>12 weeks</option>
          <option value={182}>26 weeks</option>
          <option value={365}>365 days</option>
        </select>
      }
    >
      <div className="smCalendar" ref={wrap}>
        <div
          style={{
            gridTemplateColumns: "repeat(" + weeks + ",minmax(11px,1fr))",
          }}
        >
          {Array.from({ length: weeks }, (_, i) => {
            const day = first + i * 7;
            return (
              <div key={day}>
                <small>
                  {(!i || month(day) !== month(day - 7)) && i < weeks - 1
                    ? month(day)
                    : ""}
                </small>
                {Array.from({ length: 7 }, (_, j) => {
                  const n = day + j;
                  return n < start || n > today ? (
                    <span key={n} />
                  ) : (
                    <button
                      key={n}
                      title={hint(n)}
                      aria-label={hint(n)}
                      tabIndex={date === n ? 0 : -1}
                      aria-pressed={date === n}
                      data-score={Math.min(4, log.get(n)?.size || 0)}
                      onClick={() => pick(n)}
                      onKeyDown={(e) => {
                        const delta: Record<string, number> = {
                          ArrowUp: -1,
                          ArrowDown: 1,
                          ArrowLeft: -7,
                          ArrowRight: 7,
                        };
                        if (delta[e.key]) {
                          e.preventDefault();
                          const next = Math.min(
                            today,
                            Math.max(start, n + delta[e.key]),
                          );
                          pick(next);
                          requestAnimationFrame(() =>
                            wrap.current
                              ?.querySelector<HTMLButtonElement>(
                                "[aria-pressed=true]",
                              )
                              ?.focus(),
                          );
                        }
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <div className="smLegend">
        <small>
          {Array.from(log.keys()).filter((x) => x >= start).length} active days
          · Mon to Sun ↓
        </small>
        <small>
          Less{" "}
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} data-score={i} />
          ))}{" "}
          More
        </small>
      </div>
      <div className="smDay" aria-live="polite">
        <strong>{dayLabel(date)}</strong>
        <div>
          {[...(log.get(date) || [])].map((t) => (
            <small key={t}>{t}</small>
          ))}
          {!log.has(date) && <small>No activity recorded</small>}
        </div>
      </div>
    </Panel>
  );
}

function Progress({
  log,
  book,
  results,
  profiles,
  select,
}: {
  log: Summary;
  book: Obj[];
  results: Result[];
  profiles: Obj[];
  select: (n: number, s?: string) => void;
}) {
  const { d, go, act, busy } = useApp();
  const [site, setSite] = useState("");
  const sites = [
    ...new Set<string>([
      ...d.streaks.rows.map((r: Obj) => r.name),
      ...results.map((r) => r.platform),
      ...book.map((r) => r.platform),
    ]),
  ];
  const selected = sites.includes(site) ? site : "";
  const data = selected ? activity(d, results, selected) : log;
  const goal = d.me.weeklyTarget || 4;
  const rank = d.ranks.list.find((x: Obj) => x.me);
  const history = contestsFor(results, [], Date.now(), selected);
  const solved = book.filter(
    (q) => q.solved && (!selected || q.platform === selected),
  );
  const dueNow = book
    .filter((q) => due(q, data.today))
    .sort((a, b) => a.review - b.review);
  const topics = [...new Set(solved.map((q) => q.topic))]
    .map((t) => ({ name: t, n: solved.filter((q) => q.topic === t).length }))
    .sort((a, b) => b.n - a.n);
  const cf = profiles.find((x) => x.name === "Codeforces")?.sync;
  const badges = [
    ["First steps", log.total, 1],
    ["Week on fire", log.best, 7],
    ["Problem solver", book.filter((x) => x.solved).length, 25],
    ["Contest regular", rank?.attended || 0, 5],
    ["Quiz century", rank?.solved || 0, 100],
    ["Project maker", d.items.filter((x) => x.kind === "Project").length, 1],
  ] as const;
  return (
    <>
      <div className="smBanner">
        <div>
          <span>
            <Target /> {selected ? "All platforms" : "Weekly goal"} ·{" "}
            {weekSummary(log.week, goal)}
          </span>
          <h2>
            {log.week} active {log.week === 1 ? "day" : "days"} this week
          </h2>
          <div className="smWeek">
            {["M", "T", "W", "T", "F", "S", "S"].map((v, i) => {
              const n = monday(data.today) + i;
              return (
                <span
                  key={i}
                  className={
                    log.log.has(n) ? "done" : n === data.today ? "today" : ""
                  }
                  role="img"
                  aria-label={
                    dayLabel(n) +
                    (log.log.has(n) ? ", active" : ", no activity recorded")
                  }
                  title={dayLabel(n)}
                >
                  {log.log.has(n) ? <Check /> : v}
                </span>
              );
            })}
          </div>
        </div>
        <label>
          Target per week
          <select
            aria-label="Weekly goal"
            disabled={busy}
            value={goal}
            onChange={(e) =>
              act(
                "weeklyTarget",
                { goal: +e.target.value },
                "Weekly goal saved",
              )
            }
          >
            {[1, 2, 3, 4, 5, 6, 7].map((v) => (
              <option key={v} value={v}>
                {v} {v === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => select(1, dueNow.length ? "Due" : "Daily")}>
          <div>
            <span>
              {dueNow.length ? "Revision queue" : "Today’s challenge"}
            </span>
            <strong>
              {dueNow.length
                ? dueNow.length + " due for review"
                : "Pick a problem"}
            </strong>
          </div>
          <ArrowRight />
        </button>
      </div>
      <div className="smLine">
        <h2>Activity overview</h2>
        <select
          aria-label="Activity platform"
          value={selected}
          onChange={(e) => setSite(e.target.value)}
        >
          <option value="">All platforms</option>
          {sites.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      <Stats
        items={[
          ["Active days", data.total, "Last 365 days"],
          [
            "Current streak",
            data.current + "d",
            "Best run · " + data.best + "d",
          ],
          [
            "Contests attended",
            history.attended,
            history.verified +
              " KIT · " +
              history.public +
              " public · " +
              history.personal +
              " personal",
          ],
          [
            "Contest solves",
            history.solved ?? "—",
            history.unknown
              ? history.unknown + " rounds missing counts"
              : "All recorded rounds",
          ],
        ]}
      />
      <div className="smSplit">
        <Heatmap key={selected} data={data} />
        <Panel
          title="Problem mix"
          extra={
            <button className="text" onClick={() => select(1, "Saved")}>
              Sheets <ChevronRight />
            </button>
          }
        >
          <div className="smBreak">
            {["Easy", "Medium", "Hard"].map((level) => (
              <div key={level}>
                <small>{level}</small>
                <b>{solved.filter((x) => x.level === level).length}</b>
              </div>
            ))}
          </div>
          {topics.slice(0, 4).map((t) => (
            <div key={t.name} className="smBar">
              <span>{t.name}</span>
              <Meter n={t.n} total={solved.length} />
              <b>{t.n}</b>
            </div>
          ))}
          {!solved.length && (
            <p>
              Mark a question solved in your sheets to see your strongest topics
              here.
            </p>
          )}
          <small>Personal sheet solves · all time</small>
        </Panel>
      </div>
      <small>
        Activity includes recorded practice, check-ins, contest history,
        personal solves and reviews. Each day counts once in IST. Only KIT
        verifies attendance.
      </small>
      <div className="smSplit">
        <Panel
          title="Platform breakdown"
          extra={
            <button
              className="text"
              onClick={() => go("Platform Hub", "activity/" + selected)}
            >
              History <ArrowRight />
            </button>
          }
        >
          <div className="smTable">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Days¹</th>
                  <th>Rounds</th>
                  <th>Solves²</th>
                </tr>
              </thead>
              <tbody>
                {sites
                  .filter((n) => !selected || selected === n)
                  .map((n) => {
                    const r = contestsFor(results, [], Date.now(), n);
                    return (
                      <tr key={n}>
                        <td>
                          <button onClick={() => setSite(n)}>
                            {n === "SkillTrail" ? (
                              <Activity />
                            ) : (
                              <PlatformLogo name={n} />
                            )}
                            {n}
                          </button>
                        </td>
                        <td>{activity(d, results, n).total}</td>
                        <td>{r.attended}</td>
                        <td>
                          {r.solved ?? "—"}
                          {r.unknown && r.solved !== null ? "+" : ""}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <small>
            ¹ Last 365 days. ² Recorded contest solves only. + indicates partial
            data.
          </small>
          {cf &&
            (!selected || selected === "Codeforces") &&
            [
              ["Languages · accepted submissions", cf.languages],
              ["Tags · distinct solved problems", cf.topics],
            ].map(([title, rows]) =>
              rows?.length > 0 ? (
                <div key={title}>
                  <h3>Codeforces · {title}</h3>
                  <div className="smTags">
                    {rows.map(([label, n]: [string, number]) => (
                      <span key={label}>
                        {label} · {n}
                      </span>
                    ))}
                  </div>
                  <small>Latest snapshot · {cf.window} submissions</small>
                </div>
              ) : null,
            )}
        </Panel>
        <Panel
          title="KIT quizzes"
          extra={
            <button className="text" onClick={() => go("Quiz studio")}>
              Practise <ArrowRight />
            </button>
          }
        >
          {d.studio.courses.map((c: Obj) => (
            <div className="smBar" key={c.id}>
              <span>{c.name}</span>
              <Meter n={c.solved} total={200} />
              <b>{c.solved} / 200</b>
            </div>
          ))}
          <small>
            Distinct questions answered correctly across all KIT courses.
          </small>
        </Panel>
      </div>
      <Panel
        title="Personal milestones"
        extra={
          <button className="text" onClick={() => go("Leaderboard")}>
            <Trophy /> {rank?.points || 0} KIT points
          </button>
        }
      >
        <div className="smAwards">
          {badges.map(([label, n, max], i) => {
            const Icon = [
              Flame,
              Activity,
              CodeXml,
              Trophy,
              GraduationCap,
              Medal,
            ][i];
            return (
              <div key={label} className={n >= max ? "earned" : ""}>
                <Icon />
                <b>{label}</b>
                <small>{n >= max ? "Earned" : n + " of " + max}</small>
              </div>
            );
          })}
        </div>
      </Panel>
    </>
  );
}

function Portfolio({
  profiles,
  log,
  book,
}: {
  profiles: Obj[];
  log: Summary;
  book: Obj[];
}) {
  const { d, go, open, note } = useApp(),
    me = d.me;
  const [selected, setSelected] = useState<string[]>([]);
  const rank = d.ranks.list.find((x: Obj) => x.me);
  const picks = d.items.filter(
    (x) =>
      x.member === me.id &&
      ["Project", "Achievement", "Course"].includes(x.kind),
  );
  const list = [...profiles, ...picks];
  const account = profiles.find((x) => x.name === "GitHub");
  const stats: [string, number][] = [
    ["KIT events", rank?.attended || 0],
    ["Contest problems", rank?.problems || 0],
    ["Quiz solves", rank?.solved || 0],
    ["Active days", log.total],
  ];
  const toggle = (id: string) =>
    setSelected((old) =>
      old.includes(id) ? old.filter((k) => k !== id) : [...old, id],
    );
  const link = (x: Obj) =>
    x.kind === "Account"
      ? destination(x.name, x.detail, x.link)?.profile
      : x.link;
  const output = useRef<HTMLElement>(null);
  function exportPage() {
    // Serialize the opt-in preview alone. Never copy the application shell, portal path or session.
    if (!output.current) return;
    const doc = document.implementation.createHTMLDocument(
      "SkillTrail portfolio",
    );
    doc.documentElement.lang = "en";
    const meta = doc.createElement("meta");
    meta.httpEquiv = "Content-Security-Policy";
    meta.content =
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
    doc.head.prepend(meta);
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width,initial-scale=1";
    doc.head.append(viewport);
    const style = doc.createElement("style");
    style.textContent =
      "body{font:16px/1.5 system-ui,sans-serif;background:#f6f8f7;color:#172446;margin:auto;max-width:850px;padding:4vw;overflow-wrap:anywhere}article{background:white;border-radius:22px;border-top:7px solid #087866;padding:5%}h2{font-size:2.4em;line-height:1.1}a,.smLine{color:#006d5d}.smLine{display:flex;gap:1em;justify-content:space-between;flex-wrap:wrap}.smStats{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:12px;margin:20px 0}.smStats div{background:#e2f3ee;padding:14px;border-radius:14px}.smStats strong{display:block;font-size:2em}small{color:#445978}section{border-top:1px solid #d9e1f3;padding:16px 0;break-inside:avoid}section h3{margin:4px 0}";
    doc.head.append(style);
    doc.body.append(doc.importNode(output.current, true));
    saveFile(
      "SkillTrail-portfolio.html",
      "<!doctype html>" + doc.documentElement.outerHTML,
      "text/html;charset=utf-8",
    );
  }
  async function card() {
    await document.fonts.ready;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");
    if (!ctx) return note("Use Print instead on this device.");
    ctx.fillStyle = "#0b343e";
    ctx.fillRect(0, 0, 1200, 640);
    ctx.fillStyle = "#67d6b9";
    ctx.fillRect(68, 318, 1064, 2);
    const write = (
      t: string,
      x: number,
      y: number,
      size: number,
      color = "#fff",
      max = 1050,
    ) => {
      ctx.fillStyle = color;
      ctx.font = "700 " + size + "px DM, sans-serif";
      ctx.fillText(t, x, y, max);
    };
    write("SkillTrail    /    KIT Coimbatore", 66, 86, 29, "#8dfadd");
    write(me.name, 66, 216, 74, "#ffffff", 865);
    write(
      "Coding portfolio   •   " + dayLabel(log.today),
      68,
      271,
      30,
      "#c5e6df",
    );
    stats.forEach(([label, n], i) => {
      write(String(n), 67 + i * 275, 408, 64);
      write(label, 67 + i * 275, 453, 24, "#b3fbe9", 250);
    });
    write(
      "KIT records   •   Active days include personal activity over the last 365 days",
      68,
      564,
      24,
      "#e7f8f4",
    );
    canvas.toBlob((blob) =>
      blob
        ? saveFile("SkillTrail-card.png", blob)
        : note("This browser could not create your card."),
    );
  }
  return (
    <>
      <div className="smLine smControls">
        <h2>Build your portfolio</h2>
        <div className="row">
          <button className="linebtn" onClick={() => go("Projects")}>
            Manage projects
          </button>
          <button className="linebtn" onClick={card}>
            <Download /> Summary PNG
          </button>
          <button className="linebtn" onClick={exportPage}>
            <Download /> Portfolio HTML
          </button>
          <button className="primary" onClick={() => window.print()}>
            <Printer /> Print or save PDF
          </button>
        </div>
      </div>
      <div className="smControls">
        <Panel title="Choose what to include">
          <p>
            Your portfolio stays private. The PNG contains your name and four
            totals. HTML and PDF also include the selections below. Turn off
            browser headers and footers when printing to keep your portal
            address private. Check your public links before sharing.
          </p>
          <div className="smChoices">
            {me.skills && (
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes("skills")}
                  onChange={() => toggle("skills")}
                />
                My skills
              </label>
            )}
            {list.map((x) => (
              <label key={x.id}>
                <input
                  type="checkbox"
                  checked={selected.includes(x.id)}
                  onChange={() => toggle(x.id)}
                />
                {x.name} · {x.kind}
              </label>
            ))}
          </div>
          {account?.sync?.projects?.length > 0 && (
            <>
              <h3>Recent GitHub repositories</h3>
              <small>
                From public pushes on the linked handle. Choose a repository to
                create a project.
              </small>
              <div className="smTags">
                {account?.sync.projects.map((path: string) => (
                  <button
                    className="linebtn"
                    key={path}
                    onClick={() =>
                      open("Project", {
                        name: path.split("/")[1],
                        link: "https://github.com/" + path,
                      })
                    }
                  >
                    + {path}
                  </button>
                ))}
              </div>
            </>
          )}
          {!list.length && (
            <button
              className="text"
              onClick={() => go("Platform Hub", "profiles")}
            >
              Connect a platform <ArrowRight />
            </button>
          )}
        </Panel>
      </div>
      <article ref={output} className="smPortfolio">
        <div className="smLine">
          <strong>SkillTrail / KIT Coimbatore</strong>
          <span>{dayLabel(log.today)}</span>
        </div>
        <h2>{me.name}</h2>
        {selected.includes("skills") && <p>{me.skills}</p>}
        <Stats
          items={stats.map(([label, n], i) => [
            label,
            n,
            ["Verified", "KIT verified", "Graded by KIT", "Last 365 days"][i],
          ])}
        />
        <small>
          Active days include personal practice, public results and KIT
          activity. Sheet solves are self-reported.
        </small>
        <h3>Practice record</h3>
        <p>
          {log.best} days in the longest streak over the past 365 days ·{" "}
          {book.filter((q) => q.solved).length}{" "}
          {book.filter((q) => q.solved).length === 1
            ? "sheet problem"
            : "sheet problems"}{" "}
          solved
        </p>
        {list
          .filter((x) => selected.includes(x.id))
          .map((x) => (
            <section key={x.id}>
              <small>
                {x.kind === "Account"
                  ? "Linked profile · self-reported"
                  : x.kind}
              </small>
              <h3>
                {x.name}
                {x.kind === "Account" ? " · @" + x.detail : ""}
              </h3>
              {x.kind !== "Account" && <p>{x.tags}</p>}
              {link(x) && (
                <a target="_blank" rel="noreferrer" href={link(x)}>
                  {link(x)}
                </a>
              )}
            </section>
          ))}
      </article>
    </>
  );
}

const actions: Record<string, [string, string]> = {
  Teacher: ["Plan a check-in", "Mentoring"],
  HoD: ["Review class setup", "Classes"],
  Dean: ["Review quiz performance", "Quiz studio"],
  Principal: ["Review attendance", "Reports"],
  Administrator: ["Review account access", "People"],
  "Class Rep": ["View class members", "Members"],
};
function Insights({ sheets }: { sheets: () => void }) {
  const { d, go } = useApp(),
    role = d.me.role;
  const [dept, department] = useState(""),
    [group, choose] = useState(""),
    [metric, set] = useState<"linked" | "active" | "quizzed">("active");
  const available = d.classes.filter((c) => !dept || c.department === dept);
  const rows = classRows(
    available.filter((c) => !group || group === c.id),
    d.ranks.list,
  );
  const total = (k: keyof (typeof rows)[number]) =>
    rows.reduce((sum, row) => sum + Number(row[k]), 0);
  const [label, to] = actions[role];
  const titles = {
    active: "Verified participation",
    linked: "Platform connections",
    quizzed: "Quiz participation",
  };
  const [mode, sort] = useState("points");
  const members = rows
    .flatMap((r) => r.members)
    .sort((a, b) => b[mode] - a[mode]);
  const avg = total("joined")
    ? Math.round((total(metric) * 100) / total("joined"))
    : 0;
  const save = () =>
    csv("SkillTrail-class-progress", [
      [
        "Department",
        "Class",
        "Active accounts",
        "Pending accounts",
        "Linked learners",
        "Registered entries",
        "Verified participants",
        "Verified entries",
        "Verified problems",
        "Quiz participants",
        "Quiz solves",
      ],
      ...rows.map((r) => [
        r.department,
        r.name,
        r.joined,
        r.pending,
        r.linked,
        r.registrations,
        r.active,
        r.attended,
        r.problems,
        r.quizzed,
        r.quiz,
      ]),
    ]);
  return (
    <>
      <div className="smLine">
        <h2>{labels[role]}</h2>
        <div className="row">
          <select
            value={dept}
            aria-label="Department"
            onChange={(e) => {
              department(e.target.value);
              choose("");
            }}
          >
            <option value="">All departments</option>
            {[...new Set(d.classes.map((c) => c.department))].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select
            value={group}
            aria-label="Class"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All classes</option>
            {available.map((c) => (
              <option key={c.id} value={c.id}>
                {className(c)}
              </option>
            ))}
          </select>
          <button className="linebtn" onClick={save} disabled={!rows.length}>
            <Download /> Class CSV
          </button>
        </div>
      </div>
      <Stats
        items={[
          [
            "Active learners",
            total("joined"),
            total("pending") + " awaiting activation",
          ],
          ["Linked learners", total("linked"), "At least one platform"],
          [
            "Verified entries",
            total("attended"),
            total("registrations") + " registrations",
          ],
          [
            "Problems solved",
            total("problems"),
            total("quiz") + " separate quiz solves",
          ],
        ]}
      />
      <div className="smSplit">
        <Panel
          title="Class comparison"
          extra={
            <select
              aria-label="Compare by"
              value={metric}
              onChange={(e) => set(e.target.value as typeof metric)}
            >
              {Object.entries(titles).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          }
        >
          <p>
            {total(metric)} of {total("joined")} active learners ·{" "}
            {titles[metric].toLowerCase()}
          </p>
          <div className="smScroll">
            {rows.map((r) => (
              <div className="smBar" key={r.id}>
                <span>
                  {r.department} / {r.name}
                </span>
                <Meter n={r[metric]} total={r.joined} />
                <b>
                  {r[metric]} / {r.joined}
                </b>
              </div>
            ))}
          </div>
          {!rows.length && <p>No classes in this selection.</p>}
          <small>
            Counts include activated learners only. Verified entries include KIT
            coding contests, hackathons and project competitions.
          </small>
        </Panel>
        <Panel title="Next steps" style="smNext">
          <strong>{total("joined") ? avg + "%" : "—"}</strong>
          <p>
            {total("joined") - total(metric)} learners{" "}
            {metric === "linked"
              ? "have no linked platform."
              : metric === "active"
                ? "have no verified event yet."
                : "have no correct quiz answer yet."}
          </p>
          <button className="text" onClick={() => go(to)}>
            {label} <ArrowRight />
          </button>
          <button className="text" onClick={sheets}>
            {["Teacher", "Administrator"].includes(role)
              ? "Share a practice sheet"
              : "View practice sheets"}{" "}
            <ArrowRight />
          </button>
        </Panel>
      </div>
      <Panel
        title="Class highlights"
        extra={
          <select
            aria-label="Order learners"
            value={mode}
            onChange={(e) => sort(e.target.value)}
          >
            <option value="points">KIT points</option>
            <option value="problems">Contest problems</option>
            <option value="attended">Verified entries</option>
            <option value="solved">Quiz solves</option>
          </select>
        }
      >
        <div className="smTable">
          <table>
            <thead>
              <tr>
                <th>Learner</th>
                <th>Class</th>
                <th>Verified</th>
                <th>Problems</th>
                <th>Quiz solves</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {members.slice(0, 10).map((m, i) => (
                <tr key={i}>
                  <td>{m.name}</td>
                  <td>{m.section}</td>
                  <td>{m.attended}</td>
                  <td>{m.problems}</td>
                  <td>{m.solved}</td>
                  <td>
                    <b>{m.points}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="text" onClick={() => go("Leaderboard")}>
          Full leaderboard <ArrowRight />
        </button>
      </Panel>
    </>
  );
}
