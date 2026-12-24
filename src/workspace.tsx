import { Charts, RollCall } from "./reports";
import { InstallButton } from "./install";
import { FacultyFields } from "./kit";
import { lazy, Suspense, useState } from "react";
import {
  BookOpen,
  UserPlus,
  Plus,
  Download,
  Upload,
  Copy,
  ChevronRight,
  X,
  CheckCircle,
  Trash2,
  Shield,
  FileCheck2,
  Trophy,
  Printer,
  ArrowUpRight,
  GraduationCap,
  UserRound,
  MessagesSquare,
  RefreshCw,
  ClipboardList,
  Goal,
  Target,
  CalendarDays,
  Link2,
  History,
  Bookmark,
} from "lucide-react";
const Roster = lazy(() =>
  import("./roster")
    .then((m) => ({ default: m.Roster }))
    .catch(() => ({
      default: () => (
        <Card title="Bulk import couldn’t load">
          <button className="linebtn" onClick={() => location.reload()}>
            Reload bulk import
          </button>
        </Card>
      ),
    })),
);
import {
  Card,
  Title,
  Tile,
  Field,
  Modal,
  Avatar,
  Chip,
  Form,
  useApp,
  Empty,
  when,
  ago,
  isStudent,
  pct,
  classOf,
  className,
  csv,
  roles,
  type Obj,
  saveFile,
} from "./core";
import { Members, Stats } from "./home";
export function ManagementDialog({ kind, x }: { kind: string; x: Obj }) {
  const { d, act, close, open, note, busy } = useApp(),
    m = d.me,
    admin = m.role === "Administrator";
  const [role, setRole] = useState<string>(
      kind === "Invite" && x.role
        ? x.role
        : d.adminTools.assign[0] || "Student",
    ),
    [confirmation, confirmEmail] = useState(""),
    [error, err] = useState(""),
    [status, put] = useState("");
  const choices = d.classes.map((c) => [c.id, className(c) + " · " + c.term]);
  const departments: string[] = d.adminTools.units;
  const [dept, unit] = useState<string>(x.department || departments[0] || "");
  async function send(op: string, v: Obj) {
    const r = await act(op, v, "Saved");
    if (r.error) {
      err(r.error);
      return;
    }
    if (r.invites)
      open("Private invitations", { list: r.invites, delivery: r.delivery });
    else close();
  }
  let body = null,
    title = kind;
  if (kind === "Department profile") {
    const chosen =
      d.departmentProfiles.find((v: Obj) => v.department === dept) || {};
    body = (
      <Form
        submit="Save department"
        onSave={(v) => send("departmentProfile", v)}
      >
        <Field
          name="department"
          label="Department"
          value={dept}
          options={departments}
          onChange={(e: any) => unit(e.target.value)}
        />
        <div className="stack" key={dept}>
          <Field
            name="code"
            label="Department code"
            maxLength={20}
            value={chosen.code}
            placeholder="AI & DS"
          />
          <Field
            name="office"
            label="Department office"
            maxLength={80}
            value={chosen.office}
            placeholder="Block and room"
          />
          <Field
            name="contact"
            label="Department email"
            type="email"
            value={chosen.contact}
          />
        </div>
      </Form>
    );
  } else if (kind === "Department") {
    body = (
      <Form submit="Add department" onSave={(v) => send("department", v)}>
        <Field
          name="department"
          label="Department name"
          value={departments.length ? "" : "AIDS"}
          placeholder="AI & Data Science"
        />
      </Form>
    );
  } else if (kind === "Staff") {
    title = "Class adviser and mentor";
    body = (
      <Form
        submit="Save teachers"
        onSave={(v) => send("staff", { ...v, id: x.id })}
      >
        <strong>{className(x)}</strong>
        <FacultyFields department={x.department} value={x.staff} />
      </Form>
    );
  } else if (kind === "Class") {
    title = "Create a class";
    body = (
      <Form submit="Create class" onSave={(v) => send("class", v)}>
        {!departments.length && (
          <div className="notice">
            Add a department and invite its two teachers first.{" "}
            <button
              className="text"
              type="button"
              onClick={() => open("Department")}
            >
              Add department
            </button>
          </div>
        )}
        <Field
          name="department"
          label="Department"
          value={dept}
          options={departments}
          onChange={(e: any) => unit(e.target.value)}
        />
        <Field
          label="Programme"
          name="programme"
          placeholder="B.Tech"
          optional
        />
        <Field
          name="name"
          label="Year and section"
          value={
            dept === "AIDS" && !d.classes.some((c) => c.name === "AIDS-A")
              ? "AIDS-A"
              : ""
          }
          placeholder="Year 2 · Section A"
        />
        <Field
          name="term"
          label="Academic year / term"
          placeholder="2026–27, semester 3"
        />
        <FacultyFields department={dept} />
      </Form>
    );
  } else if (kind === "Invite") {
    title = role === "Administrator" ? "Add administrator" : "Add a member";
    body = (
      <Form submit="Create invitation" onSave={(v) => send("invite", v)}>
        <Field name="name" label="Full name" />
        <Field
          name="email"
          label={
            ["Student", "Class Rep"].includes(role)
              ? "College email (optional)"
              : "College email"
          }
          optional={["Student", "Class Rep"].includes(role)}
          type="email"
        />
        <Field
          name="role"
          label="Role"
          options={d.adminTools.assign}
          value={role}
          onChange={(e: any) => setRole(e.target.value)}
        />
        {role === "Administrator" && (
          <div className="adminGrant">
            <Shield size={22} />
            <div>
              <strong>Full access to {d.label}</strong>
              <p>
                This person can add and delete other accounts, including
                administrators, manage classes and assign quizzes.
              </p>
            </div>
          </div>
        )}
        {["Student", "Class Rep"].includes(role) && (
          <>
            {choices.length ? (
              <Field
                name="classId"
                label="Assigned class"
                options={choices}
                value={x.classId}
              />
            ) : (
              <p className="notice">Create a class before inviting students.</p>
            )}
            <Field name="roll" label="Register number / username" />
            <small>
              Without a college email, set a temporary password. After signing
              in, the student will enter a private invitation, mobile number and
              email verification code.
            </small>
          </>
        )}
        {role === "Teacher" && (
          <>
            <Field label="Department" name="department" options={departments} />
            {!departments.length && (
              <p>Ask the administrator to add a department first.</p>
            )}
            <small>
              Assign this teacher as an adviser or mentor under Classes.
            </small>
          </>
        )}
        {role === "HoD" && (
          <>
            <Field name="department" label="Assigned department" list="units" />
            <datalist id="units">
              {departments.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </>
        )}
        {role === "Dean" && (
          <p className="notice">
            Deans can see the whole college and invite HoDs and teachers.
          </p>
        )}
        <Field
          label="Mobile for contest SMS (optional)"
          name="phone"
          type="tel"
          placeholder="+91…"
          optional
        />
        <small>
          Use an opted-in number. The recipient can change delivery in Settings.
        </small>
        <Field
          label="Temporary password (optional)"
          name="starter"
          type="password"
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          optional
        />
        {!d.demo &&
          (d.channels?.email ? (
            <Field
              name="sendEmail"
              type="checkbox"
              optional
              label="Email a private invitation and role link now"
            />
          ) : (
            <small>
              Connect your email sender and HTTPS site address to send
              invitations directly.
            </small>
          ))}
        <p className="notice">
          The invitation expires in 7 days. Give it only to the assigned person.
          For someone who already has an account, use their current email to add
          a role.
        </p>
      </Form>
    );
  } else if (kind === "Private invitations") {
    title =
      x.list.length === 1
        ? "Private invitation"
        : x.list.length + " invitations created";
    body = (
      <div className="stack">
        <p>
          {d.demo
            ? "These sample codes work only as a preview."
            : "Save the codes now. Give each person only their own code and share the temporary password separately. Students without an assigned email sign in with their register number first."}
        </p>
        {x.delivery && (
          <p role="status" className="notice">
            {x.delivery}
          </p>
        )}
        {x.list.slice(0, 5).map((r: Obj) => (
          <div key={r.code}>
            <strong>
              {r.name} · {r.email || r.roll} · {r.role}
            </strong>
            {r.signInPath && (
              <div className="invitePath">
                <input
                  aria-label={r.role + " portal address"}
                  readOnly
                  value={location.origin + r.signInPath}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  className="text"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        location.origin + r.signInPath,
                      );
                      put(r.role + " sign-in link copied");
                    } catch {
                      put("Select the address and copy it manually.");
                    }
                  }}
                >
                  <Copy size={15} />
                  Copy sign-in link
                </button>
              </div>
            )}
            <code>{r.code}</code>
            <button
              className="text"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(r.code);
                  put("Invitation copied");
                } catch {
                  put("Select the code above to copy it.");
                }
              }}
            >
              <Copy />
              Copy code
            </button>
          </div>
        ))}
        {status && <small role="status">{status}</small>}
        <button
          className="linebtn"
          onClick={() =>
            csv("Private-invitations", [
              [
                "Name",
                "Register number",
                "Email",
                "Role",
                "Invitation",
                "Sign-in link",
              ],
              ...x.list.map((i: Obj) => [
                i.name,
                i.roll,
                i.email,
                i.role,
                i.code,
                i.signInPath ? location.origin + i.signInPath : "",
              ]),
            ])
          }
        >
          <Download />
          Save all codes privately
        </button>
        <button className="primary" onClick={close}>
          Done
        </button>
      </div>
    );
  } else if (
    admin &&
    (kind === "Delete account" || kind === "Cancel invitation")
  ) {
    const cancel = kind === "Cancel invitation";
    const affected: Obj[] = x.affected;
    title = cancel ? "Cancel invitation?" : "Delete account?";
    body = (
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            busy ||
            confirmation.trim().toLowerCase() !==
              (x.email || x.roll).toLowerCase()
          )
            return;
          const r = await act(cancel ? "cancelInvite" : "deleteAccount", {
            id: x.id,
            confirmEmail: confirmation,
            memberIds: affected.map((a) => a.id),
          });
          if (r.error) err(r.error);
          else close();
        }}
      >
        <div className="personSummary">
          <Avatar name={x.name} />
          <div>
            <strong>{x.name}</strong>
            <small>{x.email}</small>
          </div>
        </div>
        <div className="accountWarning">
          <strong>
            {cancel
              ? "The invitation will stop working."
              : "This cannot be undone."}
          </strong>
          <p>
            {cancel
              ? "Only this pending invitation will be removed. Other roles will stay active."
              : "This removes all roles, invitations, quiz results, projects and event submissions for this email at " +
                d.label +
                ". Access to other colleges stays unchanged."}
          </p>
          {!cancel && d.cloud && !d.demo && (
            <p>
              If this is their last college, SkillTrail will also request
              deletion of the linked Supabase sign-in.
            </p>
          )}
        </div>
        <div>
          <small>{cancel ? "Invitation to cancel" : "Roles to remove"}</small>
          {affected.map((a) => (
            <div className="between rolePreview" key={a.id}>
              <strong>{a.role}</strong>
              <small>
                {a.classId
                  ? className(classOf(d, a.classId))
                  : a.departments?.join(", ") || d.label}
              </small>
            </div>
          ))}
        </div>
        <label>
          Type {x.email || x.roll} to confirm
          <input
            name="confirmEmail"
            type={x.email ? "email" : "text"}
            autoComplete="off"
            spellCheck={false}
            required
            value={confirmation}
            onChange={(e) => confirmEmail(e.target.value)}
          />
        </label>
        <div className="row end">
          <button
            type="button"
            className="linebtn"
            disabled={busy}
            onClick={close}
          >
            {cancel ? "Keep invitation" : "Keep account"}
          </button>
          <button
            className="danger finalDelete"
            disabled={
              busy ||
              confirmation.trim().toLowerCase() !==
                (x.email || x.roll).toLowerCase()
            }
          >
            <Trash2 size={18} />
            {busy ? "Please wait…" : kind}
          </button>
        </div>
      </form>
    );
  } else if (kind === "Member") {
    title = x.name;
    body = (
      <div className="stack">
        <p>
          {x.role} · {className(classOf(d, x.classId))}
        </p>
        {x.email && <p>{x.email}</p>}
        {x.roll && <strong>{x.roll}</strong>}
        {x.skills && <p>{x.skills}</p>}
        {x.bio && <p>{x.bio}</p>}
        {d.items
          .filter((i) => i.member === x.id)
          .map((i) => (
            <div key={i.id}>
              <small>{i.kind}</small>
              <strong>{i.name}</strong> {i.detail}
            </div>
          ))}
        {admin && x.email === m.email && x.joined && (
          <p className="notice">
            This is your account. You cannot suspend or delete it.
          </p>
        )}
        {admin && (!x.joined || x.email !== m.email) && (
          <>
            {!x.joined && x.active && (
              <Form
                submit="Replace invitation"
                onSave={(v) => send("renew", { id: x.id, ...v })}
              >
                <p>
                  {x.expires && x.expires > Date.now()
                    ? "Expires " + when(x.expires, true) + " IST"
                    : "Invitation expired or inactive"}
                </p>
                <Field
                  label={
                    x.shared
                      ? "New temporary password (blank keeps current)"
                      : "Temporary password (optional)"
                  }
                  name="starter"
                  type="password"
                  minLength={10}
                  maxLength={128}
                  optional
                  autoComplete="new-password"
                />
              </Form>
            )}
            {x.classId && x.role !== "Teacher" && choices.length > 1 && (
              <Form
                submit="Transfer to this class"
                onSave={(v) => send("transfer", { id: x.id, ...v })}
              >
                <Field
                  name="classId"
                  label="Class"
                  options={choices}
                  value={x.classId}
                />
              </Form>
            )}
            {x.joined && (
              <button
                className="linebtn"
                onClick={() => {
                  if (
                    confirm(
                      (x.active ? "Suspend " : "Restore ") +
                        x.role +
                        " access for " +
                        x.name +
                        "?",
                    )
                  )
                    send("access", { id: x.id });
                }}
              >
                {x.active ? "Suspend access" : "Restore access"}
              </button>
            )}
            {!x.joined && !x.active && (
              <button
                className="linebtn"
                onClick={() => send("access", { id: x.id })}
              >
                Restore access
              </button>
            )}
            <button
              className="danger"
              onClick={() =>
                open(x.joined ? "Delete account" : "Cancel invitation", {
                  ...x,
                  affected: x.joined
                    ? d.members.filter((a) => a.email === x.email)
                    : [x],
                })
              }
            >
              <Trash2 size={18} />
              {x.joined ? "Delete account" : "Cancel invitation"}
            </button>
          </>
        )}
      </div>
    );
  } else if (kind === "Mentor") {
    title = x.id ? "Respond to " + x.name : "Request mentoring";
    body = (
      <Form submit="Send" onSave={(v) => send("mentor", { ...v, id: x.id })}>
        {x.id ? (
          <>
            <p>{x.topic}</p>
            <Field
              name="reply"
              label="Your reply"
              type="area"
              value={x.reply}
            />
            <Field name="closed" label="Close this request" type="checkbox" />
          </>
        ) : (
          <Field
            name="topic"
            type="area"
            label="What would you like help with?"
            placeholder="I need help with graph traversal…"
          />
        )}
      </Form>
    );
  }
  return (
    <Modal title={title} close={close}>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {body}
    </Modal>
  );
}
export function College() {
  const { d, page, open, act, go } = useApp();
  const [filter, select] = useState("");
  if (page === "People" && d.me.role !== "Administrator")
    return (
      <>
        <Title
          title="People"
          sub={"You can invite " + d.adminTools.assign.join(", ") + "."}
        >
          {d.adminTools.canCreate && (
            <button className="linebtn" onClick={() => go("Bulk import")}>
              <Upload />
              Register a class
            </button>
          )}
          <button className="primary" onClick={() => open("Invite")}>
            <UserPlus />
            Add member
          </button>
        </Title>
        {d.me.role === "Teacher" ? (
          <Members />
        ) : (
          <Card title="Faculty and leadership">
            {d.staffList.map((x: Obj, i: number) => (
              <div key={i} className="listrow">
                <Avatar name={x.name} i={i} />
                <div className="grow">
                  <strong>{x.name}</strong>
                  <small>
                    {x.role} · {x.departments.join(", ") || "KIT"}
                  </small>
                </div>
                <Chip>
                  {x.active ? (x.joined ? "Active" : "Invited") : "Suspended"}
                </Chip>
              </div>
            ))}
          </Card>
        )}
      </>
    );
  if (page === "People")
    return (
      <>
        <Title
          title="People"
          sub="Manage accounts and invitations for your college."
        >
          <button className="linebtn" onClick={() => go("Bulk import")}>
            <Upload />
            Register a class
          </button>
          <button
            className="linebtn"
            onClick={() => open("Invite", { role: "Administrator" })}
          >
            <Shield />
            Add administrator
          </button>
          <button className="primary" onClick={() => open("Invite")}>
            <UserPlus />
            Add member
          </button>
        </Title>
        <Members />
      </>
    );
  if (page === "Classes")
    return (
      <>
        <Title title="Classes" sub={d.label}>
          {d.me.role === "Administrator" && (
            <button className="linebtn" onClick={() => open("Department")}>
              Add department
            </button>
          )}
          {["Administrator", "HoD"].includes(d.me.role) &&
            d.adminTools.units.length > 0 && (
              <button
                className="linebtn"
                onClick={() => open("Department profile")}
              >
                Department profile
              </button>
            )}
          {d.adminTools.assign.includes("Teacher") && (
            <button
              className="linebtn"
              onClick={() => open("Invite", { role: "Teacher" })}
            >
              Invite teacher
            </button>
          )}
          {d.adminTools.canCreate && (
            <button className="primary" onClick={() => open("Class")}>
              <Plus />
              Create class
            </button>
          )}
        </Title>
        {d.departmentProfiles.length > 0 && (
          <div className="grid">
            {d.departmentProfiles.map((p: Obj) => (
              <Card key={p.department} title={p.department}>
                <p>
                  {p.code} · {p.office}
                </p>
                <small>{p.contact}</small>
              </Card>
            ))}
          </div>
        )}
        <div className="grid">
          {d.classes.map((c) => (
            <Card key={c.id} title={c.name}>
              <p>
                {c.department} · {c.programme} · {c.term}
              </p>
              <div className="listrow">
                <strong>{c.total} students</strong>
                <span className="grow" />
                <Chip>{pct(c.complete, c.total)} complete</Chip>
              </div>
              <progress
                style={{ width: "100%" }}
                value={c.complete}
                max={c.total || 1}
              />
              <small>{c.linked} students with linked accounts</small>
              <div className="stack staffCard">
                <div className="between">
                  <small>Class adviser</small>
                  <b>{c.staffNames.adviser || "Unassigned"}</b>
                </div>
                <div className="between">
                  <small>Mentor</small>
                  <b>{c.staffNames.mentor || "Unassigned"}</b>
                </div>
                {d.adminTools.canCreate && (
                  <div className="row">
                    <button
                      className="linebtn"
                      onClick={() => open("Staff", c)}
                    >
                      Manage teachers
                    </button>
                    <button
                      className="text"
                      onClick={() =>
                        open("Invite", { role: "Student", classId: c.id })
                      }
                    >
                      Add student
                    </button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
        {!d.classes.length && (
          <Card>
            <Empty>Start by creating a class.</Empty>
          </Card>
        )}
      </>
    );
  if (page === "Audit")
    return (
      <>
        <Title
          title="Activity log"
          sub="Last 180 recorded changes for your college."
        />
        <Card title="Notification delivery">
          <p>
            {Object.entries(d.jobs)
              .map(([k, v]) => k + " · " + v)
              .join("  /  ") || "No external deliveries yet."}
          </p>
        </Card>
        <Card>
          {d.audit.map((x, i) => (
            <div className="listrow" key={i}>
              <Tile icon={History} />
              <div className="grow">
                <strong>
                  {x.actor} · {x.action}
                </strong>
                <small>{x.role}</small>
              </div>
              <small>{when(x.at, true)}</small>
            </div>
          ))}
        </Card>
      </>
    );
  if (page === "Reports") {
    const events = d.events.filter(
      (e) =>
        !e.cancelled && !e.draft && e.report && (!filter || e.id === filter),
    );
    const summary = events.reduce(
      (s, e) => {
        for (let k of Object.keys(s)) s[k] += e.report[k];
        return s;
      },
      {
        total: 0,
        registered: 0,
        verified: 0,
        absent: 0,
        unresolved: 0,
        pending: 0,
      },
    );
    const exportRows = () =>
      csv("SkillTrail-participation", [
        [
          "Event",
          "Start (IST)",
          "Eligible",
          "Registered",
          "Verified",
          "Absent",
          "Unresolved",
          "Verified share",
        ],
        ...events.map((e) => [
          e.title,
          when(e.starts, true),
          e.report.total,
          e.report.registered,
          e.report.verified,
          e.report.absent,
          e.report.unresolved,
          pct(e.report.verified, e.report.total),
        ]),
      ]);
    return (
      <>
        <Title
          title="Participation reports"
          sub="Counts are student–event pairs. Future rosters are provisional."
        >
          <button className="linebtn" onClick={() => window.print()}>
            <Printer />
            Print
          </button>
          <button className="primary" onClick={exportRows}>
            <Download />
            Export CSV
          </button>
        </Title>
        <Charts />
        <RollCall /> <h2>Event totals</h2>
        <select
          aria-label="Report filter"
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All published events</option>
          {d.events
            .filter((e) => !e.draft && !e.cancelled)
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
        </select>
        <Stats
          data={[
            [
              "Eligible",
              summary.total,
              "Across selected events",
              GraduationCap,
            ],
            [
              "Registered",
              summary.registered,
              pct(summary.registered, summary.total) + " of eligible",
              Bookmark,
            ],
            [
              "Verified",
              summary.verified,
              pct(summary.verified, summary.total) + " of eligible",
              CheckCircle,
            ],
            [
              "Unresolved",
              summary.unresolved,
              summary.pending + " pending review",
              ClipboardList,
            ],
          ]}
        />
        <Card title="Verified participation">
          {events.map((e) => (
            <button
              className="listrow"
              key={e.id}
              onClick={() => go("Discover", e.id)}
            >
              <div className="grow">
                <strong>{e.title}</strong>
                <small>
                  {e.report.registered} registered · {e.report.absent} absent ·{" "}
                  {e.report.unresolved} unresolved
                </small>
              </div>
              <progress value={e.report.verified} max={e.report.total || 1} />
              <b>
                {e.report.verified} of {e.report.total}
              </b>
              <ChevronRight />
            </button>
          ))}
          {!events.length && <Empty>Publish an event to start a report.</Empty>}
        </Card>
      </>
    );
  }
  if (page === "Bulk import" && d.adminTools.canCreate)
    return (
      <Suspense fallback={<p role="status">Opening bulk import…</p>}>
        <Roster />
      </Suspense>
    );
  return null;
}
import { destination } from "../server/platforms.mjs";
export function Info() {
  const { d, act } = useApp();
  return (
    <Card title="Public profile activity">
      {d.items
        .filter((i) => i.kind === "Account" && i.member === d.me.id)
        .map((i) => {
          const dest = destination(i.name, i.detail, i.link)?.profile;
          return (
            <div key={i.id} className="listrow">
              <div className="grow">
                <strong>{i.name}</strong>
                <small>
                  {i.opens || 0} opens from SkillTrail ·{" "}
                  {i.lastOpened ? ago(i.lastOpened) + " · " : ""}
                  {i.sync?.repositories !== undefined
                    ? i.sync.repositories +
                      " public repositories · " +
                      ago(i.sync.at)
                    : i.sync
                      ? i.sync.solved +
                        " distinct solved in " +
                        i.sync.window +
                        " recent submissions · " +
                        ago(i.sync.at)
                      : "Self-reported username"}
                </small>
              </div>
              {dest && (
                <a
                  href={dest}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => act("platformOpen", { id: i.id })}
                >
                  Open ↗
                </a>
              )}
              {!d.demo &&
                ["Codeforces", "GitHub", "AtCoder"].includes(i.name) && (
                  <button
                    className="text"
                    onClick={() =>
                      act("sync", { id: i.id }, "Snapshot updated")
                    }
                  >
                    <RefreshCw />
                    Refresh
                  </button>
                )}
            </div>
          );
        })}
      <small>
        Codeforces supports a manual refresh of up to 1,000 recent public
        submissions. GitHub shows public repositories. AtCoder uses the AtCoder
        Problems feed. Opens count link clicks only. Other sites provide links.
      </small>
    </Card>
  );
}
async function pushSubscription(k: string) {
  if (!k || !("serviceWorker" in navigator) || !("PushManager" in window))
    throw Error("Push is unavailable in this browser.");
  await navigator.serviceWorker.register("/sw.js");
  let reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: k,
    }));
  return sub.toJSON();
}
export function Learning() {
  const { page, d, act, open, go } = useApp(),
    m = d.me,
    p = m.prefs || {};
  const [disabled, change] = useState(false);
  const verified = d.events.filter((e) => e.mine?.review === "Verified");
  const rows = (kind: string) =>
    d.items.filter((i) => i.kind === kind && i.member === m.id);
  function entries(kind: string) {
    return (
      <Card
        title={kind === "Practice" ? "Mistake notebook" : kind + "s"}
        action={
          <button className="text" onClick={() => open(kind)}>
            <Plus />
            Add {kind.toLowerCase()}
          </button>
        }
      >
        {rows(kind)
          .sort((a, b) => (a.due || Infinity) - (b.due || Infinity))
          .map((i) => (
            <button
              key={i.id}
              className="listrow"
              onClick={() => open(kind, i)}
            >
              <div className="grow">
                <strong>{i.name}</strong>
                <small>
                  {[i.tags, i.due ? when(i.due) : "", i.detail]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              <Chip i={kind === "Achievement" ? 3 : i.progress === 100 ? 0 : 1}>
                {kind === "Achievement" ? "Self-reported" : i.progress + "%"}
              </Chip>
              <ChevronRight />
            </button>
          ))}
        {!rows(kind).length && (
          <Empty>Add your first {kind.toLowerCase()}.</Empty>
        )}
      </Card>
    );
  }
  if (page === "Settings")
    return (
      <>
        <Title title="Settings" sub={m.email + " · " + m.role}>
          <InstallButton settings />
        </Title>
        <div className="split">
          <Card title="Notification preferences">
            <Form
              submit="Save preferences"
              onSave={async (v) => {
                if (v.push)
                  v.subscription = await pushSubscription(d.channels.push);
                const r = await act("prefs", v, "Preferences saved");
                if (r.error) throw Error(r.error);
              }}
            >
              <Field
                name="lead"
                label="Default reminder in minutes"
                type="number"
                min={1}
                max={10080}
                value={p.lead || 30}
              />
              <Field
                name="topics"
                label="New event topics or platforms (comma separated)"
                value={p.topics}
                placeholder="Blank for all"
                optional
              />
              <div className="pair">
                <Field
                  name="from"
                  label="Quiet from (IST)"
                  type="time"
                  value={p.from}
                  optional
                />
                <Field
                  name="until"
                  label="Until (IST)"
                  type="time"
                  value={p.until}
                  optional
                />
              </div>
              <Field
                name="mute"
                type="checkbox"
                label="Mute new event notices"
                value={p.mute}
              />
              <Field
                name="weekly"
                type="checkbox"
                label="Monday summary"
                value={p.weekly}
              />
              {d.channels?.email && !d.demo ? (
                <Field
                  name="email"
                  label="Email updates"
                  type="checkbox"
                  value={p.email !== false}
                />
              ) : (
                <small>
                  Email delivery needs an SMTP sender. In-app contest alerts are
                  on.
                </small>
              )}
              <Field
                label="Mobile number for contest alerts"
                type="tel"
                name="phone"
                optional
                value={m.phone}
                placeholder="+91…"
              />
              <Field
                label="Send contest alerts by SMS too"
                type="checkbox"
                name="sms"
                value={p.sms}
              />
              <small>
                Alerts arrive 30 minutes before contests.{" "}
                {d.channels?.sms
                  ? "SMS provider connected."
                  : "SMS is waiting for provider setup."}
              </small>
              {d.channels?.push && !d.demo ? (
                <Field
                  name="push"
                  label="Browser notifications"
                  type="checkbox"
                  value={p.push}
                />
              ) : (
                <small>
                  Browser push is off. In-app notices are available.
                </small>
              )}
            </Form>
          </Card>
          <div className="stack">
            <Card title="Account">
              <p>
                {m.name} · {d.label}
              </p>
              <p>{classOf(d, m.classId)?.name}</p>
              <p>
                {d.demo
                  ? "Sample campus"
                  : d.cloud
                    ? "Supabase database · Email verification"
                    : d.channels?.email
                      ? "Local database · Email enabled"
                      : "Local database · Private invitations"}
              </p>
              <button className="text" onClick={() => open("Workspace")}>
                Manage session
              </button>
            </Card>
            {!d.demo && (
              <Card title="Change password">
                <Form
                  submit="Save password"
                  onSave={async (v) => {
                    let r = await act("changePassword", v, "Password changed");
                    if (r.error) throw Error(r.error);
                    change(!disabled);
                  }}
                  key={String(disabled)}
                >
                  <Field name="old" label="Current password" type="password" />
                  <Field
                    name="next"
                    label="New password"
                    type="password"
                    minLength={10}
                  />
                </Form>
              </Card>
            )}
            {m.role === "Administrator" && (
              <Card title="Institution">
                <p>{d.label}</p>
                <button className="text" onClick={() => go("Sign-in links")}>
                  Manage sign-in links
                </button>
              </Card>
            )}
          </div>
        </div>
      </>
    );
  if (page === "My profile")
    return (
      <>
        <Title title={m.name} sub={className(classOf(d, m.classId))} />
        <div className="dashboard">
          <Card title="My profile">
            <Form
              submit="Save changes"
              onSave={(v) => act("profile", v, "Profile saved")}
            >
              <Field
                name="bio"
                label="About me"
                type="area"
                value={m.bio}
                optional
              />
              <Field
                name="skills"
                label="Skills"
                value={m.skills}
                placeholder="Java, Python, SQL"
                optional
              />
              <Field
                name="interests"
                label="Topics I want to learn"
                value={m.interests}
                optional
              />
              <Field name="goal" label="Career goal" value={m.goal} optional />
              <Field
                name="minutes"
                label="Daily practice minutes"
                type="number"
                min={1}
                max={240}
                value={m.minutes || 30}
              />
              <Field
                name="portfolio"
                label="Portfolio URL"
                type="url"
                value={m.portfolio}
                optional
              />
            </Form>
          </Card>
          <Card title={"Profile · " + m.percent + "%"}>
            <progress style={{ width: "100%" }} value={m.percent} max={100} />
            <p>
              Complete your bio, skills, interests, first project and first
              platform account. Each counts for 20%.
            </p>
            <div className="listrow">
              <strong>Register number</strong>
              {m.roll || "Unassigned"}
            </div>
            <p>{m.email}</p>
          </Card>
        </div>
      </>
    );
  if (page === "Mentoring")
    return (
      <>
        <Title
          title="Mentoring"
          sub={
            isStudent(m)
              ? "Share a request with teachers assigned to your class."
              : "Support students in your assigned class."
          }
        >
          {isStudent(m) && (
            <button className="primary" onClick={() => open("Mentor")}>
              Request help
            </button>
          )}
        </Title>
        {d.mentors.map((r) => (
          <Card key={r.id} title={r.name} action={<Chip>{r.status}</Chip>}>
            <p>{r.topic}</p>
            {r.reply && <p className="notice">{r.reply}</p>}
            {!isStudent(m) && (
              <button className="text" onClick={() => open("Mentor", r)}>
                Respond
              </button>
            )}
          </Card>
        ))}
        {!d.mentors.length && <Empty>No requests yet.</Empty>}
      </>
    );
  if (page === "Passport")
    return (
      <>
        <Title title="Skill passport" sub={m.name + " · " + d.label}>
          <button className="primary" onClick={() => window.print()}>
            <Printer /> Print or save PDF
          </button>
        </Title>
        <Card title="Teacher-verified results">
          {verified.map((e) => (
            <div key={e.id} className="listrow">
              <Tile icon={Trophy} />
              <div className="grow">
                <strong>{e.title}</strong>
                <small>
                  {e.mine.result} · {when(e.starts)}
                </small>
              </div>
              <Chip>Verified</Chip>
            </div>
          ))}
          {!verified.length && (
            <Empty>Your verified event results will appear here.</Empty>
          )}
        </Card>
        {entries("Achievement")}
        {entries("Course")}
      </>
    );
  const attempts = rows("Practice"),
    pending = attempts
      .filter((i) => i.progress < 100)
      .sort((a, b) => (a.due || Infinity) - (b.due || Infinity));
  const topics = [
    ...new Set(
      attempts.map((i) =>
        String(i.tags || "General")
          .trim()
          .toLowerCase(),
      ),
    ),
  ];
  return (
    <>
      <Title
        title="Practice"
        sub="Review mistakes, set goals and plan your next week."
      />
      <div className="split">
        {entries("Practice")}
        {entries("Goal")}
      </div>
      <div className="split">
        <Card title="Seven-day plan">
          {Array.from({ length: 7 }, (_, j) => (
            <div className="listrow" key={j}>
              <small>
                {new Date(Date.now() + j * 86400000).toLocaleDateString(
                  "en-IN",
                  {
                    weekday: "short",
                    day: "numeric",
                    timeZone: "Asia/Kolkata",
                  },
                )}
              </small>
              <strong className="grow">
                {pending.length
                  ? pending[j % pending.length].name
                  : "Choose a practice problem"}
              </strong>
              <Chip>{m.minutes || 30} min</Chip>
            </div>
          ))}
        </Card>
        <Card title="Topic review">
          {topics.map((k) => {
            const t = attempts.filter(
                (i) =>
                  String(i.tags || "General")
                    .trim()
                    .toLowerCase() === k,
              ),
              solved = t.filter((i) => i.progress === 100).length;
            return (
              <div className="listrow" key={k}>
                <strong className="grow">{k}</strong>
                <span>
                  {solved} of {t.length}
                </span>
                <Chip i={t.length < 5 ? 1 : solved / t.length < 0.8 ? 3 : 0}>
                  {t.length < 5
                    ? "Need 5 entries"
                    : solved / t.length < 0.8
                      ? "Review"
                      : "On track"}
                </Chip>
              </div>
            );
          })}
          <small>
            Each notebook entry represents one problem. The review target is 80%
            solved. The plan cycles through unfinished problems, starting with
            the earliest review date.
          </small>
          <button className="text" onClick={() => go("Discover")}>
            Find events <ArrowUpRight />
          </button>
        </Card>
      </div>
    </>
  );
}
