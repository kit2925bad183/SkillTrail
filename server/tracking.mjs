import { timingSafeEqual } from "node:crypto";
import { addNotice, hash, id } from "./campus.mjs";
import { contestAlerts } from "./kit.mjs";
import { claim, sendBatch } from "./notifications.mjs";
import { contestSources, resolveProfile } from "./platforms.mjs";
import { checkClist, clistReady, contestSnapshot } from "./contest-source.mjs";
import { snapshot } from "./snapshots.mjs";
import { mergeRounds } from "./results.mjs";
import { publicSources, saveActivity } from "./streaks.mjs";

const minute = 60000,
  healthKey = "tracking-health-v1",
  ticketKey = "tracking-ticket-v1";
const interval = {
  Codeforces: 15,
  AtCoder: 15,
  GitHub: 30,
  CodeChef: 30,
  LeetCode: 30,
};
const group = (name) => (contestSources.includes(name) ? "CLIST" : name);
const caps = { Codeforces: 2, AtCoder: 2, GitHub: 1, CLIST: 2 };
const validProfile = (a, clist) =>
  a.kind === "Account" &&
  !a.paused &&
  (publicSources.includes(a.name) ||
    (clist && contestSources.includes(a.name))) &&
  resolveProfile(a.name, a.detail)?.handle === a.detail;
function learner(d, member) {
  return d.members.find(
    (m) =>
      m.id === member &&
      m.active &&
      m.account &&
      ["Student", "Class Rep"].includes(m.role),
  );
}
function fastWindow(a, now, events, member) {
  if (!["Codeforces", "AtCoder"].includes(a.name)) return false;
  const recent = Math.max(a.sync?.lastActivityAt || 0, a.lastOpened || 0);
  return (
    (recent > now - 20 * minute && recent <= now) ||
    events.some(
      (e) =>
        e.type === "Coding contest" &&
        !e.draft &&
        !e.cancelled &&
        e.platform === a.name &&
        e.audience?.includes(member?.classId) &&
        e.starts <= now &&
        e.ends + 20 * minute >= now &&
        !e.responses?.some(
          (r) => r.member === a.member && r.status === "Declined",
        ),
    )
  );
}
function stamp(a) {
  return [
    a.member,
    a.id,
    a.name,
    a.detail,
    a.tracking?.version,
    a.historyAt,
    a.sync?.at,
  ].join("/");
}
export function recordRefresh(a, data, events = [], member) {
  if (data.contestOnly) {
    a.rounds = mergeRounds(a.rounds, data.rounds);
    a.historyAt = data.at;
    a.contestCursor = data.contestCursor;
    a.historyFailed = false;
  } else saveActivity(a, data);
  const partial = !!(
    data.historyFailed ||
    data.practiceFailed ||
    data.pageFailed
  );
  const fast = !partial && fastWindow(a, data.at, events, member);
  a.tracking = {
    version: id(),
    fast,
    attempted: data.at,
    partial,
    next:
      data.at +
      (partial ? 10 : data.historyPending ? 1 : fast ? 2 : interval[a.name]) *
        minute,
  };
}
export function plan(d, now, health = {}, clist = false) {
  let wake = now + 60 * minute;
  const sources = new Map();
  if (!d || d.demo) return { wake, groups: [] };
  const eligible = new Map(
    d.members
      .filter(
        (m) =>
          m.active && m.account && ["Student", "Class Rep"].includes(m.role),
      )
      .map((m) => [m.id, m]),
  );
  for (const a of d.items) {
    if (!eligible.has(a.member) || !validProfile(a, clist)) continue;
    const source = group(a.name);
    const last = Math.max(a.historyAt || 0, a.sync?.at || 0);
    const fast =
      !a.tracking?.partial &&
      !a.tracking?.failures &&
      fastWindow(a, now, d.events, eligible.get(a.member));
    const regular =
      a.tracking?.next ?? (last ? last + interval[a.name] * minute : a.at || 0);
    // An opened profile or an ongoing class event can shorten the wait,
    // but can never defeat provider backoff or count as participation.
    const due = fast && last ? Math.min(regular, last + 2 * minute) : regular;
    const ready = Math.max(
      due,
      source === "GitHub" ? health.githubAfter || 0 : 0,
    );
    wake = Math.min(wake, ready);
    if (ready > now) continue;
    if (!sources.has(source)) sources.set(source, []);
    sources.get(source).push({
      id: a.id,
      member: a.member,
      handle: a.detail,
      name: a.name,
      stamp: stamp(a),
      context: { index: a.historyIndex, linkedAt: a.linkedAt || a.at },
      contestCursor: a.contestCursor,
      fast,
      due,
    });
  }
  for (const e of d.events) {
    if (
      e.cancelled ||
      e.draft ||
      e.starts <= now ||
      !["Coding contest", "Hackathon", "Project competition"].includes(e.type)
    )
      continue;
    for (const time of [e.starts, e.deadline])
      if (time > now) wake = Math.min(wake, time - 30 * minute);
  }
  const automatic = new Set(
    d.inbox.filter((n) => n.automatic).map((n) => n.id),
  );
  if (
    d.jobs.some(
      (j) =>
        automatic.has(j.notice) && ["queued", "sending"].includes(j.status),
    )
  )
    wake = now;
  return {
    wake,
    groups: [...sources].map(([source, tasks]) =>
      tasks
        .sort((a, b) => a.due - b.due)
        .slice(0, tasks.some((x) => x.fast) ? 3 : caps[source]),
    ),
  };
}

