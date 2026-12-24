import { readReply } from "./connection";
import { Map as MapIcon, Crown, KeyRound, MessageCircle } from "lucide-react";
import React, {
  useState,
  useRef,
  useEffect,
  createContext,
  useContext,
} from "react";
import {
  ArrowLeft,
  X,
  Check,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Sun,
  Moon,
  PanelLeft,
  Bell,
  Search,
  LayoutDashboard,
  CodeXml,
  CalendarDays,
  CalendarCheck,
  Settings,
  BookOpen,
  Medal,
  Landmark,
  FolderKanban,
  GraduationCap,
  Users,
  Megaphone,
  MessagesSquare,
  ChartColumn,
  House,
  Menu,
  FileCheck2,
  CloudUpload,
  Compass,
  BrainCircuit,
  ShieldCheck,
  UserRound,
  ClipboardList,
  LogOut,
  Target,
  ScrollText,
  Trophy,
  Library,
  Link2,
  Bookmark,
  FileSpreadsheet,
} from "lucide-react";

export type Obj = Record<string, any>;
export type Model = {
  me: Obj;
  demo: boolean;
  label: string;
  members: Obj[];
  choices: Obj[];
  events: Obj[];
  classes: Obj[];
  inbox: Obj[];
  items: Obj[];
  teams: Obj[];
  mentors: Obj[];
  audit: Obj[];
  directory: Obj[];
  [key: string]: any;
};
export type App = {
  d: Model;
  go: (p: string, id?: string) => void;
  page: string;
  id: string;
  open: (kind: string, record?: Obj) => void;
  close: () => void;
  busy: boolean;
  note: (s: string) => void;
  act: (op: string, v?: Obj, msg?: string) => Promise<Obj>;
  syncProfile: (profile: Obj) => Promise<void>;
  checks: Record<string, string>;
  exit: () => void;
};
export const Context = createContext<App>(null!);
export const useApp = () => useContext(Context);
export const icons: Record<string, any> = {
  Overview: LayoutDashboard,
  Leaderboard: Crown,
  "Skill Map": MapIcon,
  "Sign-in links": KeyRound,
  "Quiz studio": BrainCircuit,
  "My profile": UserRound,
  "Platform Hub": CodeXml,
  Practice: Target,
  Projects: FolderKanban,
  Passport: Medal,
  Discover: Compass,
  "My events": Bookmark,
  Calendar: CalendarDays,
  Teams: Trophy,
  Reviews: FileCheck2,
  Students: GraduationCap,
  Reports: ChartColumn,
  Classes: Library,
  People: Users,
  "Bulk import": FileSpreadsheet,
  Announcements: Megaphone,
  Inbox: Bell,
  Settings,
  Memberships: ShieldCheck,
  Members: Users,
  Mentoring: MessagesSquare,
  Audit: ScrollText,
  "Course library": Library,
};
import { names as platforms } from "../server/platforms.mjs";
export { platforms };
export const types = [
  "Coding contest",
  "Hackathon",
  "Workshop",
  "Course",
  "Internship",
  "Certification",
  "Assessment",
  "Campus event",
  "Project competition",
  "Webinar",
];
export const roles = [
  "Student",
  "Class Rep",
  "Teacher",
  "HoD",
  "Dean",
  "Principal",
  "Administrator",
];
export function menu(role: string, owner = false) {
  let links =
    role === "Student" || role === "Class Rep"
      ? [
          "My profile",
          "Platform Hub",
          "Projects",
          "Practice",
          "Passport",
          "My events",
          "Teams",
          "Mentoring",
          ...(role === "Class Rep" ? ["Members", "Announcements"] : []),
        ]
      : role === "Teacher"
        ? [
            "Classes",
            "Students",
            "People",
            "Bulk import",
            "Reviews",
            "Mentoring",
            "Announcements",
            "Reports",
          ]
        : role === "Administrator"
          ? [
              "Classes",
              "People",
              "Bulk import",
              "Announcements",

              "Reports",
              "Audit",
              ...(owner ? ["Sign-in links"] : []),
            ]
          : [
              "Classes",
              "People",
              ...(role === "HoD" ? ["Bulk import"] : []),
              "Reports",
              "Announcements",
            ];
  return [
    "Overview",
    "Skill Map",
    "Course library",
    "Quiz studio",
    "Leaderboard",
    "Discover",
    "Calendar",
    ...(!isStudent({ role }) ? ["Platform Hub"] : []),
    ...links,
    "Inbox",
    "Settings",
  ];
}
export const brand = "/brand/";
export function Logo() {
  return (
    <span className="brand">
      <img alt="" src={brand + "mark-128.png"} />
      <span>
        Skill<b>Trail</b>
      </span>
    </span>
  );
}
export function Avatar({ name = "", i = 0 }: { name?: string; i?: number }) {
  return (
    <span className={"avatar col" + (i % 5)}>
      {name
        .split(" ")
        .filter(Boolean)
        .map((s: string) => s[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()}
    </span>
  );
}
export function Tile({ icon: Icon, i = 0 }: { icon: any; i?: number }) {
  return (
    <span className={"tile col" + (i % 5)}>
      <Icon size={21} />
    </span>
  );
}
export function Title({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="row actions">{children}</div>
    </div>
  );
}
export function Card({
  title,
  action,
  children,
  cls = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  cls?: string;
}) {
  return (
    <section className={"card " + cls}>
      {(title || action) && (
        <header>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Chip({
  children,
  i = 0,
}: {
  children: React.ReactNode;
  i?: number;
}) {
  return <span className={"chip col" + i}>{children}</span>;
}
export function Jump({ to, label }: { to: string; label?: string }) {
  const { go } = useApp();
  return (
    <button className="text" onClick={() => go(to)}>
      {label || to}
      <ArrowUpRight size={16} />
    </button>
  );
}
export const when = (v: number, short = false) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: short ? "short" : "long",
    year: "numeric",
    ...(short ? { hour: "numeric", minute: "2-digit", hour12: true } : {}),
  }).format(v);
export const local = (n: number) =>
  n ? new Date(n + 19800000).toISOString().slice(0, 16) : "";
export const instant = (s: string) => (s ? Date.parse(s + "+05:30") : 0);
export const ago = (v: number) => {
  let m = Math.floor((Date.now() - v) / 60000);
  return m <= 0
    ? "Just now"
    : m < 60
      ? m + " min ago"
      : m < 1440
        ? Math.floor(m / 60) + "h ago"
        : when(v);
};
export const pct = (a: number, b: number) =>
  b ? Math.round((a * 1000) / b) / 10 + "%" : "—";
export const className = (c?: Obj) =>
  c
    ? [c.department, c.name].filter(Boolean).join("  /  ")
    : "All assigned classes";
export const isStudent = (m: Obj) => roles.slice(0, 2).includes(m.role);
export const classOf = (d: Model, id: string) =>
  d.classes.find((c) => c.id === id);
export function saveFile(
  name: string,
  text: string | Blob,
  type = "text/plain",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    typeof text === "string" ? new Blob([text], { type }) : text,
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function csv(name: string, rows: unknown[][]) {
  saveFile(
    name + ".csv",
    "\ufeff" +
      rows
        .map((r) =>
          r
            .map((a) => {
              let s = String(a ?? "");
              return (
                '"' +
                (/^\s*[=+@-]/.test(s) ? "'" : "") +
                s.replaceAll('"', '""') +
                '"'
              );
            })
            .join(","),
        )
        .join("\r\n"),
    "text/csv",
  );
}
export async function api(
  op: string,
  v: Obj = {},
  signal?: AbortSignal,
): Promise<Obj> {
  const response = await fetch("/api", {
    signal,
    redirect: "error",
    referrerPolicy: "no-referrer",
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-SkillTrail": "web" },
    body: JSON.stringify({
      ...v,
      op,
      tourPath: location.pathname,
      portal: location.pathname.startsWith("/s/")
        ? location.pathname.slice(3).replace(/\/$/, "")
        : "",
    }),
  });
  return readReply(response);
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let dlg = ref.current!;
    dlg.showModal();
    return () => dlg.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className={drawer ? "drawer" : wide ? "wide" : ""}
    >
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          className="icon"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function Field({
  label,
  name,
  type = "text",
  value,
  options,
  optional = false,
  rows = 3,
  ...attrs
}: {
  label: string;
  name: string;
  type?: string;
  value?: any;
  options?: (string | string[])[];
  optional?: boolean;
  rows?: number;
  [key: string]: any;
}) {
  const id = React.useId();
  const def = {
    id,
    name,
    required: !optional,
    defaultValue: value ?? "",
    ...attrs,
  };
  if (type === "checkbox")
    return (
      <label className="check">
        <input
          type="checkbox"
          name={name}
          defaultChecked={!!value}
          {...attrs}
        />
        {label}
      </label>
    );
  return (
    <label htmlFor={id}>
      {label}
      {options ? (
        <select {...def}>
          {options.map((o) =>
            Array.isArray(o) ? (
              <option value={o[0]} key={o[0]}>
                {o[1]}
              </option>
            ) : (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      ) : type === "area" ? (
        <textarea {...def} rows={rows} />
      ) : (
        <input {...def} type={type} />
      )}
    </label>
  );
}
export function Form({
  submit,
  blocked = false,
  onSave,
  children,
  extra,
  cls = "",
}: {
  submit: string;
  blocked?: boolean;
  onSave: (values: Obj) => any;
  children: React.ReactNode;
  extra?: React.ReactNode;
  cls?: string;
}) {
  const [error, err] = useState(""),
    [pending, set] = useState(false);
  return (
    <form
      className={"stack " + cls}
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending || blocked) return;
        err("");
        const data = Object.fromEntries(new FormData(e.currentTarget));
        try {
          set(true);
          await onSave(data);
        } catch (x: any) {
          err(x.message || "Please try again.");
        } finally {
          set(false);
        }
      }}
    >
      {children}
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      <div className="row end">
        {extra}
        <button className="primary" disabled={pending || blocked}>
          {pending ? "Please wait…" : submit}
        </button>
      </div>
    </form>
  );
}
export function Nav({
  active,
  choose,
  links,
  unread,
}: {
  active: string;
  choose: (x: string) => void;
  links: string[];
  unread: number;
}) {
  return (
    <>
      {links.map((n) => {
        let I = icons[n];
        return (
          <button
            key={n}
            data-nav={n}
            aria-current={active === n ? "page" : undefined}
            onClick={() => choose(n)}
          >
            <I size={20} />
            {n}
            {n === "Inbox" && unread > 0 && <b className="num">{unread}</b>}
          </button>
        );
      })}
    </>
  );
}
export function Shell({
  children,
  theme,
  toggle,
}: {
  children: React.ReactNode;
  theme: string;
  toggle: () => void;
}) {
  const { d, page, go, open, exit } = useApp(),
    m = d.me;
  const [show, drawer] = useState(false),
    [small, shrink] = useState(false);
  const links = menu(m.role, !!d.roleLinks || d.demo),
    n = d.inbox.filter((o) => !o.read).length;
  function choose(p: string) {
    drawer(false);
    go(p);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") drawer(false);
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        open("Search");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <div
      data-role={d.me.role}
      className={"shell " + (show ? "open " : "") + (small ? "compact" : "")}
    >
      {show && (
        <button
          className="shade"
          aria-label="Hide sidebar"
          onClick={() => drawer(false)}
        />
      )}
      <aside>
        <button onClick={() => choose("Overview")} className="brandbox">
          <Logo />
        </button>
        <div className="campus">
          <img
            className="kitBadge"
            src="/brand/kit.webp"
            alt="KIT Coimbatore"
          />
          <div className="trim">
            <strong title={d.label}>KIT Coimbatore</strong>
            <small>{d.demo ? "Sample campus" : m.role}</small>
          </div>
        </div>
        <div className="sectionlabel roleLabel">{d.me.role} workspace</div>
        <nav>
          <Nav
            active={page}
            choose={choose}
            unread={n}
            links={links.slice(0, -2)}
          />
        </nav>
        <div className="fixednav">
          <Nav
            active={page}
            choose={choose}
            unread={n}
            links={["Inbox", "Settings"]}
          />
        </div>
        <button
          className="account"
          onClick={() => {
            drawer(false);
            open("Workspace");
          }}
        >
          <Avatar name={m.name} />
          <div className="trim">
            <strong>{m.name}</strong>
            <small>{m.role}</small>
          </div>
          <ChevronDown size={17} />
        </button>
      </aside>
      <main>
        <div className="top">
          <button
            aria-label="Toggle navigation"
            className="icon"
            onClick={() =>
              window.innerWidth <= 1050 ? drawer(!show) : shrink(!small)
            }
          >
            <PanelLeft />
          </button>
          <span className="mobileKit">
            <img
              className="kitBadge"
              src="/brand/kit.webp"
              alt="KIT Coimbatore"
            />
          </span>
          <div className="crumb">
            <b>{m.role}</b>
            <ChevronRight size={16} />
            {page}
          </div>
          <span className="grow" />
          {(d.demo || d.choices.length > 1) && (
            <button
              className="scope"
              onClick={() =>
                d.tour ? location.assign("/") : open("Workspace")
              }
            >
              {d.tour ? "All roles" : d.demo ? "Try a role" : "Switch role"}
              <ChevronDown size={15} />
            </button>
          )}
          <button
            aria-label="Search"
            className="find"
            onClick={() => open("Search")}
          >
            <Search size={18} />
            <span>Find pages and contests</span>
            <kbd>Ctrl K</kbd>
          </button>
          <button aria-label="Change theme" className="icon" onClick={toggle}>
            {theme === "dark" ? <Sun /> : <Moon />}
          </button>
          <button
            className="icon bell"
            aria-label="Open inbox"
            onClick={() => go("Inbox")}
          >
            <Bell />
            {!!n && <i />}
          </button>
          <button
            className="icon topme"
            aria-label="Account menu"
            onClick={() => open("Workspace")}
          >
            <Avatar name={m.name} />
          </button>
        </div>
        <div className="content" key={m.id + "-" + page}>
          {children}
        </div>
      </main>
      <footer>
        {["Overview", "Quiz studio", "Discover", "Inbox", "More"].map(
          (q, i) => {
            const I = [House, BrainCircuit, Compass, Bell, Menu][i];
            return (
              <button
                aria-current={q === page ? "page" : undefined}
                key={q}
                onClick={() => (q === "More" ? drawer(true) : choose(q))}
              >
                <I size={21} />
                {q === "Overview"
                  ? "Home"
                  : q === "Quiz studio"
                    ? "Quizzes"
                    : q}
              </button>
            );
          },
        )}
      </footer>
    </div>
  );
}
