import { CompetitionUpload } from "./competitions";
import { Registration } from "./opportunities";
import { UploadCloud } from "lucide-react";
import { PlatformLogo } from "./kit";
import { platforms as platformList } from "./core";
import { CircleCheck as Tick } from "lucide-react";
import { useState, useEffect } from "react";
import {
  Plus,
  Bookmark,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ArrowUpRight,
  MapPin,
  FileCheck2,
  CheckCircle,
  Clock3,
  Trophy,
  Bell,
  Download,
  Users,
  Eye,
  Send,
  ExternalLink,
  Link2,
  ListFilter,
  CalendarRange,
  BadgeCheck,
  Edit3,
} from "lucide-react";
import {
  api,
  Form,
  Field,
  Modal,
  Title,
  Card,
  Chip,
  Tile,
  Empty,
  when,
  local,
  instant,
  isStudent,
  className,
  types,
  saveFile,
  csv,
  pct,
  useApp,
  type Obj,
} from "./core";
function stage(e: Obj, t: number) {
  return e.cancelled
    ? "Cancelled"
    : e.draft
      ? "Draft"
      : t >= e.ends
        ? "Completed"
        : t >= e.starts
          ? "Live now"
          : t >= e.deadline
            ? "Closed"
            : e.deadline - t < 86400000
              ? "Closing soon"
              : "Open";
}
function Countdown({ until }: { until: number }) {
  const [n, set] = useState(Date.now());
  useEffect(() => {
    let tick = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);
  const sec = Math.max(0, Math.floor((until - n) / 1000));
  return (
    <span>
      {Math.floor(sec / 86400)}d {Math.floor(sec / 3600) % 24}h{" "}
      {Math.floor(sec / 60) % 60}m {sec % 60}s
    </span>
  );
}
function calendar(e: Obj) {
  const stamp = (v: number) =>
    new Date(v).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const esc = (v: string) =>
    String(v || "")
      .replaceAll("\\", "\\\\")
      .replace(/([;,])/g, "\\$1")
      .replace(/[\n\r]+/g, "\\n");
  saveFile(
    "SkillTrail.ics",
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SkillTrail//EN",
      "BEGIN:VEVENT",
      "UID:" + e.id + "@skilltrail",
      "DTSTAMP:" + stamp(Date.now()),
      "SEQUENCE:" + e.rev,
      "DTSTART:" + stamp(e.starts),
      "DTEND:" + stamp(e.ends),
      "SUMMARY:" + esc(e.title),
      "LOCATION:" + esc(e.venue),
      ...(e.link ? ["URL:" + e.link] : []),
      "BEGIN:VALARM",
      "TRIGGER:-PT" + (e.mine?.offset || 30) + "M",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + esc(e.title),
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"),
    "text/calendar",
  );
}
function tokens(s: string) {
  return [...new Set(s.toLowerCase().match(/[a-z0-9+#.]+/g) || [])];
}
export function rank(list: Obj[], me: Obj) {
  let profile = tokens(
    [me.skills, me.interests, me.goal].filter(Boolean).join(" "),
  );
  let docs = list.map((e) =>
    tokens([e.title, e.type, e.tags, e.platform].join(" ")),
  );
  let freq = new Map<string, number>();
  docs.forEach((words) =>
    words.forEach((w) => freq.set(w, (freq.get(w) || 0) + 1)),
  );
  const norm = (arr: string[]) =>
    arr.reduce(
      (s, w) =>
        s + (1 + Math.log((1 + list.length) / (1 + (freq.get(w) || 0)))) ** 2,
      0,
    );
  return list
    .map((e, i) => {
      let matched = docs[i].filter((w) => profile.includes(w));
      return {
        ...e,
        matched,
        score: norm(matched) / (Math.sqrt(norm(profile) * norm(docs[i])) || 1),
      } as Obj;
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.deadline - b.deadline ||
        a.id.localeCompare(b.id),
    );
}
export function EventEditor({ x }: { x: Obj }) {
  const { d, close, act } = useApp();
  const [draft, set] = useState(!!x.draft),
    [preview, show] = useState<Obj | null>(null),
    [error, err] = useState(""),
    [source, s] = useState("");
  const [prefill, fill] = useState<Obj>({});
  function parse() {
    const title =
      source
        .split("\n")
        .find((t) => t.trim())
        ?.replace(/^subject:\s*/i, "") || "";
    const link = source.match(/https:\/\/[^\s<>]+/)?.[0] || "";
    const dates = source.match(/\d{4}-\d\d-\d\d[ T]\d\d:\d\d/g) || [];
    fill({
      title: title.slice(0, 120),
      link,
      body: source.slice(0, 1600),
      dates: dates.map((t) => t.replace(" ", "T")),
    });
  }
  async function publish() {
    const r = await act(
      "event",
      { ...preview, draft, id: x.id, rev: x.rev },
      draft ? "Draft saved" : "Event published",
    );
    if (!r.error) close();
    else err(r.error);
  }
  const b = x.id ? x : prefill;
  return (
    <Modal title={x.id ? "Edit event" : "Create event"} close={close} wide>
      {!x.id && !preview && (
        <details>
          <summary>Start from a pasted announcement</summary>
          <textarea
            rows={4}
            value={source}
            onChange={(e) => s(e.target.value)}
            placeholder="Paste an email or public event notice"
          />
          <button className="text" onClick={parse}>
            Extract draft
          </button>
          <small>
            Review the first line, link and any YYYY-MM-DD HH:mm times. The
            first three matches suggest deadline, start and end in IST.
          </small>
        </details>
      )}
      <div hidden={!!preview}>
        <Form
          key={JSON.stringify(prefill)}
          submit="Preview event"
          onSave={(v) => {
            const dates = {
              deadline: instant(v.deadline),
              starts: instant(v.starts),
              ends: instant(v.ends),
            };
            if (
              dates.deadline <= Date.now() ||
              dates.starts < dates.deadline ||
              dates.ends <= dates.starts
            )
              throw Error(
                "The future deadline must come before or at the start. End time must be later.",
              );
            show({ ...v, ...dates });
            err("");
          }}
        >
          <Field label="Event title" name="title" value={b.title} />
          <div className="pair">
            <Field
              label="Category"
              name="type"
              value={b.type}
              options={types}
            />
            <Field
              label="Platform"
              name="platform"
              value={b.platform || "Campus"}
              list="siteList"
            />
            <datalist id="siteList">
              {[...platformList, "HireToday", "Other"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </datalist>
          </div>
          {!x.id && (
            <Field
              label="Audience"
              name="classId"
              options={[
                ["", "All assigned classes"],
                ...d.classes.map((c) => [c.id, className(c)]),
              ]}
              optional
            />
          )}
          <Field
            label="Description and rules"
            name="body"
            type="area"
            value={b.body}
            optional
          />
          <div className="pair">
            <Field
              label="Organizer"
              name="organizer"
              value={b.organizer || d.me.name}
            />
            <Field
              label="Venue or online"
              name="venue"
              value={b.venue || "Online"}
            />
          </div>
          <Field
            label="Official registration URL (optional)"
            name="link"
            type="url"
            value={b.link}
            placeholder="https://"
            optional
          />
          <div className="pair">
            <Field
              name="deadline"
              type="datetime-local"
              label="Register by (IST)"
              value={local(b.deadline) || b.dates?.[0]}
            />
            <Field
              label="Maximum team size"
              name="max"
              type="number"
              min={1}
              max={50}
              value={b.max || 1}
            />
          </div>
          <div className="pair">
            <Field
              name="starts"
              label="Starts (IST)"
              type="datetime-local"
              value={local(b.starts) || b.dates?.[1]}
            />
            <Field
              name="ends"
              label="Ends (IST)"
              type="datetime-local"
              value={local(b.ends) || b.dates?.[2]}
            />
          </div>
          <div className="pair">
            <Field name="tags" label="Topics" value={b.tags} optional />
            <Field
              name="difficulty"
              label="Difficulty"
              options={["All levels", "Beginner", "Intermediate", "Advanced"]}
              value={b.difficulty}
            />
          </div>
          <Field
            name="eligibility"
            label="Eligibility requirements"
            value={b.eligibility}
            optional
          />
          <div className="pair">
            <Field label="Fee" name="fee" value={b.fee} optional />
            <Field name="prize" label="Prize" value={b.prize} optional />
          </div>
          {x.id && !x.draft ? (
            <Field name="reason" label="Reason for update" />
          ) : (
            <label className="check">
              <input
                type="checkbox"
                checked={draft}
                onChange={(e) => set(e.target.checked)}
              />
              Keep as draft
            </label>
          )}
        </Form>
      </div>
      {preview && (
        <div className="stack">
          <Chip>
            {preview.type} · {preview.platform}
          </Chip>
          <h2>{preview.title}</h2>
          <p className="pre">{preview.body}</p>
          <p>
            {preview.venue} · {preview.organizer}
          </p>
          <p>Deadline {when(preview.deadline, true)} IST</p>
          <p>
            {when(preview.starts, true)} – {when(preview.ends, true)} IST
          </p>
          <p className="notice">
            {draft
              ? "Only authorized staff can see the draft."
              : "Publishing notifies the selected students."}
          </p>
          {error && <div className="alert">{error}</div>}
          <div className="row end">
            <button className="linebtn" onClick={() => show(null)}>
              Edit
            </button>
            <button className="primary" onClick={publish}>
              {draft ? "Save draft" : "Publish event"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
function EventTab({ event: e }: { event: Obj }) {
  const { d, go, act, open, busy } = useApp(),
    m = d.me,
    r = e.mine || {},
    t = Date.now(),
    status = stage(e, t);
  const [rem, show] = useState(false),
    [cancel, set] = useState(false);
  const conflicts = d.events.filter(
    (q) =>
      q.id !== e.id &&
      !q.cancelled &&
      q.mine?.status === "Registered" &&
      q.starts < e.ends &&
      e.starts < q.ends,
  );
  const editable =
    (m.role === "Administrator" || m.id === e.author) &&
    !e.cancelled &&
    e.ends > t;
  const active = !e.draft && !e.cancelled;
  const canReview = m.role === "Teacher",
    canRemind = canReview || m.role === "Class Rep";
  async function submit(v: Obj) {
    let data = "";
    if (v.file?.size) {
      if (v.file.size > 2 * 1024 * 1024) throw Error("File exceeds 2 MB.");
      data = await new Promise<string>((resolve, reject) => {
        let reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(v.file);
      });
    }
    const res = await act(
      "proof",
      { id: e.id, ...v, file: data },
      "Evidence submitted",
    );
    if (res.error) throw Error(res.error);
  }
  return (
    <>
      <div className="row between">
        <button className="text" onClick={() => go("Discover")}>
          <ArrowLeft />
          All events
        </button>
        <div className="row">
          {editable && t < e.starts && (
            <button className="linebtn" onClick={() => open("Event", e)}>
              Edit event
            </button>
          )}
          {editable && (
            <button className="danger" onClick={() => set(true)}>
              Cancel event
            </button>
          )}
          {active && isStudent(m) && (
            <button
              className="linebtn"
              onClick={() => act("save", { id: e.id })}
            >
              <Bookmark fill={r.saved ? "currentColor" : "none"} />
              {r.saved ? "Saved" : "Save"}
            </button>
          )}
          {active && (
            <button className="linebtn" onClick={() => calendar(e)}>
              <CalendarPlus />
              Add to calendar
            </button>
          )}
        </div>
      </div>
      <Title
        title={e.title}
        sub={[e.type, e.platform, e.organizer].filter(Boolean).join(" · ")}
      >
        <Chip i={e.cancelled ? 4 : 0}>{status}</Chip>
      </Title>
      <div className="dashboard">
        <Card title="Event details">
          <div className="stack">
            <p className="pre">
              {e.body || "View the organizer’s page for event details."}
            </p>
            <div className="row">
              <CalendarDays />
              <strong>
                {when(e.starts, true)} – {when(e.ends, true)} IST
              </strong>
            </div>
            <p>Register by {when(e.deadline, true)} IST</p>
            {e.venue && (
              <div className="row">
                <MapPin />
                {e.venue}
              </div>
            )}
            <div className="row">
              {[
                e.max > 1 ? "Teams of up to " + e.max : "Individual",
                e.difficulty,
                e.tags,
                e.fee && "Fee · " + e.fee,
                e.prize && "Prize · " + e.prize,
              ]
                .filter(Boolean)
                .map((v, i) => (
                  <Chip i={i % 4} key={i}>
                    {v}
                  </Chip>
                ))}
            </div>
            {e.eligibility && <p>Eligibility · {e.eligibility}</p>}
            {active && e.starts > t && (
              <div className="notice">
                Starts in <Countdown until={e.starts} />
              </div>
            )}
            {active &&
              conflicts.map((q) => (
                <div className="alert" key={q.id}>
                  Overlaps {q.title} by{" "}
                  {Math.round(
                    (Math.min(e.ends, q.ends) - Math.max(e.starts, q.starts)) /
                      60000,
                  )}{" "}
                  minutes.
                </div>
              ))}
            {active && e.link && (
              <a href={e.link} target="_blank" rel="noreferrer">
                Open official event <ExternalLink size={17} />
              </a>
            )}
            {active && e.max > 1 && isStudent(m) && (
              <button className="linebtn" onClick={() => go("Teams")}>
                Manage teams
              </button>
            )}
            {e.changes.map((c: Obj) => (
              <div className="notice" key={c.at}>
                <strong>{c.reason}</strong>
                <small>{when(c.at, true)} IST</small>
                {Object.entries(c.before).map(([k, v]) => (
                  <div key={k}>
                    Previous {k} ·{" "}
                    {["starts", "ends", "deadline"].includes(k)
                      ? when(Number(v), true)
                      : String(v)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
        {isStudent(m) ? (
          <Card title="My registration">
            {active && e.deadline > t ? (
              <Form
                key={r.history?.length}
                submit="Save response"
                onSave={(v) =>
                  act("respond", { ...v, id: e.id }, "Response saved")
                }
              >
                <Field
                  label="Response"
                  name="status"
                  value={r.status}
                  options={[
                    ["", "Choose a response"],
                    "Interested",
                    "Registered",
                    "Declined",
                  ]}
                />
                <small>
                  Register with the organizer first. Selecting Registered
                  records your confirmation here.
                </small>
                <Field
                  name="remind"
                  label="Send me a reminder"
                  type="checkbox"
                  value={r.remind}
                />
                <Field
                  label="Minutes before deadline or start"
                  name="offset"
                  type="number"
                  min={1}
                  max={10080}
                  value={r.offset || m.prefs?.lead || 30}
                />
                <small>
                  Interested students receive a deadline reminder. Registered
                  students receive a start reminder.
                </small>
              </Form>
            ) : (
              <p>
                {r.status || "No response"} · {status}
              </p>
            )}
            {r.review && (
              <div className="notice">
                {r.review}
                <p>{r.feedback}</p>
              </div>
            )}
          </Card>
        ) : (
          <Card title="Participation">
            <strong>{e.report.total} eligible</strong>
            <div className="listrow">{e.report.registered} registered</div>
            <div className="listrow">
              {e.report.verified} verified ·{" "}
              {pct(e.report.verified, e.report.total)}
            </div>
            <p>
              {e.report.unresolved} unresolved · {e.report.absent} confirmed
              absent
            </p>
            <small>
              {t < e.starts ? "Provisional roster" : "Roster at start"}
            </small>
          </Card>
        )}
      </div>
      {active &&
        isStudent(m) &&
        t >= e.starts &&
        !["Pending", "Verified", "Absent"].includes(r.review) && (
          <Card title="Submit participation evidence">
            <Form submit="Submit for review" onSave={submit}>
              <Field
                name="result"
                type="area"
                label="Outcome, score, rank or team contribution"
                maxLength={400}
              />
              <Field
                name="link"
                type="url"
                label="Result link (or attach evidence below)"
                optional
              />
              <Field
                type="file"
                name="file"
                label="PDF, PNG or JPEG · 2 MB maximum"
                optional
                accept="application/pdf,image/png,image/jpeg"
              />
            </Form>
          </Card>
        )}
      {active && canRemind && (
        <Card
          title="Class responses"
          action={
            <div className="row">
              <button
                className="text"
                onClick={() =>
                  csv("class-responses", [
                    ["Student", "Response", "Reminders"],
                    ...e.rows.map((a: Obj) => [
                      a.name,
                      a.status || "No response",
                      a.remind ? "Yes" : "No",
                    ]),
                  ])
                }
              >
                Export CSV
              </button>
              {t < e.deadline && (
                <button className="linebtn" onClick={() => show(true)}>
                  <Bell />
                  Preview recipients ({e.eligible.length})
                </button>
              )}
            </div>
          }
        >
          {e.rows.map((a: Obj) => (
            <div className="listrow" key={a.member}>
              <strong className="grow">{a.name}</strong>
              <span>{a.status || "No response"}</span>
              <Chip i={a.nudged ? 1 : 0}>
                {a.nudged
                  ? "Reminded"
                  : e.eligible.includes(a.member)
                    ? "Eligible"
                    : a.remind
                      ? "Opted in"
                      : "No reminders"}
              </Chip>
            </div>
          ))}
          {rem && (
            <Modal title="Reminder recipients" close={() => show(false)}>
              <div className="stack">
                <p>
                  Only interested classmates who opted in and have not been
                  reminded are eligible.
                </p>
                {e.rows
                  .filter((r: Obj) => e.eligible.includes(r.member))
                  .map((a: Obj) => (
                    <strong key={a.member}>{a.name}</strong>
                  ))}
                {!e.eligible.length ? (
                  <Empty>No eligible recipients.</Empty>
                ) : (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      const v = await act("remind", { id: e.id });
                      if (!v.error) show(false);
                    }}
                  >
                    Send to {e.eligible.length} students
                  </button>
                )}
              </div>
            </Modal>
          )}
        </Card>
      )}
      {canReview && active && <ReviewTable events={[e]} />}
      {cancel && (
        <Modal title="Cancel this event?" close={() => set(false)}>
          <Form
            submit="Confirm cancellation"
            onSave={async (v) => {
              let r = await act(
                "cancel",
                { id: e.id, ...v },
                "Event cancelled",
              );
              if (!r.error) set(false);
            }}
          >
            <Field name="reason" label="Reason for students" />
          </Form>
        </Modal>
      )}
    </>
  );
}
function Calendar({ events }: { events: Obj[] }) {
  const { go } = useApp();
  const [cursor, set] = useState(
      () =>
        new Date(
          instant(local(Date.now()).slice(0, 7) + "-01T00:00") + 19800000,
        ),
    ),
    [mode, view] = useState("Month");
  const yr = cursor.getUTCFullYear(),
    mo = cursor.getUTCMonth(),
    month = (step: number) => set(new Date(Date.UTC(yr, mo + step, 1)));
  const date = (i: number) =>
    new Date(Date.UTC(yr, mo, i)).toISOString().slice(0, 10);
  return (
    <Card
      title={cursor.toLocaleDateString("en-IN", {
        timeZone: "UTC",
        month: "long",
        year: "numeric",
      })}
      action={
        <div className="row">
          <button
            aria-label="Previous month"
            className="icon"
            onClick={() => month(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="linebtn"
            onClick={() => view(mode === "Month" ? "Agenda" : "Month")}
          >
            {mode === "Month" ? "Agenda" : "Month"}
          </button>
          <button
            aria-label="Next month"
            className="icon"
            onClick={() => month(1)}
          >
            <ChevronRight />
          </button>
        </div>
      }
    >
      {mode === "Month" ? (
        <div className="cal">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <strong key={d}>{d}</strong>
          ))}
          {Array.from({ length: cursor.getUTCDay() }, (_, i) => (
            <div key={"empty" + i} />
          ))}
          {Array.from(
            { length: new Date(Date.UTC(yr, mo + 1, 0)).getUTCDate() },
            (_, j) => (
              <div
                className={
                  date(j + 1) === local(Date.now()).slice(0, 10) ? "today" : ""
                }
                key={j}
              >
                {j + 1}
                {events
                  .filter((e) => local(e.starts).startsWith(date(j + 1)))
                  .map((e) => (
                    <button
                      title={e.title}
                      key={e.id}
                      onClick={() => go("Discover", e.id)}
                    >
                      {e.title}
                    </button>
                  ))}
              </div>
            ),
          )}
        </div>
      ) : (
        <div>
          {events
            .filter((e) => local(e.starts).startsWith(date(1).slice(0, 7)))
            .map((e) => (
              <button
                className="listrow"
                key={e.id}
                onClick={() => go("Discover", e.id)}
              >
                {when(e.starts, true)} · {e.title}
              </button>
            ))}
          {!events.some((e) =>
            local(e.starts).startsWith(date(1).slice(0, 7)),
          ) && <Empty>No events this month.</Empty>}
        </div>
      )}
    </Card>
  );
}
export function Events() {
  const [upload, selectFile] = useState(false);
  const { d, id, page, open, go } = useApp();
  const [q, query] = useState(""),
    [topic, category] = useState(""),
    [tab, filter] = useState("All"),
    [now, set] = useState(Date.now());
  useEffect(() => {
    let k = setInterval(() => set(Date.now()), 10000);
    return () => clearInterval(k);
  }, []);
  const learner = isStudent(d.me),
    event = d.events.find((x) => x.id === id);
  if (event) return <EventTab key={event.id} event={event} />;
  let rows = d.events
    .filter(
      (e) =>
        page !== "My events" ||
        (e.mine &&
          (e.mine.saved || e.mine.status !== "No response" || e.mine.review)),
    )
    .filter(
      (e) =>
        (!topic || e.type === topic) &&
        [
          e.title,
          e.platform,
          e.type,
          e.tags,
          e.venue,
          e.difficulty,
          e.organizer,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(a.ends < now || !!a.cancelled) -
          Number(b.ends < now || !!b.cancelled) || a.starts - b.starts,
    );
  const tags = learner
    ? [
        "All",
        "For you",
        "Registered",
        "Interested",
        "Saved",
        "Closing soon",
        "Live now",
        "Completed",
      ]
    : ["All", "Open", "Draft", "Live now", "Completed", "Cancelled"];
  if (tab === "For you")
    rows = rank(
      rows.filter(
        (e) =>
          !e.draft &&
          !e.cancelled &&
          e.deadline > now &&
          e.mine?.status !== "Declined" &&
          e.mine?.status !== "Registered",
      ),
      d.me,
    );
  else if (tab !== "All")
    rows = rows.filter(
      (e) =>
        stage(e, now) === tab ||
        e.mine?.status === tab ||
        (tab === "Saved" && e.mine?.saved),
    );
  return (
    <>
      <Title
        title={page === "Discover" ? "Discover events" : page}
        sub="Your campus opportunities · All times in IST"
      >
        {!learner && (
          <button className="linebtn" onClick={() => selectFile(true)}>
            <UploadCloud size={17} />
            Upload competitions
          </button>
        )}
        {!learner && (
          <button className="primary" onClick={() => open("Event")}>
            <Plus />
            Create event
          </button>
        )}
      </Title>
      {!learner && upload && (
        <CompetitionUpload
          done={(saved) => {
            selectFile(false);
            if (!saved) return;
            query("");
            category("");
            filter("Draft");
          }}
        />
      )}
      <div className="filters">
        <input
          type="search"
          value={q}
          onChange={(e) => query(e.target.value)}
          aria-label="Search events"
          placeholder="Search events, topics or platforms"
        />
        <select
          aria-label="Category"
          value={topic}
          onChange={(e) => category(e.target.value)}
        >
          <option value="">All categories</option>
          {types.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      {page === "Calendar" ? (
        <Calendar events={rows.filter((e) => !e.cancelled && !e.draft)} />
      ) : (
        <>
          <div className="tabs">
            {tags.map((s) => (
              <button
                key={s}
                aria-pressed={s === tab}
                onClick={() => filter(s)}
              >
                {s}
              </button>
            ))}
          </div>
          {tab === "For you" && (
            <p>
              Based on your skills and interests. Other open events follow by
              deadline. Check eligibility before registering.
            </p>
          )}
          <div className="grid">
            {rows.map((e, i) => (
              <Card key={e.id} cls="eventcard">
                <div className="row between">
                  <Tile
                    icon={
                      e.max > 1
                        ? Users
                        : e.type === "Workshop"
                          ? CalendarDays
                          : Trophy
                    }
                    i={i % 4}
                  />
                  <Chip
                    i={
                      e.cancelled
                        ? 4
                        : e.deadline < now
                          ? 1
                          : e.deadline - now < 86400000
                            ? 3
                            : 0
                    }
                  >
                    {stage(e, now)}
                  </Chip>
                </div>
                <div className="row">
                  <PlatformLogo name={e.platform} />
                  <small>
                    {e.platform} · {e.type}
                  </small>
                </div>
                <h2>{e.title}</h2>
                <p>
                  {e.matched?.length
                    ? "Matches " + e.matched.join(", ")
                    : e.tags || e.venue || e.organizer}
                </p>
                <div className="grow" />
                <div className="row">
                  <CalendarDays />
                  {when(e.starts, true)}
                </div>
                {e.deadline > now && !e.cancelled && (
                  <small>Register by {when(e.deadline, true)}</small>
                )}
                {learner &&
                  !e.cancelled &&
                  !e.draft &&
                  e.deadline > now &&
                  e.mine?.status !== "Registered" && (
                    <div className="row eventRegister">
                      <Registration event={e} now={now} />
                    </div>
                  )}
                <div className="row between">
                  <button className="text" onClick={() => go("Discover", e.id)}>
                    View details <ChevronRight />
                  </button>
                  {e.mine?.review ? (
                    <Chip>{e.mine.review}</Chip>
                  ) : e.mine?.status !== "No response" && e.mine?.status ? (
                    e.mine.status === "Registered" ? (
                      <span className="registered regText">
                        <Tick size={17} />
                        Registered
                      </span>
                    ) : (
                      <Chip i={1}>{e.mine.status}</Chip>
                    )
                  ) : null}
                  {e.mine?.saved && <Bookmark />}
                </div>
              </Card>
            ))}
          </div>
          {!rows.length && (
            <Card>
              <Empty>
                No events match this view. Try another filter or check back
                later.
              </Empty>
            </Card>
          )}
        </>
      )}
    </>
  );
}
function ReviewTable({ events }: { events: Obj[] }) {
  const { act } = useApp();
  const [choice, pick] = useState<Obj>(),
    [review, decision] = useState("Verified"),
    [error, err] = useState("");
  const entries: Obj[] = events.flatMap((e) =>
    e.rows
      .filter((x: Obj) => x.review || e.ends < Date.now())
      .map((x: Obj) => ({ ...x, event: e })),
  );
  async function file(id: string) {
    const v = await api("file", { id });
    if (!v.file) return;
    const [head, content] = v.file.split(",");
    const blob = new Blob(
      [Uint8Array.from(atob(content), (a) => a.charCodeAt(0))],
      { type: head.slice(5).split(";")[0] },
    );
    saveFile("evidence." + blob.type.split("/")[1], blob);
  }
  return (
    <Card title="Evidence review">
      {!entries.length && <Empty>No submissions are waiting for review.</Empty>}
      {entries
        .sort(
          (a, b) =>
            Number(b.review === "Pending") - Number(a.review === "Pending"),
        )
        .map((r) => (
          <button
            className="listrow"
            key={r.event.id + r.member}
            onClick={() => {
              pick(r);
              err("");
              decision(r.review ? "Verified" : "Absent");
            }}
          >
            <Tile icon={FileCheck2} />
            <div className="grow">
              <strong>{r.name}</strong>
              <small>{r.event.title}</small>
            </div>
            <Chip i={r.review === "Verified" ? 0 : 3}>
              {r.review || "Unresolved"}
            </Chip>
          </button>
        ))}
      {choice && (
        <Modal title={choice.name} close={() => pick(undefined)}>
          <div className="stack">
            <p>{choice.event.title}</p>
            <strong>{choice.result || "No evidence submitted"}</strong>
            {choice.link && (
              <a href={choice.link} target="_blank" rel="noreferrer">
                Open evidence link ↗
              </a>
            )}
            {choice.file && (
              <button
                className="linebtn"
                onClick={() => file(choice.file).catch((e) => err(e.message))}
              >
                <Download />
                Download evidence
              </button>
            )}
            {error && <p className="alert">{error}</p>}
            {choice.history
              ?.filter((x: Obj) => x.decision)
              .map((x: Obj) => (
                <p key={x.at}>
                  {x.decision} · {x.comment} · {x.by}
                </p>
              ))}
            {(!choice.review || choice.review === "Pending") && (
              <Form
                submit="Record decision"
                onSave={async (v) => {
                  const r = await act(
                    "review",
                    {
                      ...v,
                      id: choice.event.id,
                      member: choice.member,
                      version: choice.version || 0,
                      review,
                    },
                    "Review saved",
                  );
                  if (r.error) throw Error(r.error);
                  pick(undefined);
                }}
              >
                <Field
                  name="review"
                  label="Decision"
                  options={
                    choice.review
                      ? ["Verified", "Correction requested", "Rejected"]
                      : ["Absent"]
                  }
                  value={review}
                  onChange={(e: any) => decision(e.target.value)}
                />
                {review === "Verified" && (
                  <Field
                    label="Problems solved (verified)"
                    name="solved"
                    type="number"
                    min={0}
                    max={500}
                    value={0}
                  />
                )}
                <Field
                  name="feedback"
                  label={
                    review === "Absent"
                      ? "Attendance record confirming absence"
                      : "Feedback"
                  }
                  optional={review === "Verified"}
                  type="area"
                />
              </Form>
            )}
          </div>
        </Modal>
      )}
    </Card>
  );
}
export function Reviews() {
  const { d } = useApp();
  return (
    <>
      <Title
        title="Reviews"
        sub="Verify the latest submission for students in your assigned class."
      />
      <ReviewTable events={d.events.filter((e) => !e.cancelled && !e.draft)} />
    </>
  );
}
export function TeamScreen() {
  const { d, act } = useApp();
  const events = d.events.filter((e) => !e.cancelled && e.max > 1);
  return (
    <>
      <Title
        title="Teams"
        sub="Build a team for a campus event. Register separately with the organizer."
      />
      {!events.length && <Empty>No team events yet.</Empty>}
      {events.map((e) => {
        const teams = d.teams.filter((t) => t.event === e.id),
          closed = e.deadline <= Date.now(),
          joined = teams.some((t) =>
            t.users.some((m: Obj) => m.id === d.me.id && m.status === "Joined"),
          );
        return (
          <Card
            key={e.id}
            title={e.title}
            action={
              <Chip>
                {closed ? "Registration closed" : "Up to " + e.max + " people"}
              </Chip>
            }
          >
            {!joined && !closed && (
              <Form
                submit="Create team"
                onSave={(v) =>
                  act(
                    "team",
                    { ...v, id: e.id, action: "create" },
                    "Team created",
                  )
                }
              >
                <div className="pair">
                  <Field name="name" label="Team name" />
                  <Field name="project" label="Project title" />
                </div>
              </Form>
            )}
            {teams.map((t) => {
              const send = (action: string, v = {}) =>
                act(
                  "team",
                  { ...v, id: e.id, team: t.id, action },
                  "Team updated",
                );
              const invited =
                t.users.find((u: Obj) => u.id === d.me.id)?.status ===
                "Invited";
              return (
                <div key={t.id} className="stack">
                  <h3>
                    {t.name} · {t.project}
                  </h3>
                  {t.link && (
                    <a href={t.link} target="_blank" rel="noreferrer">
                      Project repository ↗
                    </a>
                  )}
                  <div className="row">
                    {t.users.map((u: Obj) => (
                      <Chip key={u.id}>
                        {u.name} · {u.status}
                      </Chip>
                    ))}
                  </div>
                  {!closed && invited && (
                    <div className="row">
                      <button
                        className="primary"
                        onClick={() => send("accept")}
                      >
                        Accept
                      </button>
                      <button
                        className="linebtn"
                        onClick={() => send("decline")}
                      >
                        Decline
                      </button>
                    </div>
                  )}
                  {!closed && t.owner === d.me.id && (
                    <>
                      <Form
                        submit="Invite teammate"
                        onSave={(v) => send("invite", v)}
                      >
                        <Field
                          name="member"
                          label="Classmate"
                          options={[
                            ["", "Select a classmate"],
                            ...d.directory
                              .filter(
                                (x) => !t.users.some((u: Obj) => u.id === x.id),
                              )
                              .map((x) => [x.id, x.name]),
                          ]}
                        />
                      </Form>
                      <Form
                        submit="Update project"
                        onSave={(v) => send("update", v)}
                      >
                        <Field
                          name="project"
                          label="Project"
                          value={t.project}
                        />
                        <Field
                          name="link"
                          label="Repository URL"
                          type="url"
                          value={t.link}
                        />
                      </Form>
                    </>
                  )}
                </div>
              );
            })}
          </Card>
        );
      })}
    </>
  );
}