export async function useTicket(db, header, now = Date.now()) {
  if (!/^SkillTrail [a-f0-9]{64}$/.test(header || "")) return false;
  const row = await db.get(ticketKey),
    value = row?.value;
  if (
    !/^[a-f0-9]{64}$/.test(value?.digest || "") ||
    !Number.isSafeInteger(value.at) ||
    now - value.at > 55000 ||
    value.at > now + 5000 ||
    !timingSafeEqual(
      Buffer.from(hash(header.slice(11))),
      Buffer.from(value.digest),
    )
  )
    return false;
  try {
    await db.save(ticketKey, { used: now }, row.revision);
    return true;
  } catch (error) {
    if (error.retryable) return false;
    throw error;
  }
}

const deployment = () =>
  "catalogue-v2/" +
  (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_URL || "local");
function checkSummary(check) {
  if (!check || check.release !== deployment()) return null;
  return { state: check.state, at: check.at };
}
async function connectionHealth(previous, now, probe) {
  // Read the shared health record even on idle campuses. A deployment
  // invalidates old results, including a cached success after key rotation.
  // Local validation costs no CLIST quota. Repeat it every minute so a
  // corrected setting is visible even without a new deployment ID.
  const cached = checkSummary(previous);
  const localIssue = cached && /^(missing|invalid)-/.test(cached.state);
  const ttl =
    cached?.state === "connected"
      ? 360
      : ["rejected", "denied"].includes(cached?.state)
        ? 60
        : 10;
  if (
    cached &&
    !localIssue &&
    cached.at <= now &&
    now - cached.at < ttl * minute
  )
    return previous;
  let state;
  try {
    state = await probe();
  } catch {
    state = "unavailable";
  }
  return { state, at: now, release: deployment() };
}

