import { useState, useEffect } from "react";
import { Radio, ChevronDown, Pause, Play, RefreshCw } from "lucide-react";
import { useApp, api, isStudent, when, type Obj } from "./core";
import { PlatformLogo } from "./kit";
import { publicSources } from "../server/streaks.mjs";
import { contestSources } from "../server/platforms.mjs";
import "./tracking.css";

export function TrackingPanel() {
  const { d, act, busy, syncProfile, checks } = useApp();
  const [health, set] = useState<Obj>();
  const [error, fail] = useState("");
  const student = isStudent(d.me),
    admin = d.me.role === "Administrator";
  const profiles = d.items.filter(
    (a) =>
      student &&
      a.kind === "Account" &&
      a.member === d.me.id &&
      (publicSources.includes(a.name) || contestSources.includes(a.name)),
  );
  useEffect(() => {
    const controller = new AbortController();
    const check = async () => {
      if (document.hidden) return;
      try {
        const result = await api(
          "trackingStatus",
          { actor: d.me.id },
          controller.signal,
        );
        if (!controller.signal.aborted) set(result);
      } catch {
        if (!controller.signal.aborted) set({ unavailable: true });
      }
    };
    void check();
    const task = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(task);
      controller.abort();
      document.removeEventListener("visibilitychange", check);
    };
  }, [d.me.id]);
  const at = health?.at;
  const running = !!at && health?.recent;
  const active = profiles.filter(
    (a) => !a.paused && (d.clist || publicSources.includes(a.name)),
  ).length;
  const batch = health?.lastBatch;
  return (
    <details className="autoPanel" data-running={running}>
      <summary>
        <Radio size={20} />
        <div>
          <strong>
            {!health
              ? "Checking automatic updates…"
              : running
                ? "Automatic updates active"
                : health.unavailable
                  ? "Update status unavailable"
                  : at
                    ? "Automatic updates delayed"
                    : "Waiting for the first background check"}
          </strong>
          <small>
            {student
              ? active +
                (active === 1 ? " profile enabled · " : " profiles enabled · ")
              : ""}
            {at
              ? "Last check " + when(at, true) + " IST"
              : "Profile tracking and contest reminders"}
          </small>
        </div>
        <ChevronDown size={18} />
      </summary>
      <div className="autoBody">
        <p>
          {running
            ? "The server checks the queue every minute, even with the app closed."
            : "When active, the server checks the queue every minute, even with the app closed."}{" "}
          Codeforces and AtCoder profiles with recent activity or an assigned
          contest become eligible every two minutes. Busy queues can take
          longer. Public results stay separate from KIT attendance.
        </p>
        {student &&
          profiles.map((a) => {
            const direct = publicSources.includes(a.name);
            const message = checks[a.id + "/" + a.name + "/" + a.detail];
            const checking = message === "Checking…";
            const last = Math.max(a.sync?.at || 0, a.historyAt || 0),
              next = a.tracking?.next;
            const status = a.paused
              ? "Paused"
              : !direct && !d.clist
                ? "Waiting for campus CLIST setup"
                : a.tracking?.failures
                  ? "Provider unavailable · saved results kept"
                  : a.tracking?.partial
                    ? "Partial update"
                    : a.sync?.historyPending
                      ? "Importing earlier submissions"
                      : !running
                        ? "Waiting for scheduler"
                        : !next || next <= Date.now()
                          ? "Queued"
                          : direct
                            ? "Automatic"
                            : "CLIST contests";
            return (
              <div key={a.id} className="autoRow">
                <PlatformLogo name={a.name} />
                <div>
                  <strong>
                    {a.name} · @{a.detail}
                  </strong>
                  <small>
                    {checking ? "Checking…" : status}
                    {a.tracking?.fast && !a.paused && !checking && running
                      ? " · Faster checks"
                      : ""}
                    {last ? " · Last update " + when(last, true) + " IST" : ""}
                  </small>
                  {message && !checking && (
                    <small role="status">{message}</small>
                  )}
                  {!a.paused && next > Date.now() && (
                    <small>
                      {a.tracking?.failures ? "Retry from " : "Eligible again "}
                      {when(next, true)} IST
                    </small>
                  )}
                </div>
                <section className="autoControls">
                  {direct && (
                    <button
                      type="button"
                      className="linebtn"
                      aria-label={"Check " + a.name + " now"}
                      disabled={busy || checking}
                      onClick={() => void syncProfile(a)}
                    >
                      <RefreshCw size={15} />
                      Check now
                    </button>
                  )}
                  <button
                    type="button"
                    className="linebtn"
                    disabled={busy || checking}
                    aria-label={
                      (a.paused ? "Resume " : "Pause ") + a.name + " tracking"
                    }
                    onClick={async () => {
                      fail("");
                      const r = await act(
                        "tracking",
                        {
                          id: a.id,
                          handle: a.detail,
                          name: a.name,
                          paused: !a.paused,
                        },
                        a.paused ? "Tracking resumed" : "Tracking paused",
                      );
                      if (r.error) fail(r.error);
                    }}
                  >
                    {a.paused ? <Play size={15} /> : <Pause size={15} />}
                    {a.paused ? "Resume" : "Pause"}
                  </button>
                </section>
              </div>
            );
          })}
        {error && <p role="alert">{error}</p>}
        <small>
          Codeforces and AtCoder import past contests and practice, then check
          for updates. GitHub tracks public pushes.{" "}
          {d.clist
            ? "CLIST checks CodeChef and LeetCode contest standings only."
            : "CodeChef and LeetCode are manual until the college connects CLIST."}{" "}
          Other profiles use personal entries.
        </small>
        {admin && !d.clist && (
          <small>
            For ranked contests, add CLIST_USERNAME and CLIST_API_KEY to the
            production server and redeploy. Keep these credentials private.
          </small>
        )}
        {admin && batch && (
          <small>
            Last batch · {when(batch.at, true)} IST · {batch.updated} refreshed{" "}
            · {batch.partial} partial · {batch.failed} to retry ·{" "}
            {batch.accepted} reminders accepted by providers
          </small>
        )}
      </div>
    </details>
  );
}
