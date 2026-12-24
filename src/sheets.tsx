import { useState, useEffect } from "react";
import Papa from "papaparse";
import {
  ArrowUpRight,
  Check,
  Clock3,
  Download,
  FileUp,
  NotebookPen,
  Plus,
  Search,
  Star,
  Users,
} from "lucide-react";
import { catalogSheet, exercises, contestSheet } from "../server/exercises.mjs";
import { levels, problemPage } from "../server/problem-page.mjs";
import { dayMs } from "../server/streaks.mjs";
import { useApp, csv, Modal, isStudent, className, type Obj } from "./core";
import { combineSheet, dayLabel, due, iso } from "./map-data";
import { PlatformLogo } from "./kit";

const headings = ["Title", "URL", "Topic", "Level", "Sheet"];
const exportSheet = (rows: Obj[]) =>
  csv("SkillTrail-questions", [
    headings,
    ...rows.map((r) => [r.title, r.url, r.topic, r.level, r.sheet]),
  ]);
const prep = [
  {
    name: "Online assessment",
    topics: ["Arrays", "Strings", "Search"],
    prompt:
      "Explain your time limit, solve without hints and test an empty input. Can you remove a pass through the array?",
  },
  {
    name: "Technical interview",
    topics: ["Linked lists", "Stacks", "Trees"],
    prompt:
      "Draw a small example first. Describe your invariant, code the solution and walk through a counterexample.",
  },
  {
    name: "Advanced algorithms",
    topics: ["Graphs", "Dynamic programming"],
    prompt:
      "Define the state and its transitions. Compare two approaches and justify your memory use.",
  },
];
const blank = {
  title: "",
  url: "",
  topic: "",
  level: "Easy",
  sheet: "My practice",
};
const status = ["To do", "Trying", "Solved"];
const filters = ["Any status", ...status, "Starred", "Due"];
function EditQuestion({
  q,
  close,
  book,
  today,
}: {
  q: Obj;
  close: () => void;
  book: Obj[];
  today: number;
}) {
  const { act, busy } = useApp();
  const [error, warn] = useState(""),
    [review, change] = useState(q.review ? iso(q.review) : "");
  const remove = async () => {
    if (
      !confirm(
        "Remove this question, its private notes and its progress from your workspace?",
      )
    )
      return;
    const r = await act(
      "forgetProblem",
      { id: q.id, version: q.version },
      "Question removed",
    );
    if (r.error) warn(r.error);
    else close();
  };
  return (
    <Modal title={q.id ? "Edit question" : "Save question"} close={close}>
      <form
        className="smForm"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = Object.fromEntries(new FormData(e.currentTarget));
          const r = await act(
            "saveProblem",
            {
              ...v,
              id: q.id,
              version: q.version,
              star: v.star === "on",
              review: review ? Date.parse(review) / dayMs : 0,
            },
            "Question saved",
          );
          if (r.error) warn(r.error);
          else close();
        }}
      >
        <label>
          Problem link
          <input
            name="url"
            type="url"
            defaultValue={q.url}
            placeholder="https://leetcode.com/problems/two-sum/"
            required
            readOnly={!!q.url}
            maxLength={800}
          />
        </label>
        {!q.url && (
          <small>
            Use a direct LeetCode, CodeChef, Codeforces, AtCoder, HackerRank,
            HackerEarth or GeeksforGeeks problem link.
          </small>
        )}
        <label>
          Title
          <input name="title" defaultValue={q.title} maxLength={100} required />
        </label>
        <div>
          <label>
            Topic
            <input
              name="topic"
              defaultValue={q.topic}
              maxLength={50}
              required
              placeholder="Arrays"
            />
          </label>
          <label>
            Sheet or company
            <input
              name="sheet"
              defaultValue={q.sheet}
              list="mine"
              maxLength={50}
              required
            />
          </label>
        </div>
        <datalist id="mine">
          {[...new Set(book.map((r) => r.sheet))].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </datalist>
        <div>
          <label>
            Difficulty
            <select name="level" defaultValue={q.level}>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select name="state" defaultValue={q.state || "To do"}>
              {status.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Tags
          <input
            name="tags"
            placeholder="Two pointers, sliding window"
            maxLength={100}
            defaultValue={q.tags}
          />
        </label>
        <label>
          Private notes
          <textarea
            name="note"
            maxLength={1200}
            rows={3}
            defaultValue={q.note}
            placeholder="What worked? What will you try next time?"
          />
        </label>
        <label>
          Related question
          <select
            name="related"
            defaultValue={book.some((x) => x.id === q.related) ? q.related : ""}
          >
            <option value="">None</option>
            {book
              .filter((x) => x.id !== q.id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
          </select>
        </label>
        <label>
          Review on (IST)
          <input
            type="date"
            value={review}
            onChange={(e) => change(e.target.value)}
            max={iso(today + 730)}
          />
        </label>
        <div className="row">
          {[1, 3, 7, 14].map((n) => (
            <button
              className="linebtn"
              type="button"
              key={n}
              onClick={() => change(iso(today + n))}
            >
              +{n}d
            </button>
          ))}
          <button className="text" type="button" onClick={() => change("")}>
            Clear
          </button>
        </div>
        <label className="smCheck">
          <input name="star" type="checkbox" defaultChecked={q.star} />
          Star for revision
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          {q.id && (
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={remove}
            >
              Remove
            </button>
          )}
          <button className="primary" disabled={busy}>
            Save question
          </button>
        </div>
      </form>
    </Modal>
  );
}
function Import({ close }: { close: () => void }) {
  const { act, busy } = useApp(),
    [rows, set] = useState<Obj[]>([]),
    [error, warn] = useState("");
  async function load(file: File) {
    set([]);
    warn("");
    try {
      if (file.size > 90000) throw Error("Choose a CSV below 90 KB.");
      const parsed = Papa.parse<Record<string, string>>(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
        transform: (v) => v.trim(),
        transformHeader: (h) => h.trim(),
      });
      if (
        parsed.errors.length ||
        !headings.every((h) => parsed.meta.fields?.includes(h)) ||
        !parsed.data.length ||
        parsed.data.length > 60
      )
        throw Error("Use the template headings and 1 to 60 rows.");
      set(
        parsed.data.map(({ Title, URL, Topic, Level, Sheet }, i) => {
          if (
            !Title ||
            !Topic ||
            !Sheet ||
            !levels.includes(Level) ||
            !problemPage(URL)
          )
            throw Error(
              "Check the title, topic, level, sheet and problem link on row " +
                (i + 2) +
                ".",
            );
          return {
            title: Title,
            url: URL,
            topic: Topic,
            level: Level,
            sheet: Sheet,
          };
        }),
      );
    } catch (e: any) {
      warn(e.message);
    }
  }
  return (
    <Modal title="Import questions" close={close}>
      <div className="smForm">
        <p>
          Import up to 60 questions as To do. Existing problems keep their notes
          and progress.
        </p>
        <button
          className="linebtn"
          onClick={() => exportSheet(exercises.slice(0, 2))}
        >
          <Download /> CSV template
        </button>
        <label>
          Choose CSV
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => e.target.files?.[0] && load(e.target.files[0])}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button
          className="primary"
          disabled={busy || !rows.length}
          onClick={async () => {
            const r = await act("importProblems", { questions: rows });
            if (r.error) warn(r.error);
            else close();
          }}
        >
          Import {rows.length} {rows.length === 1 ? "question" : "questions"}
        </button>
      </div>
    </Modal>
  );
}

