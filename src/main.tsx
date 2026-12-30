import { resolveProfile, contestSources } from "../server/platforms.mjs";
import { publicSources } from "../server/streaks.mjs";
import { Hub, LibraryPage } from "./learning";

import { Tour } from "./tour";
import { Platforms, Leaderboard, RoleLinks } from "./kit";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Check,
  ChevronRight,
  LogOut,
  Download,
  UserRound,
  UserPlus,
  Plus,
  X,
  Link2,
  ArrowUpRight,
  ShieldCheck,
  Trash2,
  LockKeyhole,
  History,
  Sun,
  Moon,
} from "lucide-react";
import {
  Context,
  api,
  Modal,
  Form,
  Field,
  Card,
  Title,
  Chip,
  Shell,
  Empty,
  Avatar,
  menu,
  useApp,
  platforms,
  ago,
  roles,
  saveFile,
  when,
  local,
  instant,
  isStudent,
  classOf,
  className,
  type Model,
  type Obj,
} from "./core";
import { Access, Start, SetupGate } from "./access";
import { Home, Projects, Notices, Members } from "./home";
import { Events, EventEditor, TeamScreen, Reviews } from "./events";
import { College, ManagementDialog, Info, Learning } from "./workspace";
import "./style.css";
import { Studio } from "./studio";
import "./studio.css";
import "./kit.css";
import "./learning.css";
import { EmailReturn, readEmailReturn } from "./emailReturn";
import { InstallProvider } from "./install";
import { openPortal } from "./boot";
import "./flight.css";
import "./compass.css";
import "./moments.css";
import { Explore } from "./explore";
import { Opening } from "./opening";

import { problemPage } from "../server/problem-page.mjs";
const SkillMap = React.lazy(() =>
  import("./skill-map")
    .then((m) => ({ default: m.SkillMap }))
    .catch(() => ({
      default: () => (
        <Card title="Skill Map couldn’t load">
          <p>
            Check your internet connection and reload this page to get the
            latest version.
          </p>
          <button className="linebtn" onClick={() => location.reload()}>
            Reload Skill Map
          </button>
        </Card>
      ),
    })),
);
const emailReturn = readEmailReturn();
// Installing the worker never requests notification permission.
if (
  window.isSecureContext &&
  "serviceWorker" in navigator &&
  !location.pathname.startsWith("/preview/")
) {
  try {
    sessionStorage.removeItem("skilltrail-recovery");
  } catch {
    // The worker can still be used when browser storage is disabled.
  }
  // A restricted browser may deny access before register returns a promise.
  void Promise.resolve()
    .then(() => navigator.serviceWorker.register("/sw.js"))
    .catch(() => {});
}
const initialHash = location.hash.slice(1);
const setupEntry = location.pathname === "/setup";
const initialSecret = initialHash.startsWith("owner=")
  ? initialHash.slice(6)
  : "";
const invite = initialHash.startsWith("join=") ? initialHash.slice(5) : "";
let quickProblem = initialHash.startsWith("question=")
  ? problemPage(new URLSearchParams(initialHash).get("question"))?.url
  : "";
if (initialSecret || invite || quickProblem)
  history.replaceState({}, "", location.pathname);
