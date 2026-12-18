// Personal WhatsApp mode. Handles an owner-reviewed draft, never a transport.
import { assert, audit, hash, id, quiet } from "./campus.mjs";
import { learners, scopes } from "./kit.mjs";

const day = 86400000;
const mobile = (number) => /^\+[1-9]\d{7,14}$/.test(number || "");
export const whatsappAllowed = (m) => learners(m) || m.role === "Teacher";
export function consent(m, enabled, joining = false, now = Date.now()) {
  m.prefs ??= {};
  if (!enabled) {
    delete m.waConsent;
    m.prefs.whatsapp = false;
    return;
  }
  assert(
    whatsappAllowed(m) && mobile(m.phone),
    "Enter your own WhatsApp mobile number and opt in.",
  );
  const recipient = hash(m.phone);
  if (m.waConsent?.recipient !== recipient) {
    m.waConsent = {
      id: id(),
      at: now,
      recipient,
      version: 1,
      welcomeUntil: joining && learners(m) ? now + day : 0,
    };
  }
  m.prefs.whatsapp = true;
}
const clock = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
  hour12: true,
});
const safe = (s) =>
  String(s)
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
    .trim();
export function welcomeMessage(m) {
  return (
    "Congratulations, " +
    safe(m.name) +
    "! 🎉 Your SkillTrail account at KIT Coimbatore is active. Open Coding profiles to link your first account, then try a quiz. Welcome to SkillTrail!"
  );
}
function contestMessage(m, e, r, t) {
  const registered = r?.status === "Registered";
  const open = t < e.deadline;
  const prompt =
    m.role === "Teacher"
      ? "Please remind your class to " +
        (open ? "register and join on time." : "join on time.")
      : registered
        ? "You’re registered. Join on time."
        : open
          ? "Register now and join on time."
          : "Registration is closed. Join if you are already registered.";
  return (
    "SkillTrail · KIT Coimbatore\n" +
    safe(e.title) +
    " starts on " +
    clock.format(e.starts) +
    " IST. " +
    prompt +
    " Open Discover in SkillTrail for details."
  );
}
function candidates(d, t) {
  const opted = d.members.filter(
    (m) =>
      whatsappAllowed(m) &&
      m.account &&
      m.active &&
      m.prefs?.whatsapp &&
      mobile(m.phone) &&
      m.waConsent?.recipient === hash(m.phone),
  );
  const classes = new Map(d.classes.map((c) => [c.id, c]));
  const log = new Map((d.waLog || []).map((entry) => [entry.id, entry]));
  const unique = new Set();
  const rows = [];
  function put(m, event, body, until, group) {
    const kind = event ? "Contest" : "Welcome";
    const ref = hash(
      event
        ? "contest:" + event.id + ":" + m.waConsent.recipient
        : "welcome:" + m.id,
    );
    if (unique.has(ref)) return;
    unique.add(ref);
    const prior = log.get(ref);
    const status = prior?.status || "Ready";
    const held = quiet(m, t);
    const tag = hash(
      [ref, m.waConsent.id, event?.rev, body, status, prior?.stamp, held].join(
        "|",
      ),
    );
    rows.push({
      id: ref,
      tag,
      kind,
      member: m.id,
      name: m.name,
      role: m.role,
      group,
      ending: m.phone.slice(-4),
      subject: event ? safe(event.title) : "Account activated",
      until,
      status,
      held,
      text:
        body +
        "\nTo stop WhatsApp updates, turn them off in SkillTrail Settings.",
    });
  }
  const events = d.events.filter(
    (e) =>
      !e.cancelled &&
      !e.draft &&
      ["Coding contest", "Hackathon", "Project competition"].includes(e.type) &&
      e.starts > t &&
      e.starts - t <= 1800000,
  );
  for (const e of events) {
    const response = new Map(e.responses.map((r) => [r.member, r]));
    for (const m of opted) {
      const r = response.get(m.id);
      if (r?.status === "Declined") continue;
      const groups = e.audience
        .map((k) => classes.get(k))
        .filter((c) => scopes(m, c));
      if (groups.length)
        put(
          m,
          e,
          contestMessage(m, e, r, t),
          e.starts,
          groups.map((c) => c.name).join(", "),
        );
    }
  }
  for (const m of opted) {
    if (learners(m) && m.waConsent.welcomeUntil > t)
      put(
        m,
        null,
        welcomeMessage(m),
        m.waConsent.welcomeUntil,
        classes.get(m.classId)?.name || "",
      );
  }
  return { rows: rows.sort((a, b) => a.until - b.until), opted: opted.length };
}
export function draftCount(d) {
  return candidates(d, Date.now()).rows.filter(
    (x) => x.status === "Ready" || x.status === "Opened",
  ).length;
}
// Rebuild and validate the exact message just before opening it. No arbitrary
// recipient, message or external URL is accepted from the client.
export function whatsapp(d, actor, originalOwner, b, t = Date.now()) {
  assert(
    actor?.active &&
      actor.role === "Administrator" &&
      (d.demo || (originalOwner && actor.account === originalOwner)),
    "Only the original administrator can access WhatsApp drafts.",
  );
  const batch = candidates(d, t);
  if (b.action === "list") return batch;
  const row = batch.rows.find((x) => x.id === b.id);
  assert(
    row && row.tag === b.tag,
    "This draft changed or expired. Refresh WhatsApp drafts.",
  );
  const m = d.members.find((x) => x.id === row.member);
  const mark = b.action;
  assert(["open", "sent", "skip", "stop"].includes(mark));
  let url;
  if (mark === "stop") {
    for (const x of d.members)
      if (x.phone === m.phone && x.prefs?.whatsapp) consent(x, false);
    audit(d, actor, "WhatsApp consent withdrawn", m.id);
  } else {
    assert(
      row.status === "Ready" || row.status === "Opened",
      "This draft is already closed.",
    );
    if (mark === "open") {
      assert(!row.held, "The recipient’s quiet hours are active.");
      if (!d.demo)
        url =
          "https://wa.me/" +
          m.phone.slice(1) +
          "?text=" +
          encodeURIComponent(row.text);
    }
    if (mark === "sent")
      assert(
        row.status === "Opened",
        "Review the draft in WhatsApp before marking it sent.",
      );
    const status =
      mark === "open" ? "Opened" : mark === "sent" ? "Marked sent" : "Skipped";
    d.waLog = (d.waLog || []).filter(
      (x) => x.id !== row.id && x.until > t - day,
    );
    d.waLog.push({
      id: row.id,
      member: m.id,
      status,
      stamp: id(),
      until: row.until,
    });
    audit(d, actor, "WhatsApp · " + row.kind + " · " + status, m.id);
  }
  return { ...candidates(d, t), url };
}