function Timer() {
  const [mins, choose] = useState(25),
    [end, run] = useState(0),
    [now, tick] = useState(Date.now);
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : mins * 60;
  useEffect(() => {
    if (!end) return;
    const handle = setInterval(() => {
      const n = Date.now();
      tick(n);
      if (n >= end) clearInterval(handle);
    }, 500);
    return () => clearInterval(handle);
  }, [end]);
  return (
    <div className="smTimer">
      <Clock3 />
      <b role="timer">
        {left
          ? Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
          : "Time’s up"}
      </b>
      {!end && (
        <select
          aria-label="Mock interview length"
          value={mins}
          onChange={(e) => choose(+e.target.value)}
        >
          {[15, 25, 45, 60].map((n) => (
            <option key={n} value={n}>
              {n} min
            </option>
          ))}
        </select>
      )}
      <button
        className="linebtn"
        onClick={() => {
          const t = Date.now();
          tick(t);
          run(end ? 0 : t + mins * 60000);
        }}
      >
        {end ? "Reset" : "Start timer"}
      </button>
    </div>
  );
}

export function Sheets({
  interview,
  start,
  capture,
}: {
  interview: boolean;
  start: string;
  capture: string;
}) {
  const { d, act, busy } = useApp(),
    learner = isStudent(d.me),
    mayShare = ["Teacher", "Administrator"].includes(d.me.role);
  const today = d.streaks?.today || 0;
  const book: Obj[] = d.me.notebook || [];
  const shared: Obj[] = d.classes.flatMap((c) =>
    (c.sheets || []).map((s: Obj) => ({
      ...s,
      group: c,
      counts: c.sheetTotals?.find((r: Obj) => r.id === s.id),
    })),
  );
  const [source, show] = useState(
    interview
      ? "prep0"
      : start === "Due" || start === "Saved"
        ? "saved"
        : start === "Daily"
          ? "daily"
          : "base",
  );
  const [q, set] = useState(""),
    [state, change] = useState(start === "Due" ? "Due" : filters[0]),
    [level, pick] = useState(""),
    [topic, choose] = useState(""),
    [limit, more] = useState(15);
  const [edit, open] = useState<Obj | null>(() => {
    if (!learner || !capture || interview) return null;
    const parsed = problemPage(capture);
    if (!parsed) return null;
    return (
      [...book, ...exercises].find((x) => x.url === parsed.url) || {
        ...blank,
        ...parsed,
      }
    );
  });
  const [upload, importing] = useState(false),
    [name, label] = useState(""),
    [group, assign] = useState(d.classes[0]?.id || "");
  const [batch, bundle] = useState<Obj[]>([]);
  const [company, target] = useState("");
  const clear = () => {
    change(filters[0]);
    choose("");
    pick("");
    set("");
    more(15);
  };
  const select = (key: string) => {
    show(key);
    clear();
  };
  const custom = [...new Set<string>(book.map((r) => r.sheet))];
  const kit = prep[Number(source.slice(4))];
  const section = shared.find((s) => s.id === source);
  const tracked = combineSheet(exercises, book);
  const unsolved = tracked.filter((x) => !x.solved || x.solved === today);
  const daily = unsolved.length
    ? unsolved[today % unsolved.length]
    : tracked[today % tracked.length];
  const list: Obj[] =
    source === "saved"
      ? book
      : source === "daily"
        ? [daily]
        : source.startsWith("mine/")
          ? book.filter((x) => x.sheet === source.slice(5))
          : combineSheet(
              section?.questions ||
                (interview
                  ? catalogSheet.filter((x) => kit.topics.includes(x.topic))
                  : source === "base"
                    ? catalogSheet
                    : contestSheet),
              book,
            );
  const search = q.toLowerCase().trim();
  const matches = list.filter(
    (x) =>
      (!level || x.level === level) &&
      (!topic || x.topic === topic) &&
      (state === filters[0] ||
        (state === "Starred"
          ? x.star
          : state === "Due"
            ? due(x, today)
            : (x.state || "To do") === state)) &&
      [x.title, x.topic, x.platform, x.tags, x.sheet, x.note]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
  const solved = list.filter((q) => q.solved).length;
  const save = (x: Obj, patch: Obj) =>
    act("saveProblem", { ...x, ...patch }, "Progress saved");
  const publish = async () => {
    const r = await act(
      "classSheet",
      { name, classId: group, questions: batch },
      "Sheet published to this class",
    );
    if (!r.error) {
      bundle([]);
      label("");
    }
  };
  return (
    <>
      {interview ? (
        <section className="smPanel smPrep">
          <header>
            <h2>Mock interview</h2>
            <Timer />
          </header>
          <div className="smChoices">
            {prep.map((k, i) => (
              <button
                className="linebtn"
                key={k.name}
                aria-pressed={kit === k}
                onClick={() => select("prep" + i)}
              >
                {k.name}
              </button>
            ))}
          </div>
          <p>{kit.prompt}</p>
          <div className="smLine">
            <input
              placeholder="Target company (optional)"
              aria-label="Target company"
              value={company}
              onChange={(e) => target(e.target.value)}
              maxLength={50}
            />
            <button
              className="primary"
              disabled={busy || !company.trim()}
              onClick={() =>
                act("importProblems", {
                  questions: list.map((x) => ({ ...x, sheet: company.trim() })),
                })
              }
            >
              Save new problems to company sheet
            </button>
          </div>
          <small>
            These are KIT practice selections. Companies have not supplied these
            questions. Previously saved questions keep their sheet. Stay on this
            tab to keep your timer running.
          </small>
        </section>
      ) : (
        <>
          <div className="smLine">
            <h2>{learner ? "Practice library" : "Class practice"}</h2>
            <div className="row">
              {learner && (
                <>
                  <button className="primary" onClick={() => open(blank)}>
                    <Plus /> Add question
                  </button>
                  <button className="linebtn" onClick={() => importing(true)}>
                    <FileUp /> Import
                  </button>
                </>
              )}
              <button
                className="linebtn"
                disabled={!matches.length}
                onClick={() => exportSheet(matches)}
              >
                <Download /> Links CSV
              </button>
            </div>
          </div>
          <div className="smCollections">
            {(
              [
                ["base", "DSA 48", catalogSheet],
                ["warm", "Contest warm-up", contestSheet],
                ...(learner
                  ? [
                      ["saved", "My workspace", book],
                      ["daily", "Daily pick", [daily]],
                    ]
                  : []),
              ] as [string, string, Obj[]][]
            ).map(([key, title, rows]) => (
              <button
                key={key}
                aria-pressed={source === key}
                onClick={() => select(key)}
              >
                <b>{title}</b>
                <small>
                  {rows.length} {rows.length === 1 ? "problem" : "problems"}
                </small>
              </button>
            ))}
          </div>
          <div className="smLine">
            <div className="row">
              {!!custom.length && (
                <select
                  aria-label="Personal sheets"
                  value={source.startsWith("mine/") ? source : ""}
                  onChange={(e) => select(e.target.value || "saved")}
                >
                  <option value="">Personal sheets</option>
                  {custom.map((s) => (
                    <option key={s} value={"mine/" + s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
              {!!shared.length && (
                <select
                  aria-label="Class sheets"
                  value={section?.id || ""}
                  onChange={(e) => select(e.target.value || "base")}
                >
                  <option value="">Class sheets ({shared.length})</option>
                  {shared.map((s) => (
                    <option value={s.id} key={s.id}>
                      {s.group.name} · {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {learner && (
              <button
                className="text"
                onClick={() => {
                  select("saved");
                  change("Due");
                }}
              >
                <Clock3 />
                {book.filter((x) => due(x, today)).length} reviews due
              </button>
            )}
          </div>
          {section && (
            <section className="smPanel">
              <div className="smLine">
                <h2>
                  {section.name} · {section.group.name}
                </h2>
                {mayShare && (
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        confirm(
                          "Remove this class sheet? Personal progress will be kept.",
                        )
                      ) {
                        const r = await act(
                          "classSheet",
                          { classId: section.group.id, remove: section.id },
                          "Class sheet removed",
                        );
                        if (!r.error) select("base");
                      }
                    }}
                  >
                    Remove class sheet
                  </button>
                )}
              </div>
              {section.counts && (
                <p>
                  {section.counts.started} of {section.counts.learners} learners
                  have solved at least one · {section.counts.finished} finished.
                  Includes prior personal solves.
                </p>
              )}
            </section>
          )}
          {mayShare && (
            <section className="smPanel smPublish">
              <header>
                <h2>
                  <Users /> Share a class sheet
                </h2>
                <button className="text" onClick={() => bundle([])}>
                  Clear selection
                </button>
              </header>
              <p>
                Select problems below or add a direct problem link. Only the
                chosen class can see this sheet.
              </p>
              <div className="smLine">
                <select
                  aria-label="Publish to class"
                  value={group}
                  onChange={(e) => assign(e.target.value)}
                >
                  {d.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {className(c)}
                    </option>
                  ))}
                </select>
                <input
                  value={name}
                  onChange={(e) => label(e.target.value)}
                  maxLength={50}
                  placeholder="Sheet name"
                  aria-label="Sheet name"
                />
                <button
                  className="linebtn"
                  onClick={() =>
                    bundle((old) => [
                      ...new Map(
                        [...old, ...matches].map((x) => [x.url, x]),
                      ).values(),
                    ])
                  }
                >
                  Select filtered
                </button>
                <button
                  className="primary"
                  disabled={
                    !group ||
                    busy ||
                    !name.trim() ||
                    !batch.length ||
                    batch.length > 60
                  }
                  onClick={publish}
                >
                  Publish ({batch.length})
                </button>
              </div>
              <details>
                <summary>Add a custom problem</summary>
                <form
                  className="smForm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const v = Object.fromEntries(new FormData(form));
                    const page = problemPage(v.url);
                    if (!page) {
                      alert("Choose a supported problem page.");
                      return;
                    }
                    bundle((old) => [
                      ...old.filter((x) => x.url !== page.url),
                      { ...v, ...page },
                    ]);
                    form.reset();
                  }}
                >
                  <input
                    placeholder="Problem URL"
                    aria-label="Problem URL"
                    required
                    name="url"
                    type="url"
                  />
                  <input
                    placeholder="Title"
                    aria-label="Problem title"
                    name="title"
                    maxLength={100}
                    required
                  />
                  <input
                    placeholder="Topic"
                    aria-label="Problem topic"
                    name="topic"
                    required
                    maxLength={50}
                  />
                  <select name="level" aria-label="Problem difficulty">
                    {levels.map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                  <button className="linebtn">Add to selection</button>
                </form>
              </details>
              {!!batch.length && (
                <details>
                  <summary>{batch.length} selected · maximum 60</summary>
                  <div className="smTags">
                    {batch.map((x) => (
                      <button
                        key={x.url}
                        className="linebtn"
                        onClick={() =>
                          bundle(batch.filter((t) => t.url !== x.url))
                        }
                      >
                        {x.title} ×
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </section>
          )}
        </>
      )}
      <section className="smPanel smQuestions">
        <header>
          <h2>
            {matches.length} {matches.length === 1 ? "question" : "questions"}
          </h2>
          {learner && (
            <b>
              {solved} / {list.length} solved in this sheet
            </b>
          )}
        </header>
        <div className="smLine smSearch">
          <label>
            <Search />
            <input
              type="search"
              aria-label="Search questions"
              value={q}
              onChange={(e) => set(e.target.value)}
              placeholder={
                learner ? "Search questions, notes, tags…" : "Search questions…"
              }
            />
          </label>
          <select
            value={topic}
            aria-label="Question topic"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All topics</option>
            {[...new Set(list.map((x) => x.topic))].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            value={level}
            aria-label="Question difficulty"
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">All levels</option>
            {levels.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          {learner && (
            <select
              value={state}
              aria-label="Question status"
              onChange={(e) => change(e.target.value)}
            >
              {filters.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          )}
          <button className="text" onClick={clear}>
            Reset
          </button>
        </div>
        {matches.slice(0, limit).map((x) => {
          const linked = book.find((r) => r.id === x.related);
          return (
            <div className="smQ" key={x.url}>
              <div className="smProblem">
                {mayShare && (
                  <input
                    type="checkbox"
                    aria-label={"Select " + x.title}
                    checked={batch.some((t) => t.url === x.url)}
                    onChange={(e) =>
                      bundle(
                        e.target.checked
                          ? [...batch, x]
                          : batch.filter((t) => t.url !== x.url),
                      )
                    }
                  />
                )}
                <PlatformLogo name={x.platform} />
                <div>
                  <a target="_blank" rel="noreferrer" href={x.url}>
                    {x.title} <ArrowUpRight />
                  </a>
                  <small>
                    {x.platform} · {x.topic} ·{" "}
                    <b data-level={x.level}>{x.level}</b>
                    {x.tags ? " · " + x.tags : ""}
                  </small>
                  {learner && x.review > 0 && (
                    <small>
                      Review {dayLabel(x.review)} · {x.reviews || 0} completed
                    </small>
                  )}
                </div>
              </div>
              {learner && (
                <div className="smTools">
                  {due(x, today) && (
                    <button
                      className="linebtn"
                      disabled={busy || x.lastReview === today}
                      onClick={() => save(x, { revise: true })}
                    >
                      Reviewed
                    </button>
                  )}
                  <button
                    disabled={busy}
                    className="icon"
                    aria-label={"Star " + x.title}
                    aria-pressed={!!x.star}
                    onClick={() => save(x, { star: !x.star })}
                  >
                    <Star fill={x.star ? "currentColor" : "none"} />
                  </button>
                  <button className="linebtn" onClick={() => open(x)}>
                    <NotebookPen />
                    {x.note ? "Edit notes" : "Notes"}
                  </button>
                  <button
                    className="linebtn"
                    aria-label={"Solved " + x.title}
                    aria-pressed={!!x.solved}
                    disabled={busy}
                    onClick={() =>
                      save(x, { state: x.solved ? "Trying" : "Solved" })
                    }
                  >
                    {x.solved ? <Check /> : <span className="smBox" />}
                    {x.state || "To do"}
                  </button>
                </div>
              )}
              {(x.note || linked) && (
                <details>
                  <summary>My notes and related question</summary>
                  <p>{x.note}</p>
                  {linked && (
                    <button className="text" onClick={() => open(linked)}>
                      {linked.title}
                    </button>
                  )}
                </details>
              )}
            </div>
          );
        })}
        {!matches.length && (
          <p>
            No questions here yet.{" "}
            {learner
              ? "Add a question, star a problem or reset your filters."
              : "Try a different topic."}
          </p>
        )}
        {matches.length > limit && (
          <button className="linebtn" onClick={() => more(limit + 15)}>
            Show more questions
          </button>
        )}
        <small>
          Levels are KIT study suggestions.{" "}
          {learner
            ? "Progress follows each link across sheets. Reviews appear here on their due date and repeat after 3, 7, 14 and then 30 days. Staff see only class completion totals."
            : ""}
        </small>
      </section>
      {edit && (
        <EditQuestion
          q={edit}
          close={() => open(null)}
          book={book}
          today={today}
        />
      )}
      {upload && <Import close={() => importing(false)} />}
    </>
  );
}
