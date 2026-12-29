import { PublicActivity } from "./public-activity";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  CircleCheck,
  Download,
  ExternalLink,
  Clock,
  Layers,
  ListPlus,
  PencilLine,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import {
  useApp,
  platforms,
  Empty,
  csv,
  ago,
  when,
  local,
  type Obj,
  Modal,
  api,
} from "./core";

import { destination, contestSources } from "../server/platforms.mjs";
import { publicSources, kitYear } from "../server/streaks.mjs";
import { PlatformLogo } from "./kit";
import {
  allResults,
  campusHistory,
  totals,
  contestURL,
  type Result,
} from "./history";
import { ResultEntry } from "./result-entry";
import "./results.css";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const statusKey = (x: Obj) => x.id + "/" + x.name + "/" + x.detail;
const partial = (a: Obj) =>
  a.historyFailed
    ? "Contest history unavailable. Earlier results kept."
    : a.practiceFailed
      ? "Practice feed unavailable. Earlier activity kept."
      : "";

function profileSummary(a: Obj) {
  const s = a.sync;
  if (s?.repositories !== undefined)
    return (
      s.repositories + " public repos · " + (s.pushes ?? "—") + " recent pushes"
    );
  if (s?.solved !== undefined)
    return (
      (s.attempted != null ? s.attempted + " attempted · " : "") +
      s.solved +
      " solved · " +
      s.window +
      " submissions"
    );
  if (contestSources.includes(a.name) && a.historyAt)
    return (
      (a.rounds?.length || 0) +
      " CLIST contests · " +
      (a.entries?.length || 0) +
      " personal"
    );
  if (publicSources.includes(a.name))
    return a.historyAt ? "Contest results only" : "Awaiting public data";
  return (a.entries?.length || 0) + " self-reported";
}

function RatingTrend({ rows }: { rows: Result[] }) {
  const rated = rows
    .filter((r) => r.source === "Public" && r.rating != null)
    .slice(0, 12)
    .reverse();
  if (!rated.length) return null;
  const values = rated.map((r) => r.rating!),
    min = Math.min(...values),
    peak = Math.max(...values);
  const points = values.map((n, i) => [
    5 + (i * 150) / Math.max(1, values.length - 1),
    peak === min ? 23 : 41 - (36 * (n - min)) / (peak - min),
  ]);
  return (
    <span className="ratingTrend">
      <span>
        <small>Latest rating</small>
        <strong>{values.at(-1)}</strong>
        <small>
          Peak {peak} · {rated.length} rated{" "}
          {rated.length === 1 ? "result" : "results"}
        </small>
      </span>
      {rated.length > 1 && (
        <svg
          viewBox="0 0 160 46"
          role="img"
          aria-label={"Recent ratings, oldest first. " + values.join(", ")}
        >
          <polyline
            points={points.map((p) => p.join(",")).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {points.map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="3" fill="currentColor">
              <title>{rated[i].title + " · " + values[i]}</title>
            </circle>
          ))}
        </svg>
      )}
    </span>
  );
}

