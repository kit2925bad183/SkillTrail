import { member, quiet } from "./campus.mjs";
import { portalPath } from "./links.mjs";
import { scopes } from "./kit.mjs";
const env = process.env;
export function channels() {
  return {
    email: !!(env.SMTP_URL && env.MAIL_FROM),
    sms: !!(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM),
    push:
      env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT
        ? env.VAPID_PUBLIC_KEY || ""
        : "",
  };
}
export function claim(
  d,
  t = Date.now(),
  { contestOnly = false, limit = 200 } = {},
) {
  if (d.demo) return [];
  const jobs = [],
    config = channels();
  const notices = new Map(d.inbox.map((n) => [n.id, n]));
  for (const j of d.jobs) {
    if (contestOnly && !notices.get(j.notice)?.automatic) continue;
    if (j.status === "sending" && j.lease <= t) j.status = "queued";
    if (j.status !== "queued" || j.due > t) continue;
    const m = member(d, j.member),
      n = notices.get(j.notice),
      e = n?.event && d.events.find((x) => x.id === n.event);
    const r = e?.responses.find((x) => x.member === m?.id);
    const auto = n?.automatic;
    if (
      !m?.active ||
      !m.account ||
      !n ||
      !config[j.channel] ||
      !(
        m.prefs?.[j.channel] ||
        (auto && j.channel === "email" && m.prefs?.email !== false)
      ) ||
      (j.channel === "sms" && (!auto || !m.phone)) ||
      (n.deadline &&
        (t >= n.deadline ||
          !e ||
          e.cancelled ||
          e.draft ||
          (n.revision && e.rev !== n.revision) ||
          !d.classes.some((c) => e.audience.includes(c.id) && scopes(m, c)) ||
          (auto
            ? r?.status === "Declined" ||
              (n.deadline !== e.starts &&
                n.deadline === e.deadline &&
                r?.status === "Registered")
            : !r?.remind ||
              (n.revision
                ? r.status !== "Registered"
                : r.status !== "Interested"))))
    ) {
      j.status = "skipped";
      continue;
    }
    if (quiet(m, t)) continue;
    j.attempt++;
    j.status = "sending";
    j.lease = t + 180000;
    const inbox =
      m.role === "Student" || d.portals?.[m.role]
        ? portalPath(m.role, d.portals) + "#Inbox"
        : "";
    jobs.push({ j, m, n, inbox });
    if (jobs.length >= limit) break;
  }
  return jobs;
}
let transporter;
async function dispatch({ j, m, n, inbox }) {
  const body = n.automatic
    ? n.body
    : "You have a new " +
      n.kind.toLowerCase() +
      " update from KIT. Open your SkillTrail inbox for details.";
  if (j.channel === "sms") {
    const sid = env.TWILIO_ACCOUNT_SID;
    const response = await fetch(
      "https://api.twilio.com/2010-04-01/Accounts/" +
        encodeURIComponent(sid) +
        "/Messages.json",
      {
        method: "POST",
        headers: {
          Authorization:
            "Basic " +
            Buffer.from(sid + ":" + env.TWILIO_AUTH_TOKEN).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          From: env.TWILIO_FROM,
          To: m.phone,
          Body: "SkillTrail KIT · " + body,
        }),
        signal: AbortSignal.timeout(7500),
        redirect: "error",
      },
    );
    if (!response.ok) throw Error("SMS provider");
  } else {
    const { mailer, push } = (await import("../vendor/delivery.cjs")).default;
    if (j.channel === "email") {
      transporter ??= mailer.createTransport(env.SMTP_URL, {});
      const info = await transporter.sendMail({
        from: env.MAIL_FROM,
        to: m.email,
        subject: "SkillTrail · " + (n.automatic ? n.title : n.kind),
        text:
          inbox && env.PUBLIC_ORIGIN
            ? body +
              "\n\nOpen your " +
              m.role +
              " inbox\n" +
              env.PUBLIC_ORIGIN +
              inbox
            : body,
        messageId: "<" + j.id + "@skilltrail.local>",
      });
      if (!info.accepted?.length) throw Error("mail");
    } else {
      push.setVapidDetails(
        env.VAPID_SUBJECT,
        env.VAPID_PUBLIC_KEY,
        env.VAPID_PRIVATE_KEY,
      );
      await push.sendNotification(
        m.subscription,
        JSON.stringify({
          tag: j.notice,
          title: "SkillTrail · " + n.kind,
          inbox,
        }),
        { TTL: 1200, timeout: 7500 },
      );
    }
  }
}
export async function sendBatch(
  jobs,
  t = Date.now(),
  send = dispatch,
  stopStartingAt = Infinity,
) {
  let index = 0;
  await Promise.all(
    Array.from({ length: Math.min(8, jobs.length) }, async () => {
      while (index < jobs.length) {
        const job = jobs[index++],
          j = job.j;
        // Leave room in a serverless invocation for provider timeouts and
        // saving the receipts. Unstarted work is eligible on the next tick.
        if (Date.now() >= stopStartingAt) {
          j.status = "queued";
          j.attempt--;
          continue;
        }
        if (
          stopStartingAt !== Infinity &&
          job.n?.deadline &&
          Date.now() >= job.n.deadline
        ) {
          j.status = "skipped";
          continue;
        }
        try {
          await send(job);
          j.status = "accepted";
        } catch {
          j.status = j.attempt >= 4 ? "failed" : "queued";
          j.due = t + 60000 * 2 ** j.attempt;
        }
      }
    }),
  );
  return jobs.map(({ j }) => j);
}
export async function deliver(d, t = Date.now()) {
  await sendBatch(claim(d, t), t);
}