export async function trackingStatus(db, admin = false) {
  const h = (await db.get(healthKey))?.value;
  return {
    at: h?.at || 0,
    recent: !!h?.at && Date.now() - h.at < 180000,
    clist: clistReady(),
    ...(admin
      ? { lastBatch: h?.batch || null, clistCheck: checkSummary(h?.clistCheck) }
      : {}),
  };
}
async function update(db, fn) {
  for (let i = 0; ; i++) {
    const snap = await db.get("campus");
    const d = snap?.value.campuses?.[0];
    if (!d || d.demo || snap.value.campuses.length !== 1) return {};
    const before = JSON.stringify(d);
    const result = fn(d);
    const changed = before !== JSON.stringify(d);
    try {
      if (changed) await db.save("campus", snap.value, snap.revision);
      return { d, rev: snap.revision + Number(changed), result };
    } catch (e) {
      if (!e.retryable || i >= 3) throw e;
    }
  }
}
export async function runClock(
  db,
  {
    now = Date.now(),
    load = snapshot,
    contests = contestSnapshot,
    clist = clistReady(),
    probe = checkClist,
    deliver = (jobs, at) => sendBatch(jobs, at, undefined, Date.now() + 14000),
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = {},
) {
  const row = await db.get(healthKey),
    h = row?.value || {};
  // Unchanged, idle campuses need only a revision read. A new link or event
  // changes that revision and wakes the worker on the next tick.
  const checking = connectionHealth(
    h.clist === clist ? h.clistCheck : null,
    now,
    probe,
  );
  const save = async () => {
    const clistCheck = await checking;
    await db.save(
      healthKey,
      { ...h, at: now, clist, clistCheck },
      row?.revision || 0,
    );
    return checkSummary(clistCheck);
  };
  if (
    h.clist === clist &&
    h.wake > now &&
    h.rev != null &&
    (await db.revision("campus")) === h.rev
  )
    return save();

  const initial = await update(db, (d) => {
    for (const e of d.events)
      if (!e.draft && !e.cancelled) contestAlerts(d, e, now, addNotice);
    return claim(d, Math.max(now, Date.now()), {
      contestOnly: true,
      limit: 96,
    });
  });
  const jobs = initial.result || [];
  const { groups, wake } = plan(initial.d, now, h, clist);
  h.rev = initial.rev;
  h.wake = wake;
  if (!jobs.length && !groups.length) return save();

  async function refresh(tasks) {
    const results = [];
    for (const task of tasks) {
      if (results.length)
        await wait(
          task.name === "Codeforces"
            ? 2200
            : task.name === "AtCoder"
              ? 1100
              : 500,
        );
      if (task.name === "GitHub") h.githubAfter = now + 5 * minute;
      const read = contestSources.includes(task.name) ? contests : load;
      try {
        results.push({
          task,
          data: await read(
            task.name,
            task.handle,
            fetch,
            now,
            contestSources.includes(task.name) ? undefined : task.context,
            task.contestCursor,
          ),
        });
      } catch {
        results.push({ task });
      }
    }
    return results;
  }
  // Reserve delivery before network I/O. Never repeat external work when
  // merging through a concurrent campus revision change.
  const [sent, ...batches] = await Promise.all([
    jobs.length ? deliver(jobs, now) : [],
    ...groups.map(refresh),
  ]);
  const done = await update(db, (d) => {
    let updated = 0,
      failed = 0,
      partial = 0;
    for (const { task, data } of batches.flat()) {
      const a = d.items.find(
        (x) => x.id === task.id && x.member === task.member,
      );
      if (
        !a ||
        !validProfile(a, clist) ||
        stamp(a) !== task.stamp ||
        !learner(d, a.member)
      )
        continue;
      if (data) {
        recordRefresh(a, data, d.events, learner(d, a.member));
        if (a.tracking.partial) partial++;
        else updated++;
      } else {
        failed++;
        const failures = Math.min(6, (a.tracking?.failures || 0) + 1);
        a.tracking = {
          version: id(),
          attempted: now,
          failures,
          next: now + Math.min(120, 5 * 2 ** (failures - 1)) * minute,
        };
      }
    }
    for (const result of sent) {
      const job = d.jobs.find(
        (j) =>
          j.id === result.id &&
          j.lease === result.lease &&
          j.status === "sending",
      );
      if (job) Object.assign(job, result);
    }
    return {
      at: now,
      updated,
      failed,
      partial,
      accepted: sent.filter((j) => j.status === "accepted").length,
    };
  });
  // Recheck after external work, even if another request added a reminder
  // or changed a link while these requests were in flight.
  h.batch = done.result;
  h.rev = done.rev;
  h.wake = now;
  return save();
}