function ResultRow({
  row,
  account,
  staff,
}: {
  row: Result;
  account?: Obj;
  staff: boolean;
}) {
  const { go, act, busy } = useApp();
  const url = contestURL(row);
  const tone =
    row.source === "KIT"
      ? row.status === "Attended"
        ? "yes"
        : row.status === "Not attended"
          ? "no"
          : "pending"
      : row.source.toLowerCase();
  return (
    <li className="pastRow">
      <PlatformLogo name={row.platform} />
      <div className="resultName">
        <strong>{row.title}</strong>
        <small>
          {row.platform} · {row.dateKind && row.dateKind + " "}
          {dateFormat.format(row.at)}
          {account &&
            row.source !== "KIT" &&
            row.at < (account.linkedAt || account.at) &&
            " · Before linking"}
        </small>
        {row.attempted != null && (
          <small>
            {row.attempted} attempted · {row.submissions}{" "}
            {row.submissions === 1 ? "submission" : "submissions"}
          </small>
        )}
        {row.eventType && (
          <small>
            {row.eventType}
            {row.signup && row.signup !== "No response"
              ? " · " + row.signup
              : ""}
          </small>
        )}
      </div>
      <span className={"resultTag " + tone}>
        {row.source === "KIT" ? "KIT · " : ""}
        {row.status}
      </span>
      <div className="resultValues">
        <span>
          <small>Solved</small>
          <b>{row.solved ?? "—"}</b>
        </span>
        <span>
          <small>Rank</small>
          <b>{row.rank ? "#" + row.rank.toLocaleString("en-IN") : "—"}</b>
        </span>
        <span>
          <small>Rating</small>
          <b>
            {row.rating ?? "—"}
            {row.delta != null && (
              <em className={row.delta < 0 ? "down" : ""}>
                {row.delta > 0 ? "+" : ""}
                {row.delta}
              </em>
            )}
          </b>
        </span>
      </div>
      {row.source === "KIT" && !staff ? (
        <button
          className="icon"
          title="Open KIT event"
          aria-label={"Open " + row.title}
          onClick={() => go("My events", row.id)}
        >
          <ArrowUpRight />
        </button>
      ) : url ? (
        <a
          className="icon"
          aria-label={"Open " + row.title}
          title="Open contest"
          href={url}
          target="_blank"
          rel="noreferrer"
        >
          <ExternalLink />
        </a>
      ) : row.source === "Personal" && !staff && account ? (
        <button
          className="icon removeEntry"
          disabled={busy}
          aria-label={"Remove " + row.title}
          title="Remove personal result"
          onClick={() => {
            if (confirm("Remove this personal result?"))
              void act("recordResults", {
                id: account.id,
                name: account.name,
                handle: account.detail,
                remove: row.id,
              });
          }}
        >
          <Trash2 />
        </button>
      ) : null}
    </li>
  );
}

