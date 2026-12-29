import { LessonWin } from "./moments";
import { groupConnections, profileState } from "./progress";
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
  const { d, go } = useApp();
  const [Icon, label, to, action] = roleActions[d.me.role];
  return (
    <button className="roleAction" onClick={() => go(to)}>
      <span>
        <Icon /> {d.me.role}
      </span>
      <strong>{label}</strong>
      <b>
        {action} <ArrowRight size={16} />
      </b>
    </button>
  );
}
export function StudyPlan() {
  const { d, go } = useApp();
  const done = d.me.lessons || {};
  const count = steps.filter((step) => done[step.id]).length;
  const next =
    catalog.find(
      (c) =>
        c.lessons.some((l) => !done[l.id]) && c.lessons.some((l) => done[l.id]),
    ) || catalog.find((c) => c.lessons.some((l) => !done[l.id]));
  const lesson = next?.lessons.find((l) => !done[l.id]);
  const due = d.studio.assignments
    .filter((a: Obj) => !a.done && a.due > Date.now())
    .sort((a: Obj, b: Obj) => a.due - b.due);
  const percent = Math.round((count * 100) / steps.length);
  return (
    <Card
      title="My study plan"
      cls="studyPlan"
      action={
        <button className="text" onClick={() => go("Course library")}>
          Library <ArrowRight size={16} />
        </button>
      }
    >
      <div className="planProgress">
        <span className="planRing">
          <svg
            viewBox="0 0 68 68"
            aria-hidden="true"
            fill="none"
            strokeWidth="6"
          >
            <circle cx="34" cy="34" r="30" stroke="var(--line)" />
            {percent > 0 && (
              <circle
                cx="34"
                cy="34"
                r="30"
                stroke="var(--jade)"
                strokeDasharray={percent + " 100"}
                pathLength="100"
                strokeLinecap="round"
              />
            )}
          </svg>
          {percent}%
        </span>
        <div>
          <strong>
            {count} of {steps.length} lessons
          </strong>
          <small>
            {next ? "Next up · " + next.name : "All lessons complete"}
          </small>
        </div>
      </div>
      <button
        className="planLesson"
        onClick={() => go("Course library", next?.id || "")}
      >
        <BookOpen />
        <span className="grow">{lesson?.title || "Review your courses"}</span>
        <ArrowRight />
      </button>
      {due.length ? (
        <button
          className="planDeadline"
          onClick={() => go("Quiz studio", due[0].id)}
        >
          <span className="grow">
            <small>
              {due.length === 1
                ? "Assignment"
                : "Next of " + due.length + " assignments"}
            </small>
            <strong>{due[0].title}</strong>
            <small>Due {when(due[0].due, true)} IST</small>
          </span>
          <ArrowRight />
        </button>
      ) : (
        <p>No assignments due.</p>
      )}
    </Card>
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
    [checked, mark] = useState(""),
    [feedback, tell] = useState(""),
    [tab, change] = useState("Common courses");
  const selected = catalog.find((c) => c.lessons.some((l) => l.id === current));
  function choose(id: string) {
    pick(id);
    mark("");
    write("");
    tell("");
    window.scrollTo(0, 0);
  }
  if (selected) {
    const at = selected.lessons.findIndex((x) => x.id === current),
      lesson = selected.lessons[at],
      finished = !!done[lesson.id],
      completed = selected.lessons.filter((l) => done[l.id]).length,
      won = learner && finished && checked === lesson.id,
      next = won
        ? [
            ...selected.lessons.slice(at + 1),
            ...selected.lessons.slice(0, at),
          ].find((l) => !done[l.id])
        : selected.lessons[at + 1];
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
                  const r = await act("lesson", { id: lesson.id, answer });
                  if (!r.error) mark(lesson.id);
                  else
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
            ) : won ? (
              <LessonWin
                name={selected.name}
                completed={completed}
                total={selected.lessons.length}
                allDone={steps.every((l) => !!done[l.id])}
              >
                <div className="lessonReason">
                  <strong>Correct · {lesson.answer}</strong> {lesson.why}
                </div>
              </LessonWin>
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
            <svg
              className="paperPlane"
              aria-hidden="true"
              viewBox="0 0 184 103"
              fill="none"
            >
              <path
                stroke="#ffe3a2"
                strokeWidth="1.5"
                strokeDasharray="5 5"
                d="M1 80C37 109 75 64 42 62S37 129 105 70"
              />
              <path fill="#fcffeb" d="M58 40 179 3 121 53Z" />
              <path fill="#65c8af" d="m86 46 93-43-73 74Z" />
              <path fill="#187888" d="m104 51 2 26 73-74Z" />
              <path fill="#aeffe3" d="m104 51 75-48-38 81Z" />
              <path fill="#ffc461" d="m105 52 1 25 9-16Z" />
            </svg>
          </section>
          <div className="libGrid">
            {catalog.map((c) => {
              const count = c.lessons.filter((x) => done[x.id]).length,
                quiz = d.studio.courses.find((x: Obj) => x.id === c.id);
              return (
                <button
                  key={c.id}
                  className="courseBook"
                  style={{ "--subject": c.color } as React.CSSProperties}
                  onClick={() =>
                    choose(
                      (c.lessons.find((x) => !done[x.id]) || c.lessons[0]).id,
                    )
                  }
                >
                  <div className="between">
                    <b className="bookMark" aria-hidden="true">
                      {c.badge}
                    </b>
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
  const { d, id } = useApp(),
    list: Obj[] = d.platformReport || [];
  const [query, find] = useState(""),
    [site, platform] = useState(""),
    [section, group] = useState(""),
    [status, filter] = useState<keyof ReturnType<typeof groupConnections>>(
      id === "issues"
        ? "Needs attention"
        : id === "unlinked"
          ? "Not linked"
          : "All students",
    ),
    [page, move] = useState(0);
  const [detail, inspect] = useState<{ student: Obj; name: string }>();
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
  const groups = groupConnections(base, site, !!d.clist);
  const rows = groups[status];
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
      </div>
      <div
        className="connectionScope"
        role="group"
        aria-label="Connection status"
      >
        {(Object.keys(groups) as (keyof typeof groups)[]).map((name) => (
          <button
            key={name}
            data-filter={name}
            aria-pressed={status === name}
            onClick={() => {
              filter(name);
              move(0);
            }}
          >
            <strong>{groups[name].length}</strong>
            {name}
          </button>
        ))}
      </div>
      <small className="scopeGuide">
        {status === "Needs attention"
          ? "This filter shows incomplete updates and retries. Earlier records are kept."
          : status === "Paused"
            ? "This filter shows students who paused at least one account."
            : status === "Not linked"
              ? "This filter shows students with no linked account for this selection."
              : "Select a count to filter the students and the CSV. A student can have more than one account."}
      </small>
      <PublicActivity group profiles={rows.flatMap(accounts)} />
      {detail && (
        <StudentResults
          student={detail.student}
          site={detail.name}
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
              <button
                className="linebtn"
                onClick={() => inspect({ student: x, name: site })}
              >
                View results <ArrowRight size={16} />
              </button>
            </div>
            {accounts(x).map((a) => {
              const link = destination(a.name, a.detail, a.link)?.profile;
              const state = profileState(a, !!d.clist);
              return (
                <div key={a.name} className="listrow">
                  <span className="grow">
                    <strong>
                      {a.name} · {a.detail}
                    </strong>
                    <small>
                      {state.label} ·{" "}
                      {state.last
                        ? "Updated " + when(state.last, true) + " IST"
                        : state.note}
                    </small>
                    <small>
                      {[
                        activityLabel([a]),
                        a.sync?.repositories != null
                          ? a.sync.repositories + " public repositories"
                          : "",
                        a.personalCount
                          ? a.personalCount + " personal results"
                          : "",
                        a.lastOpened ? "Opened " + ago(a.lastOpened) : "",
                        a.sync?.lastActivityAt
                          ? "Last " +
                            (a.name === "GitHub" ? "push " : "submission ") +
                            when(a.sync.lastActivityAt, true) +
                            " IST"
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <button
                    className="text"
                    aria-label={"View " + a.name + " results for " + x.name}
                    onClick={() => inspect({ student: x, name: a.name })}
                  >
                    Results <ArrowRight size={14} />
                  </button>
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
  const { d, open, go, id } = useApp(),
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
        <Tracking key={id} />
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