function App() {
  const [secret, setSecret] = useState(initialSecret);
  const [cfg, setCfg] = useState<Obj>({ setupKey: secret, invite }),
    [d, set] = useState<Model | null>(null),
    [ready, loaded] = useState(false),
    [attempt, retry] = useState(0),
    [showAccess, setShowAccess] = useState(true),
    [page, P] = useState("Overview"),
    [id, I] = useState(""),
    [box, B] = useState<Obj>({}),
    [toast, T] = useState(""),
    [busy, W] = useState(false),
    [error, E] = useState(""),
    [theme, H] = useState(localStorage.getItem("skilltrail-theme") || "light");
  const serial = useRef(0),
    timer = useRef(0),
    saving = useRef(false);
  const [checks, setChecks] = useState<Record<string, string>>({});
  useEffect(() => setChecks({}), [d?.me.id]);
  // A slow provider must not block the class dashboard or overwrite an
  // unrelated action. Merge only this handle's snapshot, then poll normally.
  async function syncProfile(profile: Obj) {
    if (!d || d.demo || !publicSources.includes(profile.name)) return;
    const actor = d.me.id,
      { id, name, detail: handle } = profile;
    const matches = (x: Obj) =>
      x.member === actor &&
      x.id === id &&
      x.name === name &&
      x.detail === handle;
    const key = id + "/" + name + "/" + handle;
    if (checks[key] === "Checking…") return;
    const status = (msg: string) =>
      setChecks((old) => ({ ...old, [key]: msg }));
    status("Checking…");
    try {
      const r = await api("sync", { actor, id, name, handle });
      const fresh = r.data?.items?.find(matches);
      if (!fresh) throw Error("Reopen the portal to check this account.");
      set((old) => {
        if (!old || old.me.id !== actor || !old.items.some(matches)) return old;
        const items = old.items.map((x) =>
          matches(x)
            ? {
                ...x,
                sync: fresh.sync,
                tracking: fresh.tracking,
                rounds: fresh.rounds,
                historyAt: fresh.historyAt,
                historyFailed: fresh.historyFailed,
                practiceFailed: fresh.practiceFailed,
              }
            : x,
        );
        const streaks = old.streaks && {
          ...old.streaks,
          rows: old.streaks.rows.map((row: Obj) =>
            row.id === id
              ? r.data.streaks?.rows.find((t: Obj) => t.id === id) || row
              : row,
          ),
        };
        return { ...old, items, streaks, rev: undefined };
      });
      status(r.message || "");
    } catch (error: any) {
      status(error.message || "Unable to refresh this account.");
    }
  }
  function note(s: string) {
    T(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => T(""), 3700);
  }
  function go(p: string, id = "") {
    P(p);
    I(id);
    B({});
    history.replaceState({}, "", "#" + encodeURIComponent(p));
    window.scrollTo(0, 0);
  }
  function open(kind: string, record: Obj = {}) {
    B({ kind, record });
  }
  function close() {
    B({});
  }
  const toggle = () => {
    let next = theme === "dark" ? "light" : "dark";
    localStorage.setItem("skilltrail-theme", next);
    H(next);
  };
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  function welcome(r: Obj) {
    set(r.data);
    if (r.data.roleLinks?.Administrator)
      history.replaceState({}, "", "/s/" + r.data.roleLinks.Administrator);
    setShowAccess(true);
    setCfg((c) => ({ ...c, invite: "", setup: false }));
    if (quickProblem && isStudent(r.data.me))
      go("Skill Map", "capture/" + quickProblem);
    else go(initialHash === "Inbox" ? "Inbox" : "Overview");
    quickProblem = "";
    if (r.recovery) open("Save your recovery key", { key: r.recovery });
  }
  async function exit(expired = false) {
    serial.current++;
    if (!expired) {
      try {
        await api("logout", { actor: d?.me.id });
      } catch {
        E(
          "Sign-out failed. Reconnect and try again before leaving this device.",
        );
        return;
      }
    }
    B({});
    T("");
    set(null);
    setShowAccess(true);
    go("Overview");
    E("");
  }
  async function act(op: string, v: Obj = {}, msg = ""): Promise<Obj> {
    if (saving.current) return { error: "Please wait for the current action." };
    saving.current = true;
    W(true);
    let seq = ++serial.current;
    try {
      const r = await api(op, { ...v, actor: d?.me.id });
      if (r.expired) {
        await exit(true);
        return { error: "Please sign in again." };
      }
      if (seq === serial.current && r.data) set(r.data);
      if (r.message || msg) note(r.message || msg);
      E("");
      return r;
    } catch (e: any) {
      note(e.message);
      return { error: e.message };
    } finally {
      W(false);
      saving.current = false;
    }
  }
  useEffect(() => {
    if (setupEntry && !secret) return;
    let active = true;
    const request = new AbortController();
    const limit = window.setTimeout(() => request.abort(), 110_000);
    E("");
    loaded(false);
    openPortal(secret, !!invite, request.signal)
      .then(async ({ data, ...cfg }) => {
        if (!active) return;
        setCfg((c) => ({ ...c, ...cfg, setupKey: secret }));
        if (cfg.signedIn && cfg.role === "Administrator" && secret) {
          const r = data
            ? { data }
            : await api("load", { setupKey: secret }, request.signal);
          if (!active) return;
          if (r.data) {
            welcome(r);
          }
          return;
        }
        if (cfg.signedIn && (!invite || cfg.tour)) {
          const r = data ? { data } : await api("load", {}, request.signal);
          if (!active) return;
          if (r.data) {
            set(r.data);
            setShowAccess(true);
            if (quickProblem && isStudent(r.data.me)) {
              go("Skill Map", "capture/" + quickProblem);
              quickProblem = "";
              return;
            }
            const hash = decodeURIComponent(initialHash);
            const p = hash === "Coding profiles" ? "Platform Hub" : hash;
            if (
              menu(r.data.me.role, !!r.data.roleLinks || r.data.demo).includes(
                p,
              )
            )
              P(p);
          }
        }
      })
      .catch((e) => {
        if (active) {
          E(
            request.signal.aborted
              ? "Connection timed out. Try again."
              : e.message,
          );
          if (setupEntry) setSecret("");
        }
      })
      .finally(() => {
        clearTimeout(limit);
        if (active) loaded(true);
      });
    return () => {
      active = false;
      clearTimeout(limit);
      request.abort();
    };
  }, [attempt, secret]);
  useEffect(() => {
    if (!d) return;
    let stopped = false;
    let request: AbortController | undefined;
    let last = 0;
    // Only revalidate private records in the foreground. Never replay a write.
    async function refresh() {
      if (
        !d ||
        document.hidden ||
        saving.current ||
        request ||
        stopped ||
        navigator.onLine === false ||
        Date.now() - last < 1000
      )
        return;
      const current = new AbortController();
      request = current;
      const timeout = window.setTimeout(() => current.abort(), 30000);
      last = Date.now();
      const n = ++serial.current;
      try {
        const v = await api(
          "load",
          { rev: d.rev, actor: d.me.id, streakDay: d.streaks?.today },
          current.signal,
        );
        if (stopped || current !== request || n !== serial.current) return;
        if (v.expired || (!v.unchanged && v.data?.me?.id !== d.me.id)) {
          set(null);
          B({});
          setShowAccess(true);
          E("Your session changed. Sign in again.");
          return;
        }
        if (!v.unchanged) set(v.data);
        if (navigator.onLine) E("");
      } catch (e: any) {
        if (stopped || current !== request || n !== serial.current) return;
        if (e.message.includes("access has changed")) {
          void exit(true);
          return;
        }
        E(
          current.signal.aborted
            ? "Refresh timed out. Retrying automatically."
            : "Refresh paused. " + e.message,
        );
      } finally {
        clearTimeout(timeout);
        if (current === request) request = undefined;
      }
    }
    const poll = window.setInterval(refresh, 12000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    const offline = () => {
      request?.abort();
      request = undefined;
      last = 0;
      E("Offline. Showing the last campus update. Reconnect to refresh.");
    };
    window.addEventListener("offline", offline);
    return () => {
      stopped = true;
      request?.abort();
      clearInterval(poll);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("offline", offline);
    };
  }, [d?.me.id, d?.rev, d?.streaks?.today]);
  if (setupEntry && !d && (!secret || !ready))
    return (
      <SetupGate
        busy={!!secret}
        error={error}
        unlock={(value) => {
          E("");
          loaded(false);
          setSecret(value);
        }}
      />
    );
  if (ready && !d && !cfg.role && !cfg.tour && error)
    return (
      <main className="bootStatus" role="status">
        <img alt="" width={48} src="/brand/mark-128.png" />
        <strong>{error}</strong>
        <button className="primary" onClick={() => retry((v) => v + 1)}>
          Try again
        </button>
      </main>
    );
  if (cfg.tour && !d && ready) return <Tour pages={cfg.pages} />;
  if (!ready || !d)
    return (
      <InstallProvider role={!ready || cfg.demo ? "" : cfg.role}>
        {!showAccess || !ready ? (
          <Start cfg={cfg} loading={!ready} enter={() => setShowAccess(true)} />
        ) : (
          <Access cfg={cfg} back={() => setShowAccess(false)} done={welcome} />
        )}
        {error && (
          <div role="alert" className="toast">
            {error}
          </div>
        )}
      </InstallProvider>
    );
  const ctx = {
    d: {
      ...d,
      channels: cfg.channels,
      cloud: !!cfg.auth,
      emailProject: d.roleLinks && !cfg.directCodes ? cfg.auth?.url : undefined,
    },
    go,
    page,
    id,
    open,
    close,
    busy,
    note,
    checks,
    syncProfile,
    act,
    exit: () => exit(),
  };
  return (
    <InstallProvider role={d.demo || d.tour ? "" : d.me.role}>
      <Context.Provider value={ctx}>
        <Shell theme={theme} toggle={toggle}>
          {error && <p className="alert">{error}</p>}
          <Content />
        </Shell>
        {box.kind && (
          <Dialog
            kind={box.kind}
            x={box.record}
            key={box.kind + (box.record?.id || "")}
          />
        )}
        {toast && (
          <div className="toast" role="status">
            {toast}
            <button onClick={() => T("")} aria-label="Dismiss message">
              <X size={18} />
            </button>
          </div>
        )}
      </Context.Provider>
    </InstallProvider>
  );
}
function Content() {
  const { page, d, open, id } = useApp();
  if (page === "Skill Map")
    return (
      <React.Suspense fallback={<p role="status">Opening Skill Map…</p>}>
        <SkillMap key={id} />
      </React.Suspense>
    );
  if (page === "Leaderboard") return <Leaderboard />;
  if (page === "Sign-in links") return <RoleLinks />;
  if (page === "Quiz studio") return <Studio key={d.me.id + ":" + id} />;
  if (page === "Overview") return <Home />;
  if (page === "Platform Hub")
    return <Hub key={isStudent(d.me) ? "personal" : id} />;
  if (page === "Course library") return <LibraryPage key={id} />;
  if (page === "Projects")
    return (
      <>
        <Title
          title="Projects"
          sub="Track your builds, links and milestones."
        />
        <Projects />
      </>
    );
  if (page === "Inbox" || page === "Announcements")
    return (
      <>
        <Title
          title={page}
          sub={
            page === "Inbox"
              ? "Updates from your campus and events."
              : "Share updates with your assigned students."
          }
        >
          {page === "Announcements" && (
            <button className="primary" onClick={() => open("Announcement")}>
              <Plus />
              New announcement
            </button>
          )}
        </Title>
        <Notices />
      </>
    );
  if (page === "Students" || page === "Members")
    return (
      <>
        <Title title={page} sub={className(d.classes[0])} />
        <Members />
      </>
    );
  if (["Discover", "Calendar", "My events"].includes(page)) return <Events />;
  if (page === "Teams") return <TeamScreen />;
  if (page === "Reviews") return <Reviews />;
  if (
    ["Practice", "Passport", "My profile", "Mentoring", "Settings"].includes(
      page,
    )
  )
    return <Learning />;
  return <College />;
}
export function Dialog({ kind, x }: { kind: string; x: Obj }) {
  const { d, close, open, go, act, exit, busy, syncProfile } = useApp();
  const [q, search] = useState("");
  const [platform, select] = useState(x.name || "CodeChef");
  const [handle, setHandle] = useState(x.detail || "");
  const [error, err] = useState("");
  async function commit(op: string, v: Obj = {}, msg = "Saved") {
    const r = await act(op, v, msg);
    if (r.error) {
      err(r.error);
      return;
    }
    if (op === "item" && v.kind === "Account" && isStudent(d.me)) {
      const saved = r.data?.items.find(
        (i: Obj) =>
          i.kind === "Account" && i.member === d.me.id && i.name === v.name,
      );
      if (saved) {
        go("Platform Hub", "results:" + saved.id);
        if (
          !x.id ||
          x.name !== saved.name ||
          x.detail !== saved.detail ||
          !saved.sync
        )
          void syncProfile(saved);
        return;
      }
    }
    if (r.invites) open("Private invitations", { list: r.invites });
    else close();
  }
  let title = kind,
    inside: React.ReactNode = null;
  if (kind === "Workspace") {
    title = d.demo ? "Explore a role" : "Your workspace";
    inside = (
      <div className="stack">
        {d.demo && (
          <p className="notice">
            {d.tour
              ? "Sample data is shared across all seven local dashboards. Use All roles to return to the preview."
              : "Sample campus · Changes are visible only in this session. Sign out to clear them."}
          </p>
        )}
        <div>
          {d.choices
            .slice(0, d.demo ? 7 : undefined)
            .map((a: Obj, i: number) => (
              <button
                key={a.id}
                className="listrow"
                onClick={async () => {
                  if (d.tour) {
                    location.assign(a.href);
                    return;
                  }
                  let r = await act("switch", { id: a.id });
                  if (!r.error) go("Overview");
                }}
              >
                <Avatar name={a.name} i={i} />
                <div className="grow">
                  <strong>{a.role}</strong>
                  <small>
                    {a.name} · {a.college}
                    {a.label ? " · " + a.label : ""}
                  </small>
                </div>
                {d.me.id === a.id ? <Check /> : <ChevronRight />}
              </button>
            ))}
        </div>
        <button className="linebtn" onClick={() => go("Settings")}>
          Account settings
        </button>
        <button
          className="primary"
          onClick={d.tour ? () => location.assign("/") : exit}
        >
          <LogOut />
          {d.tour ? "All roles" : "Sign out"}
        </button>
      </div>
    );
  } else if (kind === "Save your recovery key") {
    inside = (
      <div className="stack">
        <p>
          This key lets you reset your password on this installation. Keep it
          private. It is shown once.
        </p>
        <code>{x.key}</code>
        <button
          className="linebtn"
          onClick={() => saveFile("SkillTrail-recovery.txt", x.key)}
        >
          <Download />
          Save key
        </button>
        <button className="primary" onClick={close}>
          Continue to dashboard
        </button>
      </div>
    );
  } else if (kind === "Search") {
    title = "Explore SkillTrail";
    inside = <Explore />;
  } else if (kind === "Notice") {
    title = x.title;
    inside = (
      <div className="stack">
        <small>
          {x.sender || x.kind} · {when(x.at, true)} IST
        </small>
        <p className="pre">{x.body}</p>
        {x.event && (
          <button className="primary" onClick={() => go("Discover", x.event)}>
            View event
          </button>
        )}
        <button
          className="text"
          onClick={() => commit("dismiss", { id: x.id }, "Notice dismissed")}
        >
          Dismiss notice
        </button>
      </div>
    );
  } else if (kind === "Announcement") {
    title = "New announcement";
    const classes = d.classes;
    const total = classes
      .filter((c) => !q || q === c.id)
      .reduce((s, c) => s + c.total, 0);
    inside = (
      <Form
        submit="Post to class"
        onSave={(v) => commit("post", v)}
        extra={
          <button type="button" className="linebtn" onClick={close}>
            Cancel
          </button>
        }
      >
        <Field
          label="Audience"
          name="classId"
          value={q}
          optional
          onChange={(e: any) => search(e.target.value)}
          options={[
            ["", "All assigned classes"],
            ...classes.map((c) => [c.id, className(c)]),
          ]}
        />
        <p>This notice will appear in {total} student inboxes.</p>
        <Field label="Title" name="title" placeholder="What changed?" />
        <Field
          type="area"
          label="Message"
          name="body"
          rows={6}
          placeholder="Write an update for your class…"
        />
        <p className="notice">
          In-app notifications are included. Email and push follow individual
          preferences.
        </p>
      </Form>
    );
  } else if (
    [
      "Project",
      "Account",
      "Practice",
      "Goal",
      "Achievement",
      "Course",
    ].includes(kind)
  ) {
    const acc = kind === "Account";
    title = acc
      ? x.id
        ? "Edit platform account"
        : "Link a platform account"
      : (x.id ? "Edit " : "Add ") + kind.toLowerCase();
    inside = (
      <Form
        submit={acc ? "Save profile" : "Save"}
        onSave={(v) => {
          if (
            acc &&
            x.id &&
            (v.name !== x.name ||
              resolveProfile(v.name, v.detail, v.link)?.handle !== x.detail) &&
            !confirm(
              "Changing this account clears its public history, personal results and streaks. KIT records will remain. Continue?",
            )
          )
            return;
          return commit(
            "item",
            { ...v, id: x.id, kind, due: instant(v.due) },
            acc ? "Platform account saved" : "Saved",
          );
        }}
        extra={
          x.id ? (
            <button
              className="danger"
              type="button"
              onClick={() => {
                if (
                  confirm(
                    acc
                      ? "Unlink this profile and delete its personal results, public history and streaks? KIT records will remain."
                      : "Remove this item?",
                  )
                )
                  commit("remove", { id: x.id }, "Item removed");
              }}
            >
              Remove
            </button>
          ) : (
            <button className="linebtn" type="button" onClick={close}>
              Cancel
            </button>
          )
        }
      >
        {acc ? (
          <>
            <p>
              {isStudent(d.me) && publicSources.includes(platform) && !d.demo
                ? "Saving sends your public username to " +
                  (platform === "AtCoder"
                    ? "AtCoder and AtCoder Problems"
                    : platform) +
                  " to automatically update public " +
                  (platform === "GitHub"
                    ? "pushes and repositories."
                    : "contest and practice results.")
                : isStudent(d.me)
                  ? contestSources.includes(platform)
                    ? d.clist
                      ? "SkillTrail will check this handle on CLIST for public contest results. Practice stays manual."
                      : "This profile will use CLIST for public contests when the college connects it. You can pause checks in Platform Hub."
                    : "Save a public username. You can add past results in Platform Hub."
                  : "Save a public username to access your profile."}{" "}
              Use only your own account.{" "}
              {isStudent(d.me) && ["Codeforces", "AtCoder"].includes(platform)
                ? "SkillTrail imports earlier public activity too. Staff assigned to your class can see recent problems, outcomes and totals. You can pause updates in Platform Hub."
                : ""}
            </p>
            <Field
              label="Platform"
              name="name"
              value={platform}
              onChange={(e: any) => select(e.target.value)}
              options={platforms}
            />
            <Field
              label="Username or profile link"
              name="detail"
              value={handle}
              onChange={(e: any) => setHandle(e.target.value)}
              placeholder="Paste a public profile URL or type a username"
              optional
            />
            <small>
              {platform} · @
              {resolveProfile(platform, handle)?.handle || "username"}
            </small>
            <Field
              label="Public link (optional)"
              name="link"
              value={x.link}
              optional
              type="url"
              placeholder="https://"
            />
          </>
        ) : (
          <>
            <Field
              name="name"
              label={kind === "Practice" ? "Problem" : "Title"}
              value={x.name}
            />
            <Field
              name="tags"
              label={kind === "Practice" ? "Topic" : "Skills or topics"}
              optional={kind !== "Practice"}
              value={x.tags}
              placeholder="Python, Arrays"
            />
            <Field
              name="detail"
              label={
                kind === "Practice"
                  ? "Mistake and next step"
                  : "Notes (optional)"
              }
              value={x.detail}
              type="area"
              optional
            />
            <Field
              name="link"
              label="Link (optional)"
              type="url"
              value={x.link}
              optional
            />
            {kind !== "Achievement" && (
              <Field
                name="progress"
                label={
                  kind === "Practice"
                    ? "Progress in % · 100 means solved"
                    : "Progress in %"
                }
                type="number"
                min={0}
                max={100}
                value={x.progress || 0}
              />
            )}
            <Field
              name="due"
              label={
                kind === "Practice"
                  ? "Review date (IST)"
                  : "Date (optional, IST)"
              }
              type="datetime-local"
              optional
              value={local(x.due)}
            />
          </>
        )}
      </Form>
    );
  } else if (kind === "Event") return <EventEditor x={x} />;
  else return <ManagementDialog key={kind + (x.id || "")} kind={kind} x={x} />;
  return (
    <Modal title={title} close={close} drawer={kind === "Announcement"}>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {inside}
    </Modal>
  );
}
createRoot(document.getElementById("root")!).render(
  <>
    <Opening />
    {emailReturn ? <EmailReturn /> : <App />}
  </>,
);
