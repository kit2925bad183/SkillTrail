import { PublicActivity } from "./public-activity";
import { activityLabel } from "./activity";
import { TrackingPanel } from "./tracking";
import { StudentResults } from "./results";
import { LearnerHub } from "./opportunities";
import { campusHistory, totals } from "./history";
import { useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  BookOpen,
  Download,
  ExternalLink,
  Layers,
  Users,
  Compass,
  School,
  GraduationCap,
  Shield,
  Flag,
  Library,
  ChartColumn,
} from "lucide-react";
import { catalog } from "../server/library.mjs";
import { destination } from "../server/platforms.mjs";
import {
  useApp,
  when,
  Title,
  Card,
  Chip,
  Empty,
  isStudent,
  classOf,
  className,
  platforms,
  csv,
  ago,
  type Obj,
} from "./core";
import { Platforms } from "./kit";
import { Info } from "./workspace";
const steps = catalog.flatMap((c) => c.lessons);
const roleActions: Record<string, [any, string, string, string]> = {
  Student: [BookOpen, "My study plan", "Course library", "Continue learning"],
  "Class Rep": [Flag, "Class check-in", "Members", "View classmates"],
  Teacher: [
    GraduationCap,
    "Class progress",
    "Platform Hub",
    "Check linked accounts",
  ],
  HoD: [Layers, "Department progress", "Reports", "View reports"],
  Dean: [Library, "Academic progress", "Quiz studio", "Review results"],
  Principal: [School, "College participation", "Reports", "Review attendance"],
  Administrator: [Shield, "Access management", "People", "Manage accounts"],
};
export function RoleAction() {
  const { d, go } = useApp(),
    [Icon, label, to, action] = roleActions[d.me.role],
    due = d.studio.assignments.filter(
      (x: Obj) => !x.done && x.due > Date.now(),
    ).length;
  return (
    <button className="roleAction" onClick={() => go(to)}>
      <span>
        <Icon size={22} />
      </span>
      <div className="grow">
        <strong>{label}</strong>
        <small>
          {d.me.role === "Student"
            ? Object.keys(d.me.lessons || {}).length +
              " of " +
              steps.length +
              " lessons complete · " +
              due +
              " open assignments"
            : action}
        </small>
      </div>
      <ArrowRight size={18} />
    </button>
  );
}
export function LibraryPage() {
  const { d, go, act, busy, id } = useApp(),
    learner = isStudent(d.me),
    done = d.me.lessons || {},
    tasks: Obj[] = [...d.studio.assignments].sort((a, b) => a.due - b.due);
  const target = catalog.find((c) => c.id === id);
  const [current, pick] = useState(() =>
      target
        ? (target.lessons.find((l) => !done[l.id]) || target.lessons[0]).id
        : "",
    ),
    [answer, write] = useState(""),
    [feedback, tell] = useState(""),
    [tab, change] = useState("Common courses");
  const selected = catalog.find((c) => c.lessons.some((l) => l.id === current));
  function choose(id: string) {
    pick(id);
    write("");
    tell("");
    window.scrollTo(0, 0);
  }
  if (selected) {
    const at = selected.lessons.findIndex((x) => x.id === current),
      lesson = selected.lessons[at],
      next = selected.lessons[at + 1],
      finished = !!done[lesson.id];
    return (
      <>
        <Title title={selected.name} sub={selected.summary}>
          <button className="linebtn" onClick={() => choose("")}>
            <ArrowLeft size={16} />
            All courses
          </button>
        </Title>
        <div className="lessonStage">
          <Card title="Lessons">
            {selected.lessons.map((l, i) => (
              <button
                key={l.id}
                aria-pressed={current === l.id}
                className="lessonStep"
                onClick={() => choose(l.id)}
              >
                <b>{done[l.id] ? <Check size={15} /> : i + 1}</b>
                {l.title}
              </button>
            ))}
            {d.studio.courses.some((x: Obj) => x.id === selected.id) &&
              learner && (
                <button
                  className="text lessonQuiz"
                  onClick={() => go("Quiz studio", "course/" + selected.id)}
                >
                  Practise in Quiz studio <ArrowRight size={16} />
                </button>
              )}
          </Card>
          <Card cls="lessonBody">
            <span className="libKicker">
              Lesson {at + 1} of {selected.lessons.length}
            </span>
            <h2>{lesson.title}</h2>
            <p>{lesson.idea}</p>
            <pre tabIndex={0}>
              <code>{lesson.code}</code>
            </pre>
            <h3>Quick check</h3>
            <p>{lesson.prompt}</p>
            {learner && !finished ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await act(
                    "lesson",
                    { id: lesson.id, answer },
                    "Well done! Progress saved.",
                  );
                  if (r.error)
                    tell(
                      r.error === "Try the exercise again."
                        ? "Try again. Trace each line from the top."
                        : r.error,
                    );
                }}
              >
                <input
                  required
                  maxLength={40}
                  value={answer}
                  autoComplete="off"
                  onChange={(e) => {
                    write(e.target.value);
                    tell("");
                  }}
                  aria-label="Your answer"
                  placeholder="Your answer"
                />
                <button className="primary" disabled={busy}>
                  Check answer
                </button>
              </form>
            ) : (
              <div className="solution" role="status">
                <strong>
                  {learner ? "Correct! " : "Answer · "}
                  {lesson.answer}
                </strong>
                <p>{lesson.why}</p>
              </div>
            )}
            {feedback && !finished && (
              <p role="alert" className="alert">
                {feedback}
              </p>
            )}
            <div className="between">
              <small>
                {learner
                  ? "Practice only · No ranking points"
                  : "Teaching preview"}
              </small>
              <button
                className="linebtn"
                onClick={() => choose(next?.id || "")}
              >
                {next ? "Next lesson" : "All courses"}
                <ArrowRight size={16} />
              </button>
            </div>
          </Card>
        </div>
      </>
    );
  }
  return (
    <>
      <Title
        title="Course library"
        sub={
          learner
            ? "Learn at your own pace and keep track of class work."
            : "Preview lessons and review class assignments."
        }
      >
        <button className="linebtn" onClick={() => go("Quiz studio")}>
          Quiz studio <ArrowRight size={15} />
        </button>
      </Title>
      <div className="hubTabs">
        {["Common courses", "Class assignments"].map((k, i) => (
          <button key={k} aria-pressed={k === tab} onClick={() => change(k)}>
            {k} <b>{i ? tasks.length : catalog.length}</b>
          </button>
        ))}
      </div>
      {tab === "Common courses" ? (
        <>
          <section className="libBanner">
            <div>
              <span className="libKicker">Available to every student</span>
              <h2>
                {learner
                  ? Object.keys(done).length +
                    " of " +
                    steps.length +
                    " lessons complete"
                  : "Explore " + steps.length + " interactive lessons"}
              </h2>
              <p>
                Read a worked example, predict the result and check your answer.
              </p>
            </div>
            <BookOpen size={58} />
          </section>
          <div className="libGrid">
            {catalog.map((c) => {
              const count = c.lessons.filter((x) => done[x.id]).length,
                quiz = d.studio.courses.find((x: Obj) => x.id === c.id);
              return (
                <button
                  key={c.id}
                  className="courseBook"
                  onClick={() =>
                    choose(
                      (c.lessons.find((x) => !done[x.id]) || c.lessons[0]).id,
                    )
                  }
                >
                  <div className="between">
                    <b style={{ background: c.color }}>{c.badge}</b>
                    <small>
                      {c.lessons.length} lessons
                      {quiz
                        ? " · " +
                          Object.values(
                            quiz.sizes as Record<string, number>,
                          ).reduce((n, y) => n + y, 0) +
                          " quiz questions"
                        : ""}
                    </small>
                  </div>
                  <h2>{c.name}</h2>
                  <p>{c.summary}</p>
                  <div className="stepMeter">
                    {c.lessons.map((l) => (
                      <span
                        key={l.id}
                        style={{ background: done[l.id] ? c.color : undefined }}
                      />
                    ))}
                  </div>
                  <strong>
                    {learner
                      ? count === c.lessons.length
                        ? "Review"
                        : count
                          ? "Continue"
                          : "Start learning"
                      : "Preview lessons"}{" "}
                    <ArrowRight size={16} />
                  </strong>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <Card title={learner ? "Assigned to you" : "Assigned to classes"}>
          {tasks.length ? (
            tasks.map((a) => (
              <button
                className="listrow"
                key={a.id}
                onClick={() => go("Quiz studio", a.id)}
              >
                <span className="grow">
                  <strong>{a.title}</strong>
                  <small>
                    {className(classOf(d, a.classId))} ·{" "}
                    {catalog.find((c) => c.id === a.course)?.name} · {a.level} ·{" "}
                    {a.count} questions
                  </small>
                  <small>
                    {a.assignedBy ? "By " + a.assignedBy + " · " : ""}Due{" "}
                    {when(a.due, true)} IST
                  </small>
                </span>
                <Chip>
                  {learner
                    ? a.done
                      ? "Completed"
                      : a.due < Date.now()
                        ? "Closed"
                        : "Open"
                    : a.completed + " / " + a.total + " completed"}
                </Chip>
                <ArrowRight size={16} />
              </button>
            ))
          ) : (
            <Empty>
              No class assignments yet. Common courses are always available.
            </Empty>
          )}
        </Card>
      )}
    </>
  );
}
function Tracking() {
  const { d } = useApp(),
    list: Obj[] = d.platformReport || [];
  const [query, find] = useState(""),
    [site, platform] = useState(""),
    [section, group] = useState(""),
    [status, filter] = useState(""),
    [page, move] = useState(0);
  const [detail, inspect] = useState<Obj>();
  const campus = (student: Obj) =>
    totals(
      campusHistory(d.events, student.id).filter(
        (r) => !site || site === r.platform,
      ),
    );
  const base = list.filter(
    (x) =>
      (!section || section === x.classId) &&
      [x.name, x.roll]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const accounts = (x: Obj): Obj[] =>
    x.profiles.filter((a: Obj) => !site || a.name === site);
  const connected = base.filter((x) => accounts(x).length).length;
  const rows = base.filter(
    (x) => !status || (status === "Linked") === !!accounts(x).length,
  );
  const start =
    Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1)) * 20;
  function exportFile() {
    csv("SkillTrail-platforms", [
      [
        "Name",
        "Register number",
        "Class",
        "Platform",
        "Self-reported username",
        "Opens",
        "Last opened (UTC)",
        "Distinct problems attempted",
        "Distinct problems solved",
        "Submissions including retries",
        "Last public activity (UTC)",
        "Last public check (UTC)",
        "Tracking status",
        "Public contests",
        "Self-reported results",
        "Public pushes",
        "Public repositories",
        "Lessons completed",
        "Profile linked (UTC)",
        "Attempts before linking",
        "Solved before linking",
        "Contests before linking",
        "Attempts since linking",
        "Solved since linking",
        "Contests since linking",
        "Earlier submissions",
        "Self-reported as of",
        "Self-reported prior attempts",
        "Self-reported prior solves",
        "Self-reported prior submissions",
        "Self-reported prior contests",
      ],
      ...rows.flatMap((x) =>
        (accounts(x).length ? accounts(x) : [{} as Obj]).map((a) => [
          x.name,
          x.roll,
          className(classOf(d, x.classId)),
          a.name || site || "",
          a.detail || "Not linked",
          a.opens || 0,
          a.lastOpened ? new Date(a.lastOpened).toISOString() : "",
          a.sync?.attempted,
          a.sync?.solved,
          a.sync?.solved != null ? a.sync?.window : undefined,
          a.sync?.lastActivityAt
            ? new Date(a.sync.lastActivityAt).toISOString()
            : "",
          a.sync?.at || a.historyAt
            ? new Date(
                Math.max(a.sync?.at || 0, a.historyAt || 0),
              ).toISOString()
            : "",
          a.paused
            ? "Paused"
            : a.retrying
              ? "Retrying"
              : a.partial
                ? "Partial"
                : a.sync || a.historyAt
                  ? "Checked"
                  : "No data",
          a.historyAt || a.publicCount ? a.publicCount : undefined,
          a.personalCount,
          a.sync?.pushes,
          a.sync?.repositories,
          x.lessons,
          a.linkedAt ? new Date(a.linkedAt).toISOString() : "",
          a.sync?.periods?.[-1]?.attempted,
          a.sync?.periods?.[-1]?.solved,
          a.publicPeriods?.[-1],
          a.sync?.periods?.[-2]?.attempted,
          a.sync?.periods?.[-2]?.solved,
          a.publicPeriods?.[-2],
          a.sync?.historyCapped
            ? "Partial"
            : a.sync?.historyPending
              ? "Importing"
              : a.sync?.scanned
                ? "Checked"
                : "",
          a.priorTotals?.date,
          a.priorTotals?.attempted,
          a.priorTotals?.solved,
          a.priorTotals?.submissions,
          a.priorTotals?.contests,
        ]),
      ),
    ]);
  }
  return (
    <Card
      title="Student connections"
      action={
        <button
          disabled={!rows.length}
          className="linebtn"
          onClick={exportFile}
        >
          <Download size={16} />
          CSV
        </button>
      }
    >
      <div className="filtersHub" onChange={() => move(0)}>
        <input
          type="search"
          aria-label="Student name or register number"
          placeholder="Name or register number"
          value={query}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="Student class"
          value={section}
          onChange={(e) => group(e.target.value)}
        >
          <option value="">All assigned classes</option>
          {d.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {className(c)}
            </option>
          ))}
        </select>
        <select
          aria-label="Track platform"
          value={site}
          onChange={(e) => platform(e.target.value)}
        >
          <option value="">Any platform</option>
          {platforms.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select
          aria-label="Connection status"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All students</option>
          <option>Linked</option>
          <option>Not linked</option>
        </select>
      </div>
      <div className="coverage">
        <strong>
          {connected} of {base.length} students linked{" "}
          {site || "at least one platform"}
        </strong>
        <progress value={connected} max={base.length || 1} />
        <small>
          Students record their own accounts. Opens count clicks from
          SkillTrail, including repeat visits. A click does not confirm
          attendance or a solved problem.
        </small>
      </div>
      <PublicActivity group profiles={rows.flatMap(accounts)} />
      {detail && (
        <StudentResults
          student={detail}
          site={site}
          close={() => inspect(undefined)}
        />
      )}
      {rows.slice(start, start + 20).map((x) => {
        const results = campus(x);
        return (
          <details className="trackRow" key={x.id}>
            <summary>
              <span>
                <strong>{x.name}</strong>
                <small>
                  {x.roll || "No register number"} ·{" "}
                  {className(classOf(d, x.classId))}
                </small>
              </span>
              <span>
                {accounts(x).length} linked ·{" "}
                {accounts(x).reduce((n, a) => n + (a.opens || 0), 0)} opens
                <small>
                  {x.lessons} of {steps.length} lessons complete
                </small>
                <small>{activityLabel(accounts(x))}</small>
              </span>
            </summary>
            <div className="between resultStaffSummary">
              <span>
                <strong>
                  {results.attended} attended · {results.solved} solved
                </strong>
                <small>
                  KIT · {results.missed} absent · {results.pending} unresolved
                </small>
              </span>
              <button className="linebtn" onClick={() => inspect(x)}>
                View results <ArrowRight size={16} />
              </button>
            </div>
            {accounts(x).map((a) => {
              const link = destination(a.name, a.detail, a.link)?.profile;
              return (
                <div key={a.name} className="listrow">
                  <span className="grow">
                    <strong>
                      {a.name} · {a.detail}
                    </strong>
                    <small>
                      {a.historyAt || a.publicCount ? a.publicCount : "—"}{" "}
                      public contests ·{" "}
                      {a.paused
                        ? "Tracking paused · "
                        : a.retrying
                          ? "Refresh pending · "
                          : a.partial
                            ? "Partial refresh · "
                            : ""}
                      {a.sync?.attempted != null
                        ? a.sync.attempted + " attempted · "
                        : ""}
                      {a.personalCount || 0} personal results ·{" "}
                      {a.lastOpened
                        ? "Opened " + ago(a.lastOpened)
                        : "No opens recorded"}
                      {a.sync &&
                        " · " +
                          (a.sync.repositories !== undefined
                            ? a.sync.repositories + " public repositories"
                            : a.sync.solved +
                              " solved in " +
                              a.sync.window +
                              " public submissions") +
                          " · Updated " +
                          ago(a.sync.at)}
                      {a.sync?.lastActivityAt &&
                        " · Last public " +
                          (a.name === "GitHub" ? "push" : "submission") +
                          " " +
                          when(a.sync.lastActivityAt, true) +
                          " IST"}
                    </small>
                  </span>
                  {link && (
                    <a target="_blank" rel="noreferrer" href={link}>
                      Profile <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              );
            })}
            {accounts(x).length < (site ? 1 : platforms.length) && (
              <small>
                Missing ·{" "}
                {(site ? [site] : platforms)
                  .filter((n) => !accounts(x).some((a) => a.name === n))
                  .join(", ")}
              </small>
            )}
          </details>
        );
      })}
      {!rows.length && <Empty>No students match these filters.</Empty>}
      {rows.length > 20 && (
        <div className="between">
          <button
            className="text"
            disabled={!start}
            onClick={() => move(start / 20 - 1)}
          >
            Previous
          </button>
          <small>
            {start + 1}–{Math.min(start + 20, rows.length)} of {rows.length}
          </small>
          <button
            className="text"
            disabled={start + 20 >= rows.length}
            onClick={() => move(start / 20 + 1)}
          >
            Next
          </button>
        </div>
      )}
    </Card>
  );
}
export function Hub() {
  const { d, open, go } = useApp(),
    canLink =
      isStudent(d.me) || ["Teacher", "Administrator"].includes(d.me.role);
  const [report, show] = useState(!isStudent(d.me));
  return (
    <>
      <Title
        title="Platform Hub"
        sub={
          report
            ? "Review student accounts and study progress within your classes."
            : isStudent(d.me)
              ? "Compare coding results, register for events and continue learning."
              : "Save your public usernames and open practice, contests and courses."
        }
      >
        <button className="linebtn" onClick={() => go("Skill Map")}>
          <Layers /> Skill Map
        </button>
        {canLink && !report && (
          <button className="primary" onClick={() => open("Account")}>
            Link a profile
          </button>
        )}
      </Title>
      {!d.demo && <TrackingPanel />}
      {canLink && !isStudent(d.me) && (
        <div className="hubTabs">
          <button aria-pressed={report} onClick={() => show(true)}>
            <Users size={17} />
            Student connections
          </button>
          <button aria-pressed={!report} onClick={() => show(false)}>
            <Compass size={17} />
            My platforms
          </button>
        </div>
      )}
      {report ? (
        <Tracking />
      ) : isStudent(d.me) ? (
        <LearnerHub />
      ) : (
        <>
          <Platforms />
          <Info />
        </>
      )}
    </>
  );
}
