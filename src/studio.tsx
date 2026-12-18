import { Study } from "./study";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CircleCheck,
  Bookmark,
  Flame,
  Terminal,
  Braces,
  Coffee,
  Layers3,
  Network,
  ListChecks,
  Plus,
  Trophy,
  Sparkles,
  Lightbulb,
  UsersRound,
  ChevronRight,
  X,
  CheckCheck,
} from "lucide-react";
import {
  useApp,
  Title,
  Card,
  Chip,
  Modal,
  Field,
  Form,
  Empty,
  when,
  local,
  instant,
  className,
  isStudent,
  csv,
  type Obj,
} from "./core";

const levels = ["Easy", "Medium", "Hard"];
const labels = ["A", "B", "C", "D"];
const tracks: Record<string, any[]> = {
  java: [Coffee, "Objects & methods"],
  python: [Terminal, "Lists & logic"],
  c: [Braces, "Memory & pointers"],
  cpp: [Layers3, "Classes & STL"],
  dsa: [Network, "Structures & algorithms"],
};
const accuracy = (s: Obj) =>
  s.total ? Math.round((s.correct * 100) / s.total) + "%" : "—";
const sum = (rows: Obj[], key: string) => rows.reduce((a, x) => a + x[key], 0);
const title = (id: string, bank: Obj[]) => bank.find((c) => c.id === id)?.name;
function Mark({ course }: { course: string }) {
  const I = tracks[course][0];
  return (
    <span className={"qmark tone-" + course}>
      <I aria-hidden size={25} />
    </span>
  );
}
export function StudioLink() {
  const { go, d } = useApp();
  const s = d.studio,
    learner = isStudent(d.me),
    run = s.run;
  const active = run?.question,
    owner = d.me.role === "Administrator";
  const sub = learner
    ? active
      ? title(run.course, s.courses) +
        " · Question " +
        (run.pos + 1) +
        " of " +
        run.size
      : sum(s.courses, "solved") + " of 1,000 solved · 5 courses"
    : owner
      ? "Manage quizzes and review student progress"
      : "See your class results and explore the question bank";
  return (
    <section className="studioLink">
      <div className="row grow">
        <span className="linkIcon">
          <ListChecks size={26} />
        </span>
        <div className="grow">
          <h3>Quiz studio</h3>
          <small>{sub}</small>
        </div>
      </div>
      <div className="row">
        {owner && (
          <button className="linebtn" onClick={() => go("Bulk import")}>
            <UsersRound />
            Register a class
          </button>
        )}
        <button className="primary" onClick={() => go("Quiz studio")}>
          {active ? "Resume quiz" : learner ? "Start practice" : "Open studio"}
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}
function Round({ run, back }: { run: Obj; back: () => void }) {
  const { act, busy, d } = useApp();
  const [pick, set] = useState<number | null>(null);
  const s = d.studio,
    c = title(run.course, s.courses);
  const f = run.feedback,
    q = run.question;
  const params = { run: run.id, pos: run.pos };
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [run.id, run.pos]);
  useEffect(() => {
    if (f)
      document
        .querySelector(".qbox .between:last-child")
        ?.scrollIntoView({ block: "nearest" });
  }, [!!f]);
  if (!q)
    return (
      <div className="qframe stack">
        <section className="qresult">
          <Trophy size={42} />
          <h1>
            {run.score === run.size
              ? "Perfect round!"
              : run.score >= run.size * 0.7
                ? "Great work!"
                : "Round complete"}
          </h1>
          <strong>
            {run.score} / {run.size}
          </strong>
          <div>
            {c} · {run.level} · {Math.round((100 * run.score) / run.size)}%
            correct
          </div>
          <button className="primary" onClick={back}>
            Back to courses <ArrowRight />
          </button>
        </section>
        <Card title="Answer review">
          {run.review.map((a: Obj, i: number) => (
            <details className="qdetail" key={i}>
              <summary>
                {a.right ? "✓ Correct" : "× Review"} · {i + 1}. {a.topic}
              </summary>
              <p>{a.prompt}</p>
              {a.code && <pre>{a.code}</pre>}
              {!a.right && (
                <p>
                  Your answer <b>{a.selected}</b>
                </p>
              )}
              <p>
                Correct answer <b>{a.correct}</b>
              </p>
              <p>{a.explanation}</p>
            </details>
          ))}
        </Card>
      </div>
    );
  const last = run.pos + 1 === run.size;
  const applause = [
    "Great job!",
    "Excellent!",
    "Brilliant!",
    "You got it!",
    "Spot on!",
  ];
  return (
    <div className="qframe stack">
      <div className="between">
        <button className="text" onClick={back}>
          <ArrowLeft size={17} />
          All courses
        </button>
        <div className="row">
          <Chip i={3}>
            <Flame size={15} /> {s.streak} in a row
          </Chip>
          <Chip>{run.score} correct</Chip>
        </div>
      </div>
      <section className="card stack qbox">
        <div className="row">
          <Mark course={run.course} />
          <div className="grow">
            <h2>
              {c} · {q.topic}
            </h2>
            <small>
              Question {run.pos + 1} of {run.size}
              {run.task ? " · Class assignment" : ""}
            </small>
          </div>
          <Chip i={levels.indexOf(q.level)}>{q.level}</Chip>
          <button
            className="icon"
            aria-label={run.starred ? "Remove bookmark" : "Bookmark question"}
            aria-pressed={run.starred}
            onClick={() => act("quizStar", params)}
            disabled={busy}
          >
            <Bookmark fill={run.starred ? "currentColor" : "none"} />
          </button>
        </div>
        <progress
          max={run.size}
          value={run.answered}
          aria-label="Questions answered"
        />
        <h2>{q.prompt}</h2>
        {q.code && <pre tabIndex={0}>{q.code}</pre>}
        <div className="qanswers" role="group" aria-label="Answer options">
          {q.choices.map((a: string, i: number) => {
            const sel = (f ? f.choice : pick) === i;
            const good = f && f.correct === i;
            return (
              <button
                key={i}
                aria-pressed={sel}
                disabled={!!f || busy}
                onClick={() => set(i)}
                className={
                  good ? "right" : sel ? (f ? "wrong" : "selected") : ""
                }
              >
                <b>{labels[i]}</b>
                <span className="grow">{a}</span>
                {good ? (
                  <Check />
                ) : sel && f ? (
                  <X />
                ) : sel ? (
                  <CircleCheck />
                ) : null}
              </button>
            );
          })}
        </div>
        {f && (
          <section
            role="status"
            className={"qfeedback " + (f.right ? "great" : "retry")}
          >
            {f.right ? <Sparkles size={30} /> : <Lightbulb size={30} />}
            <div className="grow">
              <h2>
                {f.right ? applause[(s.streak - 1 + 5) % 5] : "Keep going!"}
              </h2>
              {!f.right && (
                <strong>
                  Correct answer · {labels[f.correct]} · {q.choices[f.correct]}
                </strong>
              )}
              <div>{f.explanation}</div>
            </div>
          </section>
        )}
        <div className="between">
          <small>{f ? "Answer saved" : "Choose one answer"}</small>
          {f ? (
            <button
              className="primary"
              disabled={busy}
              onClick={() => act("quizNext", params)}
            >
              {last ? "See results" : "Next question"}
              <ArrowRight />
            </button>
          ) : (
            <button
              className="primary"
              disabled={busy || pick === null}
              onClick={() => act("quizAnswer", { ...params, choice: pick })}
            >
              <CheckCheck />
              Check answer
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
function Analytics() {
  const { d } = useApp(),
    s = d.studio;
  const [i, index] = useState(0),
    [section, select] = useState("");
  const course = s.courses[i],
    students = s.students?.filter(
      (a: Obj) => !section || a.classId === section,
    );
  const names = (id: string) => className(d.classes.find((x) => x.id === id));
  const captions: Obj = {
    "Class Rep": "Class totals",
    Teacher: "My class",
    HoD: "Section results",
    Dean: "Department results",
    Principal: "College results",
    Administrator: "Class results",
  };
  return (
    <div className="stack">
      <Card
        title={captions[d.me.role]}
        action={
          <select
            aria-label="Report course"
            value={i}
            onChange={(e) => index(+e.target.value)}
          >
            {s.courses.map((c: Obj, i: number) => (
              <option key={i} value={i}>
                {c.name}
              </option>
            ))}
          </select>
        }
      >
        <div className="qgroups">
          {s.groups.map((g: Obj) => {
            const a = g.stats[i];
            return (
              <div key={g.id} className="qgroup">
                <strong>{names(g.id)}</strong>
                <progress
                  value={a.started}
                  max={g.learners || 1}
                  aria-label="Students started"
                />
                <div className="between">
                  <small>
                    {a.started} of {g.learners} started
                  </small>
                  <b>{accuracy(a)} accuracy</b>
                </div>
                <small>
                  {a.solved} solved across all learners · {a.total} attempts
                </small>
              </div>
            );
          })}
        </div>
        {!s.groups.length && <Empty>No assigned classes yet.</Empty>}
      </Card>
      {students && (
        <Card
          title={"Student progress · " + course.name}
          action={
            <div className="row">
              <select
                aria-label="Filter class"
                value={section}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">All classes</option>
                {d.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {className(c)}
                  </option>
                ))}
              </select>
              <button
                className="text"
                onClick={() =>
                  csv("Quiz-" + course.id, [
                    [
                      "Student",
                      "Class",
                      "Solved",
                      "Attempts",
                      "Correct",
                      "Accuracy",
                    ],
                    ...students.map((x: Obj) => [
                      x.name,
                      names(x.classId),
                      x.stats[i].solved,
                      x.stats[i].total,
                      x.stats[i].correct,
                      accuracy(x.stats[i]),
                    ]),
                  ])
                }
              >
                Export CSV
              </button>
            </div>
          }
        >
          <div className="scrollbox">
            {students.map((x: Obj) => (
              <div className="listrow" key={x.id}>
                <div className="grow">
                  <strong>{x.name}</strong>
                  <small>{names(x.classId)}</small>
                </div>
                <div>
                  <b>{x.stats[i].solved} / 200</b>
                  <small>{x.stats[i].total} attempts</small>
                </div>
                <Chip>{accuracy(x.stats[i])}</Chip>
              </div>
            ))}
          </div>
          {!students.length && <Empty>No learners here yet.</Empty>}
        </Card>
      )}
    </div>
  );
}
function Assign({ close }: { close: () => void }) {
  const { d, act, open } = useApp();
  return (
    <Modal title="Assign a quiz" close={close}>
      {!d.classes.length ? (
        <div className="stack">
          <p>Create a class first.</p>
          <button
            className="primary"
            onClick={() => {
              close();
              open("Class");
            }}
          >
            Create class
          </button>
        </div>
      ) : (
        <Form
          submit="Assign to class"
          onSave={async (v) => {
            const r = await act(
              "quizAssign",
              { ...v, count: +v.count, due: instant(v.due) },
              "Quiz assigned to the class",
            );
            if (r.error) throw Error(r.error);
            close();
          }}
        >
          <Field
            name="title"
            label="Quiz title"
            placeholder="Week 1 · Java basics"
            maxLength={95}
          />
          <Field
            name="classId"
            label="Class"
            options={d.classes.map((c) => [
              c.id,
              className(c) + " · " + c.term,
            ])}
          />
          <Field
            name="course"
            label="Course"
            options={d.studio.courses.map((c: Obj) => [c.id, c.name])}
          />
          <div className="pair">
            <Field name="level" label="Difficulty" options={levels} />
            <Field name="count" label="Questions" options={["5", "10", "20"]} />
          </div>
          <Field
            name="due"
            label="Due date and time (IST)"
            type="datetime-local"
            value={local(Date.now() + 7 * 86400000)}
          />
          <p className="notice">
            Students and class reps will see this in their inbox and Quiz
            studio. One attempt per learner.
          </p>
        </Form>
      )}
    </Modal>
  );
}
export function Studio() {
  const { d, act, busy, id } = useApp();
  const s = d.studio,
    run = s.run,
    cs: Obj[] = s.courses,
    learner = isStudent(d.me),
    admin = ["Administrator", "HoD", "Teacher"].includes(d.me.role);
  const [report, inspect] = useState<Obj | null>(null);
  const [playing, show] = useState(!id && !!run?.question),
    [assign, create] = useState(false),
    [course, choose] = useState(
      cs.find((c) => id === "course/" + c.id) || cs[0],
    ),
    [level, setLevel] = useState("Easy"),
    [length, size] = useState(5),
    [tab, view] = useState(
      id && !id.startsWith("course/")
        ? "Assignments"
        : learner
          ? "Courses"
          : "Results",
    );
  const c = cs.find((x) => x.id === course.id)!;
  const pending = s.assignments.find(
    (a: Obj) => a.id === run?.task && !a.done && a.due > Date.now(),
  );
  const limit =
    level === "Review"
      ? c.missed
      : level === "Saved"
        ? c.starred
        : c.sizes[level] || 200;
  async function play(a?: Obj) {
    if (a && run?.task === a.id && run?.question) {
      show(true);
      return;
    }
    if (pending) {
      show(true);
      return;
    }
    if (
      run?.question &&
      !confirm(
        "Replace your current round? Your checked answers and progress will be kept.",
      )
    )
      return;
    const r = await act(
      "quizStart",
      a
        ? { task: a.id, course: a.course }
        : { course: c.id, count: length, level },
    );
    if (!r.error) show(true);
  }
  if (playing && run)
    return (
      <Round key={run.id + ":" + run.pos} run={run} back={() => show(false)} />
    );
  const tasks = [...s.assignments].sort(
    (a, b) => Number(b.id === id) - Number(a.id === id),
  );
  const tabs = [
    ...(s.groups ? ["Results"] : []),
    "Courses",
    "Study lab",
    "Assignments",
    "History",
  ];
  return (
    <>
      <Title
        title="Quiz studio"
        sub={
          learner
            ? "Build your skills, one question at a time."
            : "Track learning across your classes and try a practice round."
        }
      >
        {admin && (
          <button onClick={() => create(true)} className="primary">
            <Plus />
            Assign a quiz
          </button>
        )}
      </Title>
      <div className="qtabs">
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => view(t)}>
            {t}
            {t === "Assignments" && !!tasks.length ? " · " + tasks.length : ""}
          </button>
        ))}
      </div>
      {run?.question && (
        <div className="studioLink">
          <div>
            <strong>
              {pending?.title || title(run.course, cs)} · {run.level}
            </strong>
            <small>
              Question {run.pos + 1} of {run.size} · Answers saved
            </small>
          </div>
          <button className="primary" onClick={() => show(true)}>
            Resume quiz <ArrowRight />
          </button>
        </div>
      )}
      {tab === "Study lab" && <Study />}
      {tab === "Results" && <Analytics />}
      {tab === "Courses" && (
        <>
          <div className="between">
            <h2>Choose a course</h2>
            <div className="row">
              <Chip>{sum(cs, "solved")} / 1,000 solved</Chip>
              <Chip i={3}>
                <Flame size={16} />
                {s.streak} in a row
              </Chip>
            </div>
          </div>
          <div className="coursegrid">
            {cs.map((x) => (
              <button
                className={"course tone-" + x.id}
                key={x.id}
                aria-pressed={c.id === x.id}
                onClick={() => {
                  choose(x);
                  setLevel("Easy");
                }}
              >
                <div className="between">
                  <Mark course={x.id} />
                  {c.id === x.id ? (
                    <CircleCheck size={20} />
                  ) : (
                    <ChevronRight size={18} />
                  )}
                </div>
                <div>
                  <h2>{x.name}</h2>
                  <small>{tracks[x.id][1]}</small>
                </div>
                <div>
                  <progress value={x.solved} max={200} />
                  <small>{x.solved} / 200 solved</small>
                </div>
              </button>
            ))}
          </div>
          <div className="dashboard">
            <Card title={c.name + " practice"} cls="qsetup">
              <div className="stack">
                <div className="qlevels">
                  {[...levels, "Mixed", "Review", "Saved"].map((l, i) => (
                    <button
                      key={l}
                      aria-pressed={l === level}
                      disabled={
                        (l === "Review" && !c.missed) ||
                        (l === "Saved" && !c.starred)
                      }
                      onClick={() => setLevel(l)}
                    >
                      <span className={"qdot dot" + i} />
                      <span>
                        {l}
                        <small>
                          {i < 3
                            ? c.byLevel[l] + " / " + c.sizes[l]
                            : l === "Mixed"
                              ? "All levels"
                              : l === "Review"
                                ? c.missed + " missed"
                                : c.starred + " saved"}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="between">
                  <strong>Round length</strong>
                  <div className="qoptions">
                    {[5, 10, 20, 200].map((n) => (
                      <button
                        key={n}
                        aria-pressed={n === length}
                        onClick={() => size(n)}
                      >
                        {n === 200 ? "All" : n}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  className="primary"
                  disabled={busy || !limit}
                  onClick={() => play()}
                >
                  {pending
                    ? "Resume assignment"
                    : "Start " +
                      Math.min(limit, length) +
                      (Math.min(limit, length) === 1
                        ? " question"
                        : " questions")}
                  <ArrowRight />
                </button>
              </div>
            </Card>
            <section className="qstats">
              <div className="row">
                <Mark course={c.id} />
                <h2>Your {c.name} progress</h2>
              </div>
              <div
                className="qring"
                style={{ "--fill": c.solved / 2 + "%" } as React.CSSProperties}
              >
                <div>
                  <strong>{c.solved}</strong>of 200 solved
                </div>
              </div>
              <div className="between">
                <span>{accuracy(c)} accuracy</span>
                <span>{c.total} attempts</span>
              </div>
            </section>
          </div>
        </>
      )}
      {tab === "History" && (
        <Card title="Your latest rounds">
          {run?.review && (
            <button className="text" onClick={() => show(true)}>
              Review last round <ArrowRight size={16} />
            </button>
          )}
          {s.history.map((a: Obj, i: number) => (
            <div className="listrow" key={i}>
              <Mark course={a.course} />
              <div className="grow">
                <strong>
                  {title(a.course, cs)} · {a.level}
                </strong>
                <small>{when(a.at, true)} IST</small>
              </div>
              <Chip i={a.score >= a.count * 0.7 ? 0 : 3}>
                {a.score} / {a.count} correct
              </Chip>
            </div>
          ))}
          {!s.history.length && (
            <Empty>Complete a round to see your results.</Empty>
          )}
        </Card>
      )}
      {tab === "Assignments" && (
        <Card title="Class assignments">
          {!tasks.length && <Empty>No quizzes assigned yet.</Empty>}
          {tasks.map((a: Obj) => {
            const closed = a.due <= Date.now();
            return (
              <div className="listrow qtask" key={a.id}>
                <Mark course={a.course} />
                <div className="grow">
                  <strong>{a.title}</strong>
                  <small>
                    {title(a.course, cs)} · {a.level} · {a.count} questions
                  </small>
                  <small>
                    {className(d.classes.find((c) => c.id === a.classId))} · Due{" "}
                    {when(a.due, true)} IST
                  </small>
                </div>
                {learner ? (
                  a.done ? (
                    <Chip>
                      {a.done.score} / {a.done.count}
                    </Chip>
                  ) : closed ? (
                    <Chip i={3}>Closed</Chip>
                  ) : (
                    <button
                      disabled={busy || (!!pending && pending.id !== a.id)}
                      className="primary"
                      onClick={() => play(a)}
                    >
                      {pending?.id === a.id ? "Resume" : "Start"}
                    </button>
                  )
                ) : (
                  <Chip>
                    {" "}
                    {a.completed} / {a.total} finished
                  </Chip>
                )}
                {a.scores && (
                  <button className="linebtn" onClick={() => inspect(a)}>
                    View scores
                  </button>
                )}
              </div>
            );
          })}
        </Card>
      )}
      {report && (
        <Modal title={report.title} close={() => inspect(null)}>
          <div className="stack">
            <div className="between">
              <b>
                {report.completed} of {report.total} finished
              </b>
              <button
                className="text"
                onClick={() =>
                  csv("Assignment-scores", [
                    [
                      "Student",
                      "Register number",
                      "Score",
                      "Questions",
                      "Submitted (IST)",
                    ],
                    ...report.scores.map((r: Obj) => [
                      r.name,
                      r.roll,
                      r.score ?? "Pending",
                      report.count,
                      r.at ? when(r.at, true) : "",
                    ]),
                  ])
                }
              >
                Export CSV
              </button>
            </div>
            {report.scores.map((r: Obj, i: number) => (
              <div className="listrow" key={i}>
                <div className="grow">
                  <strong>{r.name}</strong>
                  <small>
                    {r.roll} {r.at && " · " + when(r.at, true) + " IST"}
                  </small>
                </div>
                <Chip i={r.at ? 0 : 3}>
                  {r.at ? r.score + " / " + report.count : "Pending"}
                </Chip>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {assign && (
        <Assign
          close={() => {
            create(false);
            view("Assignments");
          }}
        />
      )}
    </>
  );
}
