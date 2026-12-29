import { Streaks } from "./streaks";
import { RoleAction } from "./learning";
import { ClassPlace } from "./moments";
import { StudentHub } from "./kit";
import { Metrics } from "./breakdown";
import { StudioLink } from "./studio";
import { useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Plus,
  Target,
  FolderKanban,
  Link2,
  CodeXml,
  Terminal,
  Coffee,
  CheckCircle2,
  Megaphone,
  Users,
  GraduationCap,
  BookOpen,
  MessageCircle,
  Award,
  School,
  ChartSpline,
  Shield,
  Download,
  FileSpreadsheet,
  ChevronRight,
  UserPlus,
} from "lucide-react";
import {
  Card,
  Title,
  Tile,
  Avatar,
  Chip,
  Jump,
  useApp,
  Empty,
  when,
  ago,
  isStudent,
  pct,
  brand,
  roles,
  classOf,
  className,
  csv,
  type Obj,
} from "./core";

export function Projects({ mini = false }: { mini?: boolean }) {
  const { d, open } = useApp();
  const rows = d.items.filter(
    (i) => i.member === d.me.id && i.kind === "Project",
  );
  return (
    <Card
      title="My projects"
      action={
        mini ? (
          <Jump to="Projects" label="All projects" />
        ) : (
          <button className="text" onClick={() => open("Project")}>
            <Plus size={17} />
            Add project
          </button>
        )
      }
    >
      {rows.slice(0, mini ? 3 : undefined).map((p, i) => (
        <button
          className="listrow project"
          onClick={() => open("Project", p)}
          key={p.id}
        >
          <Tile icon={[FolderKanban, ChartSpline, BookOpen][i % 3]} i={i} />
          <div className="grow trim">
            <strong>{p.name}</strong>
            <small>{p.tags || "Personal project"}</small>
          </div>
          <Chip i={p.progress === 100 ? 0 : 1}>
            {p.progress === 100 ? "Completed" : "In progress"}
          </Chip>
          <progress value={p.progress} max={100} />
          <span>{p.progress}%</span>
          <ChevronRight size={17} />
        </button>
      ))}
      {!rows.length && (
        <Empty>
          <p>Keep your work and its progress in one place.</p>
          <button className="text" onClick={() => open("Project")}>
            Add your first project <ArrowRight size={16} />
          </button>
        </Empty>
      )}
    </Card>
  );
}
export function Notices({ mini = false }: { mini?: boolean }) {
  const { d, act, open } = useApp();
  const [filter, f] = useState("All");
  const list = d.inbox.filter((n) =>
    mini
      ? n.kind === "Class"
      : filter === "All" ||
        (filter === "Unread" && !n.read) ||
        filter === n.kind,
  );
  return (
    <Card
      title={mini ? "Announcements" : "Recent notices"}
      action={
        mini ? (
          <Jump to="Inbox" />
        ) : (
          <button
            className="text"
            onClick={() => act("read", {}, "All notices read")}
          >
            Mark all read
          </button>
        )
      }
    >
      {!mini && (
        <div className="tabs">
          {["All", "Unread", "Class", "Events", "Reminders", "Results"].map(
            (s) => (
              <button key={s} aria-pressed={s === filter} onClick={() => f(s)}>
                {s}
              </button>
            ),
          )}
        </div>
      )}
      {list.slice(0, mini ? 3 : undefined).map((o, i) => (
        <button
          className="listrow news"
          key={o.id}
          onClick={() => {
            open("Notice", o);
            if (!o.read) act("read", { id: o.id });
          }}
        >
          <Tile
            icon={[Megaphone, BookOpen, GraduationCap][i % 3]}
            i={[0, 1, 3][i % 3]}
          />
          <div className="grow trim">
            <strong>{o.title}</strong>
            <small>
              {o.sender || o.kind} · {ago(o.at)}
            </small>
          </div>
          {!o.read && <i />}
        </button>
      ))}
      {!list.length && (
        <Empty>You're up to date. New notices will appear here.</Empty>
      )}
    </Card>
  );
}
export function Stats({ data }: { data: any[][] }) {
  return (
    <div className="stats">
      {data.map(([title, n, note, icon], i) => (
        <section key={title} className="card">
          <Tile i={i} icon={icon} />
          <strong>{title}</strong>
          <b className="count">{n}</b>
          <small>{note}</small>
        </section>
      ))}
    </div>
  );
}
export function Members({ limit = 5000 }: { limit?: number }) {
  const { d, open } = useApp(),
    te = d.me.role === "Teacher",
    admin = d.me.role === "Administrator";
  const [q, search] = useState("");
  const [role, filterRole] = useState(""),
    [status, filterStatus] = useState("");
  const stateOf = (m: Obj) =>
    !m.active
      ? "Suspended"
      : !m.joined
        ? m.expires > Date.now()
          ? "Invited"
          : "Expired"
        : "Active";
  let rows = d.members
    .filter(
      (x) =>
        !admin ||
        ((!role || role === x.role) && (!status || status === stateOf(x))),
    )
    .filter((x) =>
      (x.name + " " + (x.roll || "") + " " + x.role + " " + (x.email || ""))
        .toLowerCase()
        .includes(q.toLowerCase()),
    )
    .slice(0, limit);
  return (
    <Card
      title={
        admin ? "College members" : te ? "Student profiles" : "Class members"
      }
      action={
        limit === 5 ? (
          <Jump
            to={te ? "Students" : "Members"}
            label={"View all " + d.members.length}
          />
        ) : (
          <button
            className="text"
            onClick={() =>
              csv("members", [
                ["Name", "Class", "Role", "Status"],
                ...rows.map((m) => [
                  m.name,
                  classOf(d, m.classId)?.name || "—",
                  m.role,
                  admin ? stateOf(m) : m.active ? "Active" : "Suspended",
                ]),
              ])
            }
          >
            <Download size={17} /> Export
          </button>
        )
      }
    >
      {admin && (
        <div className="peopleTools">
          <input
            type="search"
            aria-label="Search people"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Name, email or register number"
          />
          <select
            aria-label="Filter by role"
            value={role}
            onChange={(e) => filterRole(e.target.value)}
          >
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => filterStatus(e.target.value)}
          >
            <option value="">All statuses</option>
            {["Active", "Invited", "Expired", "Suspended"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      {limit !== 5 && !admin && (
        <input
          type="search"
          aria-label="Search people"
          value={q}
          placeholder="Search members"
          onChange={(e) => search(e.target.value)}
        />
      )}
      <div className={admin ? "table peopleTable" : "table"}>
        <div className="tr th">
          <span>{admin ? "Member" : "Student"}</span>
          <span>{te ? "Platform Hub" : admin ? "Role" : "Section"}</span>
          <span>{te ? "Profile" : "Status"}</span>
        </div>
        {rows.map((m, i) => (
          <button key={m.id} className="tr" onClick={() => open("Member", m)}>
            <div className="row">
              <Avatar name={m.name} i={i} />
              {admin ? (
                <div className="grow">
                  <strong>
                    {m.name}
                    {m.id === d.me.id ? " (you)" : ""}
                  </strong>
                  <small>{m.email}</small>
                </div>
              ) : (
                <strong>{m.name}</strong>
              )}
            </div>
            <span>
              {admin && m.role === "Administrator" && (
                <Shield size={16} className="adminRoleIcon" />
              )}
              {te
                ? m.linked + " linked"
                : admin
                  ? m.role
                  : classOf(d, m.classId)?.name}
            </span>
            <span>
              <Chip
                i={
                  !m.active
                    ? 4
                    : (te && m.percent < 100) || (admin && !m.joined)
                      ? 3
                      : 0
                }
              >
                {!m.active
                  ? "Suspended"
                  : te
                    ? m.percent === 100
                      ? "Complete"
                      : m.percent + "%"
                    : admin
                      ? stateOf(m)
                      : "Active"}
              </Chip>
              {admin && <ChevronRight size={17} aria-hidden />}
            </span>
          </button>
        ))}
      </div>
      {!rows.length && <Empty>No matching members.</Empty>}
    </Card>
  );
}
function Ring({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}) {
  return (
    <Card title={label}>
      <div
        className="donut"
        style={{
          background:
            "conic-gradient(var(--jade) " +
            (total ? (value / total) * 100 : 0) +
            "%,var(--line) 0)",
        }}
      >
        <div>
          <b>{pct(value, total)}</b>
          <span>
            {value} of {total}
          </span>
        </div>
      </div>
      <p className="center">
        {total ? total - value + " remaining" : "No students yet"}
      </p>
    </Card>
  );
}
export function Home() {
  const { d, go, open } = useApp(),
    r = d.me.role;
  if (r === "Student") return <StudentHub />;
  const ad = r === "Administrator",
    te = r === "Teacher",
    cr = r === "Class Rep",
    local = te || cr;
  const sum = (k: string) => d.classes.reduce((s, c) => s + c[k], 0);
  const total = sum("total"),
    linked = sum("linked"),
    done = sum("complete");
  const labels: Record<string, string> = {
    Teacher: d.classes.length === 1 ? "My class" : "My classes",
    "Class Rep": "Class overview",
    HoD: "Department overview",
    Dean: "Department comparison",
    Principal: "Institution overview",
    Administrator: "Campus administration",
  };
  const groups: Record<string, Obj> = {};
  for (const c of d.classes) {
    let key = r === "HoD" ? c.name : c.department;
    let g = (groups[key] ||= { name: key, total: 0, complete: 0, linked: 0 });
    for (let k of ["total", "complete", "linked"]) g[k] += c[k];
  }
  return (
    <>
      <Title
        title={labels[r]}
        sub={
          local
            ? d.classes.length === 1
              ? className(d.classes[0])
              : d.classes.length + " assigned classes"
            : "KIT Coimbatore" +
              "  /  " +
              (r === "HoD" ? d.me.departments.join(", ") : "Academic overview")
        }
      >
        {ad ? (
          <>
            {d.roleLinks && !d.demo && (
              <button className="linebtn" onClick={() => go("Sign-in links")}>
                <Shield size={16} />
                Sign-in links
              </button>
            )}
            <button className="linebtn" onClick={() => open("Class")}>
              <Plus />
              Create class
            </button>
            <button className="primary" onClick={() => open("Invite")}>
              <UserPlus />
              Add member
            </button>
          </>
        ) : (
          <>
            {!cr && (
              <button className="linebtn" onClick={() => open("Invite")}>
                <UserPlus />
                Add member
              </button>
            )}
            <button
              className="linebtn"
              onClick={() => go(cr ? "Members" : "Reports")}
            >
              {cr ? "Class members" : "Reports"}
            </button>
            <button className="primary" onClick={() => open("Announcement")}>
              <Plus />
              New announcement
            </button>
          </>
        )}
        <button className="linebtn" onClick={() => go("Skill Map")}>
          <Target /> Skill Map
          {(d.me.notebook || []).filter(
            (q: Obj) => q.review && q.review <= d.streaks?.today,
          ).length > 0
            ? " · Review due"
            : ""}
        </button>
      </Title>
      <div className="staffIntro">
        <RoleAction />
        <Stats
          data={[
            [cr ? "Class members" : "Students", total, "On the roster", Users],
            [
              local ? "Complete profiles" : "Classes",
              local ? done : d.classes.length,
              local ? total - done + " still in progress" : "Assigned sections",
              School,
            ],
            ["Students linked", linked, "With a platform account", CodeXml],
            [
              ad ? "Pending invites" : "Events",
              ad
                ? d.members.filter((m) => m.active && !m.joined).length
                : d.events.filter((e) => !e.draft && !e.cancelled).length,
              ad ? "Awaiting sign-up" : "Published for your scope",
              ad ? Shield : CalendarDays,
            ],
          ]}
        />
      </div>
      {cr && <ClassPlace />}
      <Metrics />
      {cr && <Streaks compact />}
      <StudioLink />
      {ad && (!d.classes.length || !total) && (
        <Card title="Set up your first class" cls="onboard">
          <p>
            Start with a department. Invite two teachers, name the class adviser
            and mentor, then upload your student roster.
          </p>
          <div className="row">
            <button className="linebtn" onClick={() => open("Department")}>
              1 · Add department
            </button>
            <button
              className="linebtn"
              onClick={() => open("Invite", { role: "Teacher" })}
            >
              2 · Invite teachers
            </button>
            <button className="linebtn" onClick={() => open("Class")}>
              3 · Create class
            </button>
            <button className="primary" onClick={() => go("Bulk import")}>
              4 · Add students
            </button>
          </div>
        </Card>
      )}
      <div className="dashboard">
        {local ? (
          <Members limit={5} />
        ) : (
          <Card
            title={
              r === "HoD"
                ? "Profile completion by section"
                : "Profile completion by department"
            }
            action={<Jump to="Classes" />}
          >
            {Object.values(groups).map((c) => (
              <div className="listrow chart" key={c.name}>
                <strong>{c.name}</strong>
                <progress value={c.complete} max={c.total || 1} />
                <span>
                  {c.complete} of {c.total}
                </span>
                <b>{pct(c.complete, c.total)}</b>
              </div>
            ))}
            {!total && <Empty>Class totals appear as students join.</Empty>}
          </Card>
        )}
        {cr ? (
          <Notices mini />
        ) : (
          <Ring
            value={r === "Principal" ? linked : done}
            total={total}
            label={
              r === "Principal" ? "Platform coverage" : "Profile completion"
            }
          />
        )}
      </div>
    </>
  );
}