const pageSize = 6;
export function Results({
  studentId,
  profiles: staffProfiles,
  initial = "",
}: {
  studentId?: string;
  profiles?: Obj[];
  initial?: string;
}) {
  const { d, id, syncProfile, checks, act, busy, open, go } = useApp(),
    staff = !!studentId;
  const profiles: Obj[] =
    staffProfiles ||
    d.items.filter((a) => a.kind === "Account" && a.member === d.me.id);
  const linked = profiles.find((a) => id === "results:" + a.id);
  const [selection, select] = useState(initial || linked?.name || ""),
    [query, search] = useState(""),
    [filter, show] = useState(""),
    [page, move] = useState(0),
    [adding, add] = useState(false),
    [expanded, expand] = useState(false);
  const historyHeading = useRef<HTMLHeadingElement>(null);
  const rows = allResults(profiles, campusHistory(d.events, studentId));
  const choices = [
    ...new Set([
      ...(initial ? [initial] : []),
      ...profiles.map((a) => a.name),
      ...rows.map((r) => r.platform),
    ]),
  ].sort();
  const site = choices.includes(selection) ? selection : "";
  const accounts = profiles.filter((a) => !site || site === a.name);
  const selected = site ? accounts[0] : undefined;
  const selectedRows = rows.filter((r) => !site || site === r.platform);
  const numbers = totals(selectedRows);
  function choose(s: string) {
    select(s);
    move(0);
    search("");
    show("");
  }
  useEffect(() => {
    if (!staff && linked) choose(linked.name);
  }, [id, linked?.name, staff]);
  const linkDates = new Map<string, number>(
    accounts.map((a) => [a.name, a.linkedAt || a.at]),
  );
  const years = Array.from(
    new Set(selectedRows.map((r) => kitYear(r.at))),
  ).sort((a, b) => b - a);
  const shown = selectedRows.filter(
    (r) =>
      (!filter ||
        r.source === filter ||
        String(kitYear(r.at)) === filter ||
        r.status === filter ||
        (filter === "Solved" &&
          r.source === "KIT" &&
          r.status === "Attended" &&
          (r.solved ?? 0) > 0) ||
        (r.source !== "KIT" &&
          linkDates.has(r.platform) &&
          ((filter === "Before" && r.at < linkDates.get(r.platform)!) ||
            (filter === "Since" && r.at >= linkDates.get(r.platform)!))) ||
        (filter === "Review" &&
          r.source === "KIT" &&
          !["Attended", "Not attended"].includes(r.status))) &&
      [r.title, r.platform, r.status, r.eventType, r.signup]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  const start =
    Math.max(0, Math.min(page, Math.ceil(shown.length / pageSize) - 1)) *
    pageSize;
  const refreshable = accounts.filter((a) => publicSources.includes(a.name));
  const checking = refreshable.some(
    (a) => checks[statusKey(a)] === "Checking…",
  );
  const stats = [
    {
      name: "KIT attended",
      match: "Attended",
      value: numbers.attended,
      Icon: BadgeCheck,
      info: numbers.missed + " marked absent",
    },
    {
      name: "KIT solved",
      match: "Solved",
      value: numbers.solved,
      Icon: CircleCheck,
      info: "Confirmed problems",
    },
    {
      name: "KIT unresolved",
      match: "Review",
      value: numbers.pending,
      Icon: Clock,
      info: "Awaiting a decision",
    },
    {
      name: "Personal results",
      match: "Personal",
      value: numbers.personal,
      Icon: PencilLine,
      info: "Self-reported",
    },
  ];
  function download() {
    csv("SkillTrail-results", [
      [
        "Platform",
        "Event",
        "Date (IST)",
        "Date type",
        "Source",
        "Status",
        "Registration",
        "Attempted",
        "Submissions",
        "Solved",
        "Rank",
        "Rating",
        "Rating change",
        "Profile period",
      ],
      ...shown.map((r) => [
        r.platform,
        r.title,
        local(r.at).slice(0, 10),
        r.dateKind || "Event",
        r.source,
        r.status,
        r.signup,
        r.attempted,
        r.submissions,
        r.solved,
        r.rank,
        r.rating,
        r.delta,
        r.source === "KIT" || !linkDates.get(r.platform)
          ? ""
          : r.at < linkDates.get(r.platform)!
            ? "Before linking"
            : "Since linking",
      ]),
    ]);
  }
  return (
    <section className={"resultPanel" + (staff ? " staffResults" : " card")}>
      <header>
        <h2>Activity &amp; results</h2>
        <div className="resultActions">
          <select
            aria-label="Results platform"
            value={site}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All platforms</option>
            {choices.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {!staff && !d.demo && !!refreshable.length && (
            <button
              className="linebtn"
              disabled={checking || busy}
              onClick={() => void Promise.all(refreshable.map(syncProfile))}
            >
              <RefreshCw size={15} />
              {checking ? "Checking…" : site ? "Refresh" : "Refresh all"}
            </button>
          )}
          {!staff && !!accounts.length && (
            <button className="linebtn" onClick={() => add(true)}>
              <ListPlus size={17} />
              Add results
            </button>
          )}
        </div>
      </header>
      <div className="resultStats">
        {stats.map(({ name, value, Icon, info, match }) => (
          <button
            key={name}
            aria-pressed={filter === match}
            onClick={() => {
              search("");
              move(0);
              show(filter === match ? "" : match);
              historyHeading.current?.focus({ preventScroll: true });
              historyHeading.current?.scrollIntoView({ block: "start" });
            }}
          >
            <span>
              <Icon size={17} />
              {name}
            </span>
            <strong>{value}</strong>
            <small>{info}</small>
          </button>
        ))}
      </div>
      {!staff && site && !selected && platforms.includes(site) && (
        <button
          className="linebtn"
          onClick={() => open("Account", { name: site })}
        >
          Link {site}
        </button>
      )}
      <PublicActivity profiles={accounts} key={site} />
      {accounts.some((a) => a.priorTotals) && (
        <section className="publicActivity" aria-label="Earlier totals">
          <strong>Earlier totals · Self-reported</strong>
          <small>Shown separately from imported contests and KIT points.</small>
          <div className="historyCoverage">
            {accounts
              .filter((a) => a.priorTotals)
              .map((a) => {
                const p = a.priorTotals;
                return (
                  <div key={a.name}>
                    <PlatformLogo name={a.name} />
                    <div>
                      <strong>
                        {a.name} · {p.date}
                      </strong>
                      <small>
                        {p.attempted ?? "—"} attempted · {p.solved ?? "—"}{" "}
                        solved
                      </small>
                      <small>
                        {p.submissions ?? "—"} submissions · {p.contests ?? "—"}{" "}
                        contests
                      </small>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}
      {!!profiles.length && (
        <div className="profileStrip" aria-label="Connected platforms">
          {!!site && (
            <button className="allAccounts" onClick={() => choose("")}>
              <Layers size={18} />
              View all
            </button>
          )}
          {accounts.slice(0, expanded ? accounts.length : 4).map((a) => {
            const counts = totals(rows.filter((r) => r.platform === a.name));
            const at = Math.max(a.sync?.at || 0, a.historyAt || 0);
            return (
              <button
                key={a.name}
                className="resultProfile"
                aria-pressed={site === a.name}
                onClick={() => choose(a.name === site ? "" : a.name)}
              >
                <PlatformLogo name={a.name} />
                <span>
                  <strong>{a.name}</strong>
                  <small>
                    @{a.detail}
                    {!staff && checks[statusKey(a)] === "Checking…"
                      ? " · Checking…"
                      : at
                        ? " · " + ago(at)
                        : ""}
                  </small>
                  <small>
                    {counts.attended} KIT attended · {counts.solved} solved
                  </small>
                  <small>{profileSummary(a)}</small>
                </span>
                {!!site && <RatingTrend rows={selectedRows} />}
              </button>
            );
          })}
        </div>
      )}
      {accounts.length > 4 && (
        <button
          className="text moreProfiles"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded
            ? "Show fewer profiles"
            : "Show all " + accounts.length + " profiles"}
        </button>
      )}
      {selected && (
        <div className="resultScope">
          <div>
            <strong>{selected.name}</strong>
            {" · "}
            {selected.opens || 0} opens
            {!staff && (
              <span>
                {" · "}
                {d.streaks?.rows.find((r: Obj) => r.id === selected.id)
                  ?.total || 0}{" "}
                practice days
              </span>
            )}
            <small>
              {selected.name === "Codeforces"
                ? "Includes earlier rated rounds and official contest submissions. Practice counts toward problem totals only."
                : selected.name === "AtCoder"
                  ? "Includes earlier standings and AtCoder Problems history. Round counts use submissions inside the contest window."
                  : selected.name === "GitHub"
                    ? "Public pushes over the past 30 days. Pushes do not imply attendance."
                    : contestSources.includes(selected.name) &&
                        selected.historyAt
                      ? "Public ranked contests from CLIST. Practice stays self-reported."
                      : staff
                        ? "KIT attendance and student-reported results."
                        : "Use Add results → Earlier totals for past problems and contests, or Import CSV for individual results."}
              {selected.historyAt
                ? " History checked " + when(selected.historyAt, true) + " IST."
                : ""}
            </small>
          </div>
          {!staff && (
            <div className="resultActions">
              {destination(selected.name, selected.detail, selected.link)
                ?.profile && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    destination(selected.name, selected.detail, selected.link)
                      ?.profile || undefined
                  }
                  onClick={() => void act("platformOpen", { id: selected.id })}
                >
                  Profile <ExternalLink size={13} />
                </a>
              )}
              <button
                className="text"
                onClick={() => go("Platform Hub", selected.id)}
              >
                Streak calendar
              </button>
              <button
                className="text"
                onClick={() => open("Account", selected)}
              >
                Edit
              </button>
            </div>
          )}
        </div>
      )}
      {refreshable.map((a) => {
        const msg = (!staff && checks[statusKey(a)]) || partial(a);
        return msg && msg !== "Checking…" ? (
          <small key={a.name} className="resultWarning" role="status">
            {msg.startsWith(a.name) ? msg : a.name + " · " + msg}
          </small>
        ) : null;
      })}
      <div className="historyHeading">
        <h3 ref={historyHeading} tabIndex={-1}>
          Past activity <span>{shown.length}</span>
        </h3>
        <div className="resultActions">
          <div className="resultSearch">
            <Search size={16} />
            <input
              type="search"
              aria-label="Search past activity"
              value={query}
              placeholder="Search events"
              onChange={(e) => {
                move(0);
                search(e.target.value);
              }}
            />
          </div>
          <select
            value={filter}
            aria-label="Filter past activity"
            onChange={(e) => {
              move(0);
              show(e.target.value);
            }}
          >
            <option value="">All records</option>
            <option value="Before">Before linking</option>
            <option value="Since">Since linking</option>
            <option value="KIT">KIT events</option>
            <option value="Attended">KIT attended</option>
            <option value="Solved">KIT events with solves</option>
            <option value="Not attended">KIT absent</option>
            <option value="Review">KIT unresolved</option>
            <option value="Public">Public results</option>
            <option value="Personal">Self-reported</option>
            {!!years.length && (
              <optgroup label="By year (IST)">
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <button
            className="linebtn"
            disabled={!shown.length}
            onClick={download}
          >
            <Download size={16} />
            CSV
          </button>
        </div>
      </div>
      {shown.length ? (
        <ul className="pastList">
          {shown.slice(start, start + pageSize).map((r) => (
            <ResultRow
              key={r.platform + "/" + r.source + "/" + r.id}
              row={r}
              staff={staff}
              account={accounts.find((a) => a.name === r.platform)}
            />
          ))}
        </ul>
      ) : (
        <Empty>
          {filter || query
            ? "No matching results. Try another filter."
            : !profiles.length && !staff
              ? "Link a profile to track activity. Previous KIT results will appear here."
              : "No past results recorded yet."}
        </Empty>
      )}
      {shown.length > pageSize && (
        <div className="between historyPager">
          <button
            className="text"
            disabled={!start}
            onClick={() => move(start / pageSize - 1)}
          >
            Previous
          </button>
          <small>
            {start + 1}–{Math.min(shown.length, start + pageSize)} of{" "}
            {shown.length}
          </small>
          <button
            className="text"
            disabled={start + pageSize >= shown.length}
            onClick={() => move(start / pageSize + 1)}
          >
            Next
          </button>
        </div>
      )}
      <small className="resultNote">
        {d.demo && "Sample data · "}Only confirmed KIT attendance and solves
        count toward contest points. The same contest may appear under different
        sources. A dash means the value is unavailable.
      </small>
      {adding && !!accounts.length && (
        <ResultEntry
          profiles={profiles}
          selected={site}
          close={(saved) => {
            add(false);
            if (saved) {
              choose(saved);
              show("Personal");
            }
          }}
        />
      )}
    </section>
  );
}

export function StudentResults({
  student,
  site,
  close,
}: {
  student: Obj;
  site: string;
  close: () => void;
}) {
  const { d } = useApp();
  const [profiles, set] = useState<Obj[]>(),
    [error, warn] = useState("");
  const report = d.platformReport?.find((r: Obj) => r.id === student.id);
  const accessible = !!report;
  // Keep an open report in step with the same scoped profiles the parent polls.
  const stamp = JSON.stringify(
    report?.profiles.map((x: Obj) => [
      x.name,
      x.detail,
      x.sync?.at,
      x.historyAt,
      x.publicCount,
      x.personalCount,
      x.priorTotals,
      x.paused,
      x.retrying,
      x.partial,
    ]),
  );

  useEffect(() => {
    if (!accessible) return;
    const c = new AbortController();
    api("studentResults", { actor: d.me.id, id: student.id }, c.signal)
      .then((r) => {
        if (c.signal.aborted) return;
        if (!r.profiles)
          throw Error("Reopen the portal to load these results.");
        warn("");
        set(r.profiles);
      })
      .catch((e) => {
        if (!c.signal.aborted) warn(e.message);
      });
    return () => c.abort();
  }, [student.id, d.me.id, accessible, stamp]);
  return (
    <Modal
      wide
      title={student.name + " · " + (student.roll || "Student")}
      close={close}
    >
      {!accessible ? (
        <p role="alert">This student is no longer in your assigned classes.</p>
      ) : error ? (
        <p role="alert" className="alert">
          {error}
        </p>
      ) : profiles ? (
        <Results profiles={profiles} studentId={student.id} initial={site} />
      ) : (
        <p role="status">Loading results…</p>
      )}
    </Modal>
  );
}
