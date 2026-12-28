import { siteName } from "./history";
import { Streaks } from "./streaks";
import { EmailSetup } from "./emailSetup";
import { StudyPlan } from "./learning";
import { RankCup } from "./awards";
import { useState } from "react";
import {
  useApp,
  Title,
  Card,
  Chip,
  Empty,
  Avatar,
  platforms,
  when,
  roles,
  type Obj,
  className,
} from "./core";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleCheck,
  Copy,
  ExternalLink,
  Medal,
  Plus,
  Sparkles,
  Trophy,
  Users,
  Target,
  CalendarDays,
  Code2,
} from "lucide-react";
import { destination } from "../server/platforms.mjs";
export function PlatformLogo({ name }: { name: string }) {
  name = siteName(name);
  const id = name.toLowerCase().replace(/\s/g, "");
  const ext = ["codolio", "skillindia", "nptel"].includes(id)
    ? "ico"
    : ["atcoder", "devfolio"].includes(id)
      ? "png"
      : "svg";
  if (!platforms.some((x) => x.toLowerCase() === name.toLowerCase()))
    return <img className="plogo" alt="" src="/brand/kit.webp" />;
  return (
    <span className="plogo">
      <img src={"/platforms/" + id + "." + ext} alt="" />
    </span>
  );
}
export function Platforms({ mini = false }: { mini?: boolean }) {
  const { d, open, go, act } = useApp();
  const [q, find] = useState(""),
    [filter, choose] = useState("All");
  const items = d.items.filter(
    (x) => x.kind === "Account" && x.member === d.me.id,
  );
  const profile = (n: string) => items.find((x) => x.name === n);
  const rows = platforms.filter(
    (n) =>
      n.toLowerCase().includes(q.toLowerCase()) &&
      (filter === "All" || !!profile(n) === (filter === "Registered")),
  );
  return (
    <Card
      title={mini ? "My platforms" : "Platform directory"}
      action={
        mini ? (
          <button
            className="text"
            onClick={() => go("Platform Hub", "profiles")}
          >
            View all <ChevronRight size={16} />
          </button>
        ) : (
          <Chip>
            {items.length} / {platforms.length} registered
          </Chip>
        )
      }
    >
      {!mini && (
        <>
          <div className="kitFilter">
            <input
              type="search"
              aria-label="Search platforms"
              placeholder="Search coding and learning platforms"
              value={q}
              onChange={(e) => find(e.target.value)}
            />
            <select
              aria-label="Registration status"
              value={filter}
              onChange={(e) => choose(e.target.value)}
            >
              {["All", "Registered", "Not linked"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </div>
          <p className="howTick">
            <CircleCheck size={18} /> Green ticks show registrations you
            recorded. External sites manage their own accounts.
          </p>
        </>
      )}
      <div className={mini ? "miniPlatforms" : "platforms"}>
        {(mini
          ? [...rows]
              .sort((x, y) => Number(!!profile(y)) - Number(!!profile(x)))
              .slice(0, 4)
          : rows
        ).map((name) => {
          const x = profile(name),
            target =
              destination(name, x?.detail, x?.link) ||
              destination(name, x?.detail)!;
          const track = () => {
            if (x) void act("platformOpen", { id: x.id });
          };
          return (
            <div key={name} className="platformRow">
              <button
                onClick={() => open("Account", x || { name })}
                aria-label={(x ? "Manage " : "Link ") + name}
              >
                <PlatformLogo name={name} />
                <span className="grow">
                  <strong>{name}</strong>
                  <small>{x ? "@" + x.detail : "Not linked"}</small>
                </span>
                {x ? (
                  <span
                    className="registered"
                    aria-label="Registered"
                    title="Registration recorded"
                  >
                    <CircleCheck size={22} />
                  </span>
                ) : (
                  <Plus size={19} />
                )}
              </button>
              {!mini && (
                <div className="between">
                  <a
                    target="_blank"
                    rel="noreferrer"
                    onClick={track}
                    href={(x && target.profile) || target.root}
                  >
                    {x
                      ? target.profile
                        ? "Profile"
                        : "Visit site"
                      : "Register"}{" "}
                    <ArrowUpRight size={14} />
                  </a>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={target.content}
                    onClick={track}
                  >
                    {target.label} <ArrowUpRight size={14} />
                  </a>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!rows.length && <Empty>No matching platforms</Empty>}
    </Card>
  );
}
import { portalPath } from "../server/links.mjs";
const descriptions: Record<string, string> = {
  Student: "Learn, join events, link profiles and check personal progress.",
  "Class Rep": "View class participation, announcements and your own learning.",
  Teacher: "Manage assigned classes, enrol students and review submissions.",
  HoD: "Manage teachers, classes and reports in your department.",
  Dean: "Review the college and invite department heads and teachers.",
  Principal: "Review college reports and invite deans and department heads.",
  Administrator:
    "Manage college access and records. Only the original owner sees this directory.",
};
export function RoleLinks() {
  const { d, note } = useApp();
  if (d.tour)
    return (
      <Card title="Local preview links">
        <p>
          These open the seven sample dashboards. The live directory is only
          available to the original administrator.
        </p>
        {d.choices.map((x) => (
          <a className="listrow" key={x.role} href={x.href}>
            <strong>{x.role}</strong>
            <span>{location.origin + x.href}</span>
          </a>
        ))}
      </Card>
    );
  if (d.demo)
    return (
      <Card title="Sign-in links">
        <p>
          Live links are available after KIT setup. This sample campus is
          private to your session.
        </p>
      </Card>
    );
  if (!d.roleLinks) return null;
  return (
    <>
      <Title
        title="Sign-in links"
        sub="Only the original administrator can see this directory."
      />
      <section className="libBanner roleGuide">
        <div>
          <span className="libKicker">KIT Coimbatore · Private directory</span>
          <h2>One link for each role</h2>
          <p>
            Create the account in People first. Share only its role link. Send
            each invitation code privately and give any temporary password
            separately.
          </p>
        </div>
      </section>
      <EmailSetup url={d.emailProject} />
      <div className="portalGrid">
        {roles.map((role, i) => {
          const url = location.origin + portalPath(role, d.roleLinks);
          const student = ["Student", "Class Rep"].includes(role);
          const message = [
            "KIT SkillTrail · " + role + " sign-in",
            url,
            student
              ? "If you received a register number and temporary password, sign in with those first. Otherwise choose Activate account."
              : "For a new account, select Activate account and use your assigned email.",
            "If you have a private invitation code, enter it in the invitation field. Never use it as a password.",
            ...(d.cloud
              ? [
                  "Select Send email code. Check your inbox and spam, then type the digits into SkillTrail and submit within four minutes. If you receive only a link, contact the college owner. Never share your verification code.",
                ]
              : []),
            "For future visits, open this portal and sign in with your personal password.",
          ].join("\n");
          async function copy(value: string, what: string) {
            try {
              await navigator.clipboard.writeText(value);
              note(role + " " + what + " copied");
            } catch {
              note("Select the link and copy it manually.");
            }
          }
          return (
            <Card key={role} cls="portalCard">
              <div data-role={role} className="portalHead">
                <Avatar i={i} name={role} />
                <h2>{role}</h2>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={"Open " + role + " portal"}
                >
                  Open <ExternalLink size={14} />
                </a>
              </div>
              <p>{descriptions[role]}</p>
              <input
                readOnly
                aria-label={role + " sign-in link"}
                value={url}
                onFocus={(e) => e.target.select()}
              />
              <div className="between">
                <button
                  className="linebtn"
                  aria-label={"Copy " + role + " link"}
                  onClick={() => copy(url, "link")}
                >
                  <Copy size={15} />
                  Copy link
                </button>
                <button
                  className="text"
                  aria-label={"Copy " + role + " instructions"}
                  onClick={() => copy(message, "instructions")}
                >
                  Copy instructions
                </button>
              </div>
            </Card>
          );
        })}
      </div>
      <Card title="Before sharing">
        <p>
          Save the administrator link for future sign-ins. Keep the owner setup
          address private. The links above identify the portal, and each user
          must sign in with a matching account.
        </p>
        <p>
          To test as someone else, use a separate browser profile. Tabs in the
          same browser profile share a session.
        </p>
      </Card>
    </>
  );
}
const league: Obj = {
  Class: ["Class Sprint", Users, "violet"],
  Department: ["Department Cup", Medal, "sea"],
  College: ["KIT Champions", Trophy, "amber"],
};
export function Leaderboard() {
  const { d } = useApp(),
    r = d.ranks;
  const [scope, choose] = useState<string>(r.scopes.at(-1)),
    [cid, pick] = useState(
      d.classes.find((x) => x.id === d.me.classId)?.id ||
        d.classes[0]?.id ||
        "",
    ),
    [dept, change] = useState(r.dept || d.classes[0]?.department || ""),
    [q, filter] = useState("");
  const [name, Icon, tone] = league[scope];
  const list: Obj[] = r.list.filter(
    (x: Obj) =>
      scope === "College" ||
      (scope === "Department" ? dept === x.dept : cid === x.classId),
  );
  const visible = list
    .map((x, i) => ({ ...x, place: i + 1 }) as Obj)
    .filter((x) => x.name.toLowerCase().includes(q.toLowerCase()));
  const score = (x: Obj) => x.points.toLocaleString("en-IN");
  return (
    <>
      <Title
        title="Leaderboard"
        sub="Ranked by verified contest performance and quiz progress."
      />
      <div className="leagueTabs">
        {r.scopes.map((s: string) => {
          const [title, I, c] = league[s];
          return (
            <button
              className={c}
              aria-pressed={s === scope}
              key={s}
              onClick={() => {
                choose(s);
                filter("");
              }}
            >
              <I size={20} />
              {title}
            </button>
          );
        })}
      </div>
      <section className={"league " + tone}>
        <div className="between">
          <div className="row">
            <Icon size={27} />
            <h2>{name}</h2>
          </div>
          {scope === "Class" && (
            <select
              value={cid}
              aria-label="Class"
              onChange={(e) => pick(e.target.value)}
            >
              {d.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {className(c)}
                </option>
              ))}
            </select>
          )}
          {scope === "Department" && (
            <select
              value={dept}
              aria-label="Department"
              onChange={(e) => change(e.target.value)}
            >
              {[...new Set(d.classes.map((c) => c.department))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </div>
        <div className="podium">
          {list.slice(0, 3).map((x, i) => (
            <div className="winner" key={i}>
              <span>#{i + 1}</span>
              <Avatar name={x.name} i={i} />
              <div className="grow">
                <strong>{x.name}</strong>
                <small>{x.section}</small>
              </div>
              <b>{score(x)} pts</b>
            </div>
          ))}
        </div>
        {!list.length && <div>Activated students will appear here.</div>}
      </section>
      <Card
        title={"Standings · " + list.length}
        action={
          <input
            type="search"
            aria-label="Search leaderboard"
            placeholder="Search by student name"
            value={q}
            onChange={(e) => filter(e.target.value)}
          />
        }
      >
        <div className="tableScroll">
          <table className="rankTable">
            <thead>
              <tr>
                {[
                  "Rank",
                  "Student",
                  "Registered",
                  "Attended",
                  "Problems solved",
                  "Quiz solved",
                  "Points",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((x) => (
                <tr key={x.place} className={x.me ? "isMe" : ""}>
                  <td>#{x.place}</td>
                  <td>
                    <strong>
                      {x.name}
                      {x.me ? " · You" : ""}
                    </strong>
                    <small>
                      {x.dept} / {x.section}
                    </small>
                  </td>
                  <td>{x.registered}</td>
                  <td>{x.attended}</td>
                  <td>{x.problems}</td>
                  <td>{x.solved}</td>
                  <td>
                    <b>{score(x)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="rule">
          Earn 20 points for each verified contest, 5 per teacher-confirmed
          problem and 1 per distinct quiz question solved. Ties use attendance,
          then name.
        </p>
      </Card>
    </>
  );
}
export function Metrics() {
  const { d, go } = useApp();
  const list: Obj[] =
    d.me.role === "Student"
      ? d.ranks.list.filter((x: Obj) => x.me)
      : d.ranks.list;
  const sums = (key: string) => list.reduce((n, x) => n + x[key], 0);
  return (
    <section className="metrics">
      {[
        ["Registrations", "registered", CalendarDays],
        ["Contests attended", "attended", Trophy],
        ["Problems solved", "problems", Code2],
        ["Quiz answers correct", "solved", Target],
      ].map(([label, k, I]: any, i) => (
        <button
          key={k}
          onClick={() => go(i === 3 ? "Quiz studio" : "Leaderboard")}
        >
          <div className={"statMark c" + i}>
            <I size={21} />
          </div>
          <div>
            <small>{label}</small>
            <strong>{sums(k).toLocaleString("en-IN")}</strong>
          </div>
        </button>
      ))}
    </section>
  );
}
export function StudentHub() {
  const { d, go } = useApp(),
    m = d.me;
  const list = d.events
    .filter((e) => !e.cancelled && !e.draft && e.starts > Date.now())
    .sort((a, b) => a.starts - b.starts);
  const next = list[0],
    my = d.ranks.list.findIndex((x: Obj) => x.me);
  const c = d.classes[0],
    staff = c?.staffNames;
  return (
    <>
      <Title
        title={"Welcome back, " + m.name.split(" ")[0]}
        sub={[className(c), when(Date.now())].filter(Boolean).join("   ·   ")}
      >
        <button className="primary" onClick={() => go("Platform Hub")}>
          <Code2 /> Platform Hub <ArrowRight />
        </button>
        <button className="linebtn" onClick={() => go("Skill Map")}>
          <Target /> Skill Map
          {(d.me.notebook || []).filter(
            (q: Obj) => q.review && q.review <= d.streaks?.today,
          ).length > 0
            ? " · Review due"
            : ""}
        </button>
      </Title>
      <div className="hubGrid">
        <section className="kitHero">
          <div className="eyeline">
            <Sparkles size={15} /> {next ? "UP NEXT" : "QUIZ STUDIO"}
          </div>
          <h2>{next?.title || "Build your practice streak"}</h2>
          <p>
            {next
              ? when(next.starts, true) + " IST · " + next.platform
              : "Pick a course and start a five-question round."}
          </p>
          <button
            onClick={() => (next ? go("Discover", next.id) : go("Quiz studio"))}
          >
            {next
              ? next.type === "Coding contest"
                ? "View contest"
                : "View event"
              : "Start practice"}
            <ArrowRight size={18} />
          </button>
        </section>
        <button className="rankPeek" onClick={() => go("Leaderboard")}>
          <RankCup />
          <span>College rank</span>
          <strong>{my < 0 ? "—" : "#" + (my + 1)}</strong>
          <div>
            {d.ranks.list[my]?.points || 0} points · {d.ranks.list.length}{" "}
            learners
          </div>
          <b>
            KIT Champions <ArrowRight size={16} />
          </b>
        </button>
      </div>
      <Metrics />
      <div className="hubGrid daily">
        <Streaks compact />
        <StudyPlan />
      </div>
      <div className="hubGrid">
        <Card
          title="Upcoming events"
          action={
            <div className="row">
              <button className="text" onClick={() => go("Calendar")}>
                <CalendarDays size={16} /> Calendar
              </button>
              <button className="text" onClick={() => go("Discover")}>
                Discover all <ArrowRight size={16} />
              </button>
            </div>
          }
        >
          {list.slice(0, 4).map((e) => (
            <button
              key={e.id}
              className="listrow"
              onClick={() => go("Discover", e.id)}
            >
              <PlatformLogo name={e.platform} />
              <div className="grow">
                <strong>{e.title}</strong>
                <small>{when(e.starts, true)} IST</small>
              </div>
              {e.mine?.status === "Registered" ? (
                <span className="registered regText">
                  <CircleCheck size={18} /> Registered
                </span>
              ) : (
                <Chip i={1}>{e.type}</Chip>
              )}
              <ChevronRight size={17} />
            </button>
          ))}
          {!list.length && <Empty>Your next event will appear here.</Empty>}
        </Card>
        <Platforms mini />
      </div>
      <div className="between adviserLine">
        <span>
          Class adviser <b>{staff?.adviser || "Unassigned"}</b>
        </span>
        <span>
          Mentor <b>{staff?.mentor || "Unassigned"}</b>
        </span>
        <button className="text" onClick={() => go("Mentoring")}>
          Ask for guidance <ArrowRight size={16} />
        </button>
      </div>
    </>
  );
}
export function FacultyFields({
  department,
  value = {},
}: {
  department: string;
  value?: Obj;
}) {
  const { d } = useApp();
  const rows = d.adminTools.faculty.filter(
    (t: Obj) => t.department === department,
  );
  const options = [
    ["", "Select a teacher"],
    ...rows.map((t: Obj) => [t.id, t.name + (t.pending ? " · Invited" : "")]),
  ];
  return (
    <div className="stack" key={department}>
      <FieldStaff
        label="Class adviser"
        name="adviser"
        value={value.adviser || (d.me.role === "Teacher" ? d.me.id : "")}
        options={options}
      />
      <FieldStaff
        label="Mentor"
        name="mentor"
        value={value.mentor}
        options={options}
      />
      {rows.length < 2 && (
        <small>Invite two teachers to this department in People first.</small>
      )}
    </div>
  );
}
import { Field as FieldStaff } from "./core";
