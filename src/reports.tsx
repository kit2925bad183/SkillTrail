import { useState } from "react";
import { Download, Save, Users, ChartNoAxesCombined } from "lucide-react";
import { Card, useApp, className, csv, pct, type Obj, when } from "./core";
import "./reports.css";

export function Charts() {
  const { d } = useApp();
  const pop = d.population;
  if (!pop) return null;
  const max = Math.max(1, ...pop.roles.map((x: Obj) => x.total));
  const active = pop.total ? (pop.active / pop.total) * 100 : 0;
  const pending = pop.total ? (pop.pending / pop.total) * 100 : 0;
  return (
    <section className="analysisGrid">
      <Card title="Users by role">
        <div className="graphRows">
          {pop.roles.map((r: Obj) => (
            <div
              key={r.role}
              title={
                r.active +
                " active · " +
                r.pending +
                " invited · " +
                r.disabled +
                " disabled"
              }
            >
              <span>{r.role}</span>
              <div className="rail">
                <i style={{ width: (100 * r.total) / max + "%" }} />
              </div>
              <strong>{r.total}</strong>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Account activity">
        <div className="rosterRing">
          <div
            className="ringChart"
            style={{
              background:
                "conic-gradient(#00987f " +
                active +
                "%,#f8b34a 0 " +
                (active + pending) +
                "%,var(--line) 0)",
            }}
          >
            <span>
              <strong>{pop.unique}</strong>active users
            </span>
          </div>
          <div>
            {[
              ["Active", pop.active],
              ["Invited", pop.pending],
              ["Disabled", pop.disabled],
            ].map(([label, n]) => (
              <p key={label}>
                <i />
                {label} <b>{n}</b>
              </p>
            ))}
          </div>
        </div>
        <small>
          Each assigned role counts once within your access. The center counts
          distinct active accounts.
        </small>
      </Card>
    </section>
  );
}
export function RollCall() {
  const { d, act, busy } = useApp();
  const [eid, event] = useState(""),
    [cid, select] = useState(""),
    [q, query] = useState(""),
    [status, show] = useState(""),
    [changes, edit] = useState<Record<string, Obj>>({}),
    [error, warn] = useState("");
  const finished = d.events
    .filter((e) => e.attendance?.length)
    .sort((a, b) => b.ends - a.ends);
  const e = finished.find((x) => x.id === eid) || finished[0];
  if (!e)
    return (
      <Card title="Class attendance">
        <p>
          After an event ends, choose a class here to review attendance and
          export the register.
        </p>
      </Card>
    );
  const groups = d.classes.filter((c) =>
    e.attendance.some((x: Obj) => x.classId === c.id),
  );
  const c = groups.find((x) => x.id === cid) || groups[0];
  if (!c) return null;
  const editable = ["Teacher", "Administrator"].includes(d.me.role);
  const records: Obj[] = e.attendance
    .filter((x: Obj) => x.classId === c.id)
    .sort(
      (a: Obj, b: Obj) =>
        a.roll.localeCompare(b.roll, undefined, { numeric: true }) ||
        a.name.localeCompare(b.name),
    );
  const all = records.map((x: Obj) => changes[x.member] || x);
  const visible = all.filter(
    (x) =>
      (!status || x.mark === status) &&
      (x.name + " " + x.roll).toLowerCase().includes(q.trim().toLowerCase()),
  );
  const marks = ["Attended", "Not attended", "Pending"];
  const counts = marks.map((mark) => all.filter((r) => r.mark === mark).length);
  const solved = all.reduce((a, r) => a + Number(r.solved || 0), 0);
  const history = new Map<string, number>();
  for (const event of finished)
    for (const record of event.attendance) {
      if (record.classId === c.id && record.mark === "Attended")
        history.set(record.member, 1 + (history.get(record.member) || 0));
    }
  const dirty = Object.keys(changes).length > 0;
  const reset = () => {
    edit({});
    query("");
    show("");
    warn("");
  };
  function update(row: Obj, patch: Obj) {
    const copy = { ...changes };
    if (patch.mark === "revert") delete copy[row.member];
    else copy[row.member] = { ...row, ...patch };
    edit(copy);
  }
  function download() {
    csv("SkillTrail-" + c.name.replace(/[^a-z0-9_-]/gi, "-") + "-attendance", [
      [
        "Department",
        "Class",
        "Term",
        "Event",
        "End (IST)",
        "Register number",
        "Student name",
        "Registration",
        "Attendance",
        "Solved",
        "Events attended in this class",
        "Class size",
        "Total attended",
        "Total not attended",
        "Total pending",
      ],
      ...records.map((x) => [
        c.department,
        c.name,
        c.term,
        e.title,
        when(e.ends, true),
        x.roll,
        x.name,
        x.status,
        x.mark,
        x.mark === "Attended" ? x.solved : "",
        history.get(x.member) || 0,
        records.length,
        ...counts,
      ]),
    ]);
  }
  async function save() {
    if (
      !confirm(
        "Confirm " +
          Object.keys(changes).length +
          " attendance decisions for " +
          c.name +
          "? This updates results and rankings.",
      )
    )
      return;
    const r = await act("attendance", {
      id: e.id,
      classId: c.id,
      rows: Object.values(changes).map(({ member, stamp, mark, solved }) => ({
        member,
        stamp,
        mark,
        solved,
      })),
    });
    if (r.error) warn(r.error);
    else reset();
  }
  return (
    <Card
      title="Class attendance"
      action={
        <button className="linebtn" disabled={dirty} onClick={download}>
          <Download size={16} />
          Class CSV
        </button>
      }
    >
      <div className="stack rollCall">
        <div className="pair">
          <label>
            Completed event
            <select
              value={e.id}
              disabled={dirty || busy}
              onChange={(a) => {
                reset();
                event(a.target.value);
                select("");
              }}
            >
              {finished.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title} · {when(x.ends)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Class
            <select
              value={c.id}
              disabled={dirty || busy}
              onChange={(a) => {
                reset();
                select(a.target.value);
              }}
            >
              {groups.map((x) => (
                <option key={x.id} value={x.id}>
                  {className(x)} · {x.term}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="rollSummary">
          <strong>
            <Users size={17} />
            {records.length} students
          </strong>
          <span>
            <ChartNoAxesCombined size={17} />
            {pct(counts[0], records.length)} attended
          </span>
          <span>{solved} solved</span>
        </div>
        <div className="segments" aria-hidden>
          {counts.map((n, i) => (
            <i key={i} style={{ width: (n / all.length) * 100 + "%" }} />
          ))}
        </div>
        <div className="rollLegend">
          {marks.map((m, i) => (
            <span key={m}>
              <i />
              {m} <b>{counts[i]}</b>
            </span>
          ))}
        </div>
        <div className="pair">
          <input
            type="search"
            aria-label="Search attendance"
            placeholder="Student or register number"
            value={q}
            onChange={(a) => query(a.target.value)}
          />
          <select
            aria-label="Attendance filter"
            value={status}
            onChange={(a) => show(a.target.value)}
          >
            <option value="">All students</option>
            {marks.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
        <small>
          Pending means attendance has yet to be confirmed. Registration alone
          does not confirm attendance. The last column counts all saved events
          attended in this class.
        </small>
        <div className="rosterTable">
          <table>
            <thead>
              <tr>
                {[
                  "Student",
                  "Register number",
                  "Registration",
                  "Attendance",
                  "Solved",
                  "Attended to date",
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr
                  key={r.member}
                  className={changes[r.member] ? "edited" : ""}
                >
                  <td>
                    <b>{r.name}</b>
                    {r.pendingProof && <small>Evidence awaiting review</small>}
                  </td>
                  <td>{r.roll || "—"}</td>
                  <td>{r.status}</td>
                  <td>
                    {editable ? (
                      <select
                        aria-label={"Attendance for " + r.name}
                        value={r.mark}
                        disabled={busy}
                        onChange={(a) =>
                          update(r, {
                            mark: a.target.value,
                            solved:
                              a.target.value === "Attended" ? r.solved : 0,
                          })
                        }
                      >
                        {marks.map((mark) => (
                          <option disabled={mark === "Pending"} key={mark}>
                            {mark}
                          </option>
                        ))}
                        {changes[r.member] && (
                          <option value="revert">Undo edit</option>
                        )}
                      </select>
                    ) : (
                      r.mark
                    )}
                  </td>
                  <td>
                    {r.mark !== "Attended" ? (
                      "—"
                    ) : editable ? (
                      <input
                        aria-label={"Solved by " + r.name}
                        type="number"
                        min="0"
                        max="500"
                        disabled={busy}
                        value={r.solved}
                        onChange={(a) => update(r, { solved: a.target.value })}
                      />
                    ) : (
                      r.solved
                    )}
                  </td>
                  <td>{history.get(r.member) || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && <small>No students match your filters.</small>}
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        {editable && (
          <div className="between">
            <small>
              {dirty
                ? "Save changes before exporting the full class."
                : "Confirm results against the organizer’s attendance list."}
            </small>
            {dirty && (
              <button className="text" disabled={busy} onClick={reset}>
                Discard edits
              </button>
            )}
            <button
              className="primary"
              disabled={!dirty || busy}
              onClick={save}
            >
              <Save size={16} />
              Save attendance
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
