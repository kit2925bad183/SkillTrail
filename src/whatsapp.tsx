import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BellRing,
  Check,
  ChevronRight,
  MessageCircle,
  RefreshCw,
  PartyPopper,
  ShieldCheck,
} from "lucide-react";
import { api, Avatar, Card, Title, useApp, type Obj, when } from "./core";
import "./whatsapp.css";

export function WhatsAppDrafts() {
  const { d, note, exit } = useApp();
  const [data, display] = useState<Obj>({ rows: [], opted: 0 });
  const [filter, select] = useState("To send"),
    [kind, choose] = useState("All messages"),
    [q, search] = useState(""),
    [id, focus] = useState("");
  const [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const lock = useRef(false);
  async function request(action: string, row?: Obj) {
    if (lock.current) return;
    if (
      action === "stop" &&
      !confirm(
        "Stop WhatsApp messages for this mobile number? This removes the recipient’s permission for future drafts.",
      )
    )
      return;
    if (
      action === "open" &&
      row?.status === "Opened" &&
      !confirm(
        "You already opened this draft. Check your chat first to avoid sending it twice. Open again?",
      )
    )
      return;
    if (
      action === "sent" &&
      !d.demo &&
      !confirm(
        "Did you tap Send in WhatsApp? This records your confirmation only.",
      )
    )
      return;
    let tab: Window | null = null;
    if (action === "open" && !d.demo) {
      tab = window.open("about:blank", "_blank");
      if (tab) tab.opener = null;
    }
    lock.current = true;
    setBusy(true);
    try {
      const r = await api("whatsapp", {
        action,
        id: row?.id,
        tag: row?.tag,
        actor: d.me.id,
      });
      if (r.expired) {
        tab?.close();
        await exit();
        return;
      }
      if (!Array.isArray(r.rows)) throw Error("Please refresh this page.");
      display({ rows: r.rows, opted: r.opted });
      warn("");
      if (action === "open") {
        focus(row!.id);
        if (d.demo) note("Preview only. No WhatsApp chat opened.");
        else if (
          typeof r.url === "string" &&
          /^https:\/\/wa\.me\/\d+\?text=/.test(r.url)
        ) {
          if (tab) tab.location.replace(r.url);
          else window.location.assign(r.url);
        } else throw Error("Unable to prepare this chat. Refresh your drafts.");
      }
      if (action === "sent") note("Marked sent by you.");
      if (action === "skip") note("Draft skipped.");
      if (action === "stop") note("WhatsApp permission removed.");
    } catch (e: any) {
      tab?.close();
      warn(e.message);
      display({ rows: [], opted: 0 });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    request("list");
    const t = setInterval(() => {
      if (!document.hidden) request("list");
    }, 20000);
    return () => clearInterval(t);
  }, [d.me.id]);
  const pending = (r: Obj) => ["Ready", "Opened"].includes(r.status);
  const all: Obj[] = data.rows;
  const rows = all.filter(
    (r) =>
      (filter === "To send" ? pending(r) : !pending(r)) &&
      (kind === "All messages" || r.kind === kind) &&
      (r.name + " " + r.role + " " + r.group + " " + r.subject)
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  const current = rows.find((x) => x.id === id) || rows[0];
  const count = all.filter(pending).length;
  return (
    <>
      <Title
        title="WhatsApp drafts"
        sub={
          d.demo
            ? "Practice with sample messages. No real chats will open."
            : "Open each chat using your own WhatsApp account, then review and tap Send."
        }
      >
        <button
          className="linebtn"
          disabled={busy}
          onClick={() => request("list")}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </Title>
      <div className="waSummary">
        <MessageCircle size={28} />
        <div>
          <h2>Personal WhatsApp</h2>
          <p>Manual sending · No Business API charges</p>
        </div>
        <div>
          <b>{data.opted}</b>
          <small>Opted in</small>
        </div>
        <div>
          <b>{count}</b>
          <small>To send</small>
        </div>
      </div>
      <div className="waFilters">
        <input
          aria-label="Search WhatsApp drafts"
          type="search"
          value={q}
          onChange={(e) => search(e.target.value)}
          placeholder="Search by name, class or event"
        />
        <select
          aria-label="Message category"
          value={kind}
          onChange={(e) => choose(e.target.value)}
        >
          {["All messages", "Welcome", "Contest"].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select
          value={filter}
          aria-label="Draft status"
          onChange={(e) => select(e.target.value)}
        >
          {["To send", "Closed"].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      {current ? (
        <div className="waGrid">
          <Card title={"Recipients · " + rows.length}>
            <div className="waList">
              {rows.map((x, i) => (
                <button
                  className="waPick"
                  key={x.id}
                  aria-pressed={x.id === current.id}
                  onClick={() => {
                    focus(x.id);
                    if (window.innerWidth < 801)
                      document
                        .querySelector(".waDetail")
                        ?.scrollIntoView({ block: "start" });
                  }}
                >
                  <Avatar name={x.name} i={i} />
                  <div>
                    <b>{x.name}</b>
                    <small>
                      {x.role} · {x.group}
                    </small>
                    <small>
                      {x.kind} ·{" "}
                      {x.held && pending(x) ? "Quiet hours" : x.status}
                    </small>
                  </div>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          </Card>
          <div className="waDetail">
            <Card title="Message preview">
              <div className="stack">
                <div className="row">
                  <Avatar name={current.name} />
                  <div>
                    <strong>{current.name}</strong>
                    <small>
                      {current.role} · {current.group} · Mobile ending{" "}
                      {current.ending}
                    </small>
                  </div>
                </div>
                <div className="waBubble">
                  <strong>
                    {current.kind === "Welcome" ? (
                      <PartyPopper size={18} />
                    ) : (
                      <BellRing size={18} />
                    )}
                    {current.kind === "Welcome"
                      ? "Welcome"
                      : "Contest reminder"}
                  </strong>
                  <p>{current.text}</p>
                </div>
                <small>
                  {current.kind === "Contest"
                    ? "Contest starts"
                    : "Welcome draft expires"}{" "}
                  {when(current.until, true)} IST
                </small>
                {current.held && pending(current) && (
                  <p className="notice">
                    Quiet hours are active. Check back before this draft
                    expires.
                  </p>
                )}
                {pending(current) ? (
                  <>
                    <div className="waActions">
                      <button
                        className="primary"
                        disabled={busy || current.held}
                        onClick={() => request("open", current)}
                      >
                        <MessageCircle size={17} />
                        {d.demo
                          ? "Simulate opening"
                          : current.status === "Opened"
                            ? "Reopen WhatsApp"
                            : "Open WhatsApp"}
                        <ArrowUpRight size={16} />
                      </button>
                      <button
                        className="linebtn"
                        disabled={busy || current.status !== "Opened"}
                        onClick={() => request("sent", current)}
                      >
                        <Check size={17} />
                        Mark sent
                      </button>
                    </div>
                    <div className="between">
                      <button
                        className="text"
                        disabled={busy}
                        onClick={() => request("skip", current)}
                      >
                        Skip this draft
                      </button>
                      <button
                        className="text"
                        disabled={busy}
                        onClick={() => request("stop", current)}
                      >
                        Record opt-out
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="between">
                    <strong>{current.status} · Recorded manually</strong>
                    <button
                      className="text"
                      disabled={busy}
                      onClick={() => request("stop", current)}
                    >
                      Record opt-out
                    </button>
                  </div>
                )}
                <small>
                  Check the signed-in WhatsApp account and recipient before
                  sending. SkillTrail cannot confirm delivery.
                </small>
              </div>
            </Card>
          </div>
        </div>
      ) : (
        !error && (
          <Card title={busy ? "Checking drafts…" : "No matching drafts"}>
            <p>
              Welcome drafts appear for 24 hours after a learner activates their
              account and opts in. Contest drafts appear in the 30 minutes
              before the start and expire when the event begins.
            </p>
          </Card>
        )
      )}
      <div className="waHint">
        <ShieldCheck size={20} />
        <p>
          Only the original administrator can review live drafts. Recipients can
          opt out under Settings. No Google password, student password,
          invitation code or email verification code is included.
        </p>
      </div>
    </>
  );
}
