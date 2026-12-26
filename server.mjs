import { configureSender, defaultOwnerEmail } from "./server/sender.mjs";
import { portalPath, activationPath } from "./server/links.mjs";
import { sampleCampus } from "./server/sample.mjs";
import { unpackClass } from "./server/privacy.mjs";
import { portals, roleFor, collegeName, grants } from "./server/kit.mjs";
import { createHmac, timingSafeEqual } from "node:crypto";
import { detachAccount, flushCleanup } from "./server/removal.mjs";
import { identify, cloud, valid, derive, ownerId } from "./server/identity.mjs";
import { createServer } from "node:http";
import { readFileSync, existsSync, createReadStream } from "node:fs";
import { dirname, join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

import {
  member,
  id,
  key,
  hash,
  view,
  act,
  assert,
  tick,
  text,
  Validation,
} from "./server/campus.mjs";
import { storage } from "./server/storage.mjs";
import { hostingSettings, renderServerKey } from "./server/hosting.mjs";
import { channels, claim, sendBatch } from "./server/notifications.mjs";
const root = dirname(fileURLToPath(import.meta.url));
if (existsSync(join(root, ".env"))) process.loadEnvFile(join(root, ".env"));
const env = process.env;
if (existsSync(join(root, ".env.local")))
  process.loadEnvFile(join(root, ".env.local"));
env.OWNER_EMAIL = env.OWNER_EMAIL?.trim().toLowerCase() || defaultOwnerEmail;
const renderHost = env.RENDER === "true";
const serverless = !!env.VERCEL;
const hosted = serverless || renderHost;
const directCodes = serverless && env.SKILLTRAIL_CODE_DELIVERY !== "supabase";
if (renderHost) {
  if (serverless) throw Error("Use the Render runtime without VERCEL.");
  env.SUPABASE_SECRET_KEY = renderServerKey(env.SUPABASE_SECRET_KEY);
  const checked = hostingSettings(env);
  if (checked.invalid.length)
    throw Error(
      "Review these Render environment settings: " + checked.invalid.join(", "),
    );
  env.PUBLIC_ORIGIN = checked.origin;
}
configureSender(env, env.SKILLTRAIL_DATA || join(root, "data"));
const selected =
  env.SKILLTRAIL_DB ||
  (env.SUPABASE_URL && env.SUPABASE_SECRET_KEY ? "supabase" : "local");
if (!["supabase", "local"].includes(selected))
  throw Error("Check SKILLTRAIL_DB");
const auth =
  selected === "supabase"
    ? {
        url: (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").replace(
          /\/$/,
          "",
        ),
        key:
          env.SUPABASE_PUBLISHABLE_KEY ||
          env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      }
    : null;
if (
  auth &&
  (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(auth.url) ||
    !auth.key?.startsWith("sb_publishable_"))
)
  throw Error("Check the Supabase project URL and publishable key in .env.");

if (
  hosted &&
  (!auth ||
    !env.PUBLIC_ORIGIN ||
    !env.OWNER_EMAIL ||
    env.OWNER_EMAIL.endsWith(".invalid") ||
    !env.SKILLTRAIL_SETUP_KEY ||
    env.SKILLTRAIL_SETUP_KEY.length < 32)
)
  throw Error("Complete the hosted KIT settings first.");
const db = storage(env.SKILLTRAIL_DATA || join(root, "data"), auth);
const cleanup = (state) =>
  flushCleanup(
    state,
    db,
    auth ? (uid) => cloud.removeUser(auth.url, uid) : null,
  );
const ownerKey = hosted ? env.SKILLTRAIL_SETUP_KEY : key(),
  sessions = new Map(),
  throttle = new Map(),
  lastSync = new Map();
const blank = () => ({ accounts: [], campuses: [] });
function signed(payload) {
  return createHmac("sha256", env.SUPABASE_SECRET_KEY)
    .update("kit-session-v1:" + payload)
    .digest("base64url");
}
function restore(req) {
  const token = req.headers.cookie?.match(
    /(?:^|;\s*)skilltrail=([\w-]+)\.([\w-]+)/,
  );
  if (!token) return;
  const sign = signed(token[1]);
  if (
    token[2].length !== sign.length ||
    !timingSafeEqual(Buffer.from(token[2]), Buffer.from(sign))
  )
    return;
  return JSON.parse(Buffer.from(token[1], "base64url").toString());
}
const cookieId = (req) =>
  hash(req.headers.cookie?.match(/(?:^|;\s*)skilltrail=([\w-]+)/)?.[1] || "");
let queue = Promise.resolve();
function atomic(fn) {
  let job = queue.then(fn);
  queue = job.catch(() => {});
  return job;
}
const fmt = (campuses, s) =>
  campuses.flatMap((d) =>
    d.members
      .filter(
        (m) => (s.demo ? !!m.account : m.account === s.account) && m.active,
      )
      .map((x) => ({
        id: x.id,
        role: x.role,
        name: x.name,
        college: d.label,
        label:
          d.classes.find((c) => c.id === x.classId)?.name ||
          x.departments.join(", "),
      })),
  );
const demoAllowed = !hosted && env.DISABLE_DEMO !== "yes";
function roleLinks(d, m, originalOwner) {
  return originalOwner &&
    m.account === originalOwner &&
    m.role === "Administrator" &&
    !d.demo
    ? portals(d)
    : undefined;
}
function scope(state, s) {
  const d = state.campuses.find((d) => member(d, s.member)),
    m = d && member(d, s.member);
  assert(
    m?.active && (s.demo || m.account === s.account),
    "Your access has changed. Please contact your administrator.",
  );

  return { d, m };
}
import { kitDay, publicSources } from "./server/streaks.mjs";
import {
  recordRefresh,
  useTicket,
  runClock,
  trackingStatus,
} from "./server/tracking.mjs";
import { clistReady } from "./server/contest-source.mjs";
import { snapshot } from "./server/snapshots.mjs";
import { contestSchedule } from "./server/schedule.mjs";
async function handle(req, res, b, refreshed) {
  const now = Date.now();
  const cookie = cookieId(req);
  let s = hosted
    ? restore(req)
    : sessions.get(cookie) || db.sessions?.get(cookie);
  function forget() {
    sessions.delete(cookie);
    db.sessions?.delete(cookie);
  }
  function remember(token) {
    forget();
    if (!hosted)
      (s.demo || !db.sessions ? sessions : db.sessions).set(hash(token), s);
    setCookie(res, token, s);
  }
  if (s?.expires < now) {
    forget();
    s = null;
  }
  function logout() {
    forget();
    res.appendHeader(
      "Set-Cookie",
      "skilltrail=; HttpOnly; SameSite=Strict; Max-Age=0; Path=/",
    );
  }
  const op = b.op;
  assert(op !== "whatsapp", "This channel is disabled.");
  delete b.whatsapp;
  if (op === "logout" && b.actor && s && s.member !== b.actor)
    return { expired: true };
  const owner = b.setupKey === ownerKey;
  if (op === "config") {
    if (b.setupKey)
      assert(
        owner,
        "Invalid setup key. Check SKILLTRAIL_SETUP_KEY in your hosting settings or reopen the local owner link.",
      );
    // Resume through the ordinary load path so refresh, revocation, role and
    // membership checks still run. Never trust a role supplied by the client.
    if (
      b.resume === true &&
      s &&
      !s.demo &&
      (owner
        ? s.role === "Administrator"
        : s.role === "Student"
          ? !b.portal
          : s.portalDigest && s.portalDigest === hash(b.portal || ""))
    ) {
      const { data } = await handle(req, res, {
        op: "load",
        portal: b.portal,
        setupKey: b.setupKey,
      });
      if (data)
        return {
          auth,
          directCodes,
          role: data.me.role,
          school: collegeName,
          setup: false,
          demo: false,
          signedIn: true,
          channels: channels(),
          data,
        };
      s = null;
    }
    // A public, signed-out student visit needs no campus record.
    const d =
      owner || b.portal
        ? (await db.get("campus"))?.value.campuses[0]
        : undefined;
    if (b.portal && !d)
      throw new Validation(
        "The institution is not set up yet. Contact the administrator.",
      );
    const role = owner
      ? "Administrator"
      : b.portal && d
        ? roleFor(d, b.portal)
        : "Student";
    return {
      auth,
      directCodes,
      role,
      school: collegeName,
      setup: owner && !d,
      ownerEmail: owner && !d ? env.OWNER_EMAIL : undefined,
      demo: owner && demoAllowed,
      signedIn: !!s && (s.demo ? owner : s.role === role),
      channels: channels(),
    };
  }
  if (op === "logout") {
    if (auth && s && !s.demo)
      await cloud
        .createClient(req, res, auth)
        .auth.signOut({ scope: "local" })
        .catch(() => {});
    logout();
    return {};
  }
  if (
    [
      "login",
      "setup",
      "reset",
      "join",
      "demo",
      "emailCode",
      "changePassword",
    ].includes(op)
  ) {
    const client =
      req.socket.remoteAddress +
      "|" +
      (op === "demo"
        ? "sample"
        : String(b.email || "")
            .trim()
            .toLowerCase()
            .slice(0, 254));
    const attempts = (throttle.get(client) || []).filter(
      (t) => t > now - 60000,
    );
    assert(attempts.length < 40, "Please wait one minute and retry.");
    attempts.push(now);
    throttle.set(client, attempts);
  }
  if (op === "demo") {
    assert(owner && demoAllowed);
    const d = sampleCampus(),
      token = key();
    s = {
      demo: true,
      member: d.members[0].id,
      state: { campuses: [d] },
      expires: now + 7200000,
      files: new Map(),
    };
    remember(token);
    return { data: { ...view(d, d.members[0]), choices: fmt([d], s) } };
  }
  const login = ["login", "setup", "reset", "join", "emailCode"].includes(op);
  if (auth && s && !s.demo && !login) {
    if (!(await cloud.refresh(req, res, auth, s.uid))) {
      logout();
      return { expired: true };
    }
  }
  if (!s && !login) return { expired: true };
  if (!login && b.actor && b.actor !== s.member) return { expired: true };
  // Skip fetching the campus record on unchanged background polls.
  if (
    op === "load" &&
    !s.demo &&
    b.actor === s.member &&
    (s.role === "Student"
      ? !b.portal
      : s.portalDigest && s.portalDigest === hash(b.portal || "")) &&
    Number.isSafeInteger(b.rev) &&
    b.rev > 0
  ) {
    if ((await db.revision("campus")) === b.rev) return { unchanged: true };
  }
  let snap = login || !s?.demo ? await db.get("campus") : null;
  let state =
    !login && s?.demo ? structuredClone(s.state) : snap?.value || blank();
  const persist = async () => {
    if (s?.demo && !login) s.state = state;
    else await db.save("campus", state, snap?.revision || 0);
  };
  if (!s?.demo || login)
    assert(
      state.campuses.length <= 1,
      "This KIT edition requires one college. Use a single-college backup.",
    );
  let result = {};
  if (login) {
    const campus = state.campuses[0];
    b.portalRole = owner
      ? "Administrator"
      : campus
        ? roleFor(campus, b.portal)
        : "Student";
    if (b.op === "setup" || b.flow === "setup") assert(owner);
    const migrate = campus && !campus.portals;
    if (campus) portals(campus);
    const identity = await identify({
      state,
      b,
      ownerKey,
      auth: hosted ? { ...auth, db, directCodes } : auth,
      req,
      res,
      sessions,
    });
    if (identity.activate) return identity;
    if (identity.sent) return { sent: true, expiresInMs: identity.expiresInMs };
    const { current, account } = identity;
    result = identity.result;
    const token = key();
    s = { account: account.id, uid: account.uid, expires: now + 28800000 };
    portals(state.campuses[0]);
    if (b.op === "reset") account.generation = key();
    s.generation = account.generation;
    s.role = b.portalRole;
    if (s.role !== "Student")
      s.portalDigest = hash(portals(state.campuses[0])[s.role]);
    s.member =
      current ||
      fmt(state.campuses, s).find((x) => x.role === b.portalRole)?.id;
    assert(s.member, "No active membership. Contact your administrator.");
    s.memberGeneration = member(state.campuses[0], s.member)?.sessionGeneration;
    if (op !== "login" || migrate || result.recovery) await persist();
    else if (!auth && (await db.revision("campus")) !== snap.revision) {
      // Local password verification may overlap a class update or revocation.
      snap = await db.get("campus");
      state = snap.value;
      const current = member(state.campuses[0], s.member);
      assert(
        current?.active &&
          current.account === s.account &&
          current.sessionGeneration === s.memberGeneration &&
          state.accounts.some(
            (a) => a.id === s.account && a.generation === s.generation,
          ),
        "Your access has changed. Sign in again.",
      );
    }
    remember(token);
  }
  if (!s.demo) {
    const a = state.accounts.find((a) => a.id === s.account);
    const m = state.campuses[0]?.members.find((m) => m.id === s.member);
    if (
      !a ||
      a.generation !== s.generation ||
      !m?.active ||
      m.sessionGeneration !== s.memberGeneration
    ) {
      logout();
      return { expired: true };
    }
    if (
      !login &&
      (owner ? "Administrator" : roleFor(state.campuses[0], b.portal)) !==
        s.role
    )
      return { expired: true };
    if (
      !login &&
      op === "load" &&
      b.rev !== undefined &&
      b.rev === snap.revision &&
      b.actor === s.member
    )
      return { unchanged: true };
  }
  if (op === "switch") {
    assert(
      s.demo ||
        fmt(state.campuses, s).some((x) => x.id === b.id && x.role === s.role),
    );
    assert(fmt(state.campuses, s).some((c) => c.id === b.id));
    s.member = b.id;
    if (!s.demo) {
      s.memberGeneration = member(
        state.campuses[0],
        s.member,
      )?.sessionGeneration;
      if (hosted) setCookie(res, key(), s);
    }
  }
  const { d, m } = scope(state, s);
  if (op === "trackingStatus") {
    assert(!s.demo && b.actor === m.id);
    return trackingStatus(db, m.role === "Administrator");
  }
  if (op === "contestSchedule") {
    assert(!s.demo && ["Student", "Class Rep"].includes(m.role));
    return contestSchedule();
  }
  const originalOwner = s.demo ? null : ownerId(state);
  if (op === "load" && !s.demo)
    return {
      data: {
        ...view(d, m),
        clist: !s.demo && clistReady(),
        rev: snap.revision,
        roleLinks: roleLinks(d, m, originalOwner),
        choices: fmt(state.campuses, s).filter((c) => c.role === s.role),
      },
    };
  const before = JSON.stringify(d);
  if (!login && op !== "changePassword") tick(d);
  if (op === "changePassword") {
    assert(!s.demo);
    const a = state.accounts.find((x) => x.id === s.account);
    if (!auth)
      assert(await valid(a, text(b.old, 128)), "Check the current password.");
    const next = text(b.next, 128);
    assert(next.length >= 10, "Use 10 or more characters.");
    if (auth) {
      const supa = cloud.createClient(req, res, auth);
      const current = await supa.auth.signInWithPassword({
        email: a.email,
        password: text(b.old, 128),
      });
      assert(current.data.user?.id === s.uid, "Check the current password.");
      const changed = await supa.auth.updateUser({ password: next });
      assert(
        !changed.error,
        "Could not change password. Check password requirements.",
      );
    } else a.password = await derive(next);
    a.generation = key();
    s.generation = a.generation;
    if (hosted) setCookie(res, key(), s);
    for (const [k, v] of sessions)
      if (v !== s && v.account === a.id) sessions.delete(k);
    await persist();
  } else if (op === "sync") {
    const a = d.items.find(
      (x) =>
        x.member === m.id &&
        x.id === b.id &&
        x.kind === "Account" &&
        publicSources.includes(x.name),
    );
    assert(a && !s.demo, "Use a personal account for live sync.");
    if (b.handle !== undefined)
      assert(
        a.detail === b.handle && a.name === b.name,
        "This account changed. Reopen it before refreshing.",
      );
    if (!refreshed) {
      const throttleKey = m.id + "/" + a.name;
      assert(
        !lastSync.get(throttleKey) || now - lastSync.get(throttleKey) > 30000,
        "Wait 30 seconds between refreshes.",
      );
      if (a.name === "AtCoder" || a.name === "Codeforces") {
        const sourceKey = "provider/" + a.name;
        assert(
          !lastSync.get(sourceKey) || now - lastSync.get(sourceKey) > 2100,
          "That platform is busy. Try again in a few seconds.",
        );
        lastSync.set(sourceKey, now + (a.name === "Codeforces" ? 2200 : 0));
      }
      lastSync.set(throttleKey, now);
      return {
        handle: a.detail,
        name: a.name,
        member: m.id,
        version: a.tracking?.version,
        context: { index: a.historyIndex, linkedAt: a.linkedAt || a.at },
      };
    }
    assert(
      refreshed.member === m.id &&
        refreshed.handle === a.detail &&
        refreshed.name === a.name,
      "The account changed during refresh. Try again.",
    );
    assert(
      refreshed.version === a.tracking?.version,
      "Tracking changed while refreshing. Check the latest result.",
    );
    recordRefresh(a, refreshed.activity, d.events, m);
    if (a.historyFailed || a.practiceFailed)
      result.message =
        a.name +
        " partially refreshed. " +
        (a.historyFailed ? "Contest history" : "Practice data") +
        " unavailable. Earlier results were kept.";
  } else if (op === "file") {
    const userView = view(d, m);
    assert(
      userView.events.some((e) =>
        [...e.rows, e.mine].some((r) => r?.file && r.file === b.id),
      ),
    );
    const file = s.demo
      ? s.files.get(b.id)
      : (await db.get("file-" + b.id))?.value;
    assert(file, "This file is unavailable.");
    return { file };
  } else if (!login && !["load", "switch"].includes(op)) {
    if (b.op === "prefs" && (b.push || b.email))
      assert(
        !s.demo &&
          (!b.push || channels().push) &&
          (!b.email || channels().email),
        "Connect the requested delivery provider first.",
      );
    if (op === "invite" || op === "import" || op === "renew") {
      if (op === "import" && !b.preview && !b.packed)
        assert(b.starter, "Set the temporary class password.");
      assert(grants[m.role] && (op !== "renew" || m.role === "Administrator"));

      if (op === "import" && b.packed) {
        assert(grants[m.role].includes("Student"));
        const pack = unpackClass(
          b.packed,
          b.unlock,
          d.classes.find((c) => c.id === b.classId),
        );
        b.rows = pack.rows;
        b.starterHash = pack.starterHash;
      } else if (!b.preview && b.starter) {
        const starter = text(b.starter, 128);
        assert(
          starter.length >= 10,
          "Use at least 10 characters for the temporary password.",
        );
        b.starterHash = await derive(starter);
      } else delete b.starterHash;
    }
    if (op === "invite" && b.sendEmail) {
      assert(
        !s.demo && channels().email && b.email,
        "Connect a sender and enter a recipient first.",
      );
      assert(
        /^https:\/\/[^/\s]+$/.test(env.PUBLIC_ORIGIN || ""),
        "Set an HTTPS public origin before sending direct sign-in links.",
      );
    }
    if (originalOwner && ["access", "deleteAccount"].includes(op)) {
      const target = member(d, b.id);
      assert(
        !target || target.account !== originalOwner,
        "The original owner cannot be suspended or deleted.",
      );
    }
    result = act(d, m, b);
    if (op === "studentResults") return result;
    if (op === "import" && b.preview)
      return b.packed ? { ...result, roster: b.rows } : result;
    if (result.store) {
      let { id, body } = result.store;
      if (s.demo) s.files.set(id, body);
      else await db.save("file-" + id, body);
      delete result.store;
    }
  }
  if (op === "access" && member(d, b.id))
    member(d, b.id).sessionGeneration = key();
  const removal = result.removal;
  delete result.removal;
  if (removal && !s.demo) detachAccount(state, removal, originalOwner);
  if (JSON.stringify(d) !== before) await persist();
  if (!s.demo && result.invites) {
    const keys = portals(d);
    for (const recipient of result.invites) {
      recipient.signInPath = portalPath(recipient.role, keys);
    }
  }
  if (op === "invite" && b.sendEmail) {
    const recipient = result.invites[0];
    try {
      const { mailer } = (await import("./vendor/delivery.cjs")).default;
      const url = env.PUBLIC_ORIGIN + activationPath(recipient, portals(d));
      const delivered = await mailer.createTransport(env.SMTP_URL).sendMail({
        from: env.MAIL_FROM,
        to: { address: recipient.email, name: "" },
        subject: "Your KIT SkillTrail invitation",
        text: [
          "You have been invited as " + recipient.role + " at KIT Coimbatore.",
          "Open your individual activation link within seven days.",
          url,
          "Enter this email address. If your administrator assigned a temporary password, obtain it separately. Do not forward this link. If you did not expect this invitation, ignore it.",
        ].join("\n\n"),
      });
      assert(delivered.accepted?.length);
      result.delivery = "Your email provider accepted the invitation.";
    } catch {
      result.delivery =
        "Invitation saved. Email could not be confirmed. Share the code and assigned link privately.";
    }
  }
  if (removal) {
    if (s.demo) {
      for (const file of removal.files) s.files.delete(file);
    } else {
      for (const [k, session] of sessions)
        if (removal.ids.includes(session.member)) sessions.delete(k);
      if (state.cleanup?.length) {
        await cleanup(state);
        try {
          await db.save("campus", state, snap.revision + 1);
        } catch {
          /* The committed queue retries automatically. */
        }
        if (state.cleanup.length)
          result.message +=
            ". Some files or authentication records still need cleanup. The server will retry.";
      }
    }
  }
  if (!s.demo && op === "access" && member(d, b.id)?.active === false) {
    for (const [k, session] of sessions)
      if (session.member === b.id) sessions.delete(k);
  }
  if (!s.demo && (op === "switch" || op === "changePassword"))
    db.sessions?.set(cookie, s);
  return {
    ...result,
    data: {
      ...view(d, m),
      clist: !s.demo && clistReady(),
      rev: op === "load" && !s.demo ? snap.revision : undefined,
      roleLinks: roleLinks(d, m, originalOwner),
      choices: fmt(state.campuses, s).filter(
        (c) => s.demo || c.role === s.role,
      ),
    },
  };
}
function setCookie(res, token, s) {
  if (hosted) {
    const raw = Buffer.from(JSON.stringify(s)).toString("base64url");
    token = raw + "." + signed(raw);
  }
  res.appendHeader(
    "Set-Cookie",
    "skilltrail=" +
      token +
      "; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800" +
      (env.PUBLIC_ORIGIN ? "; Secure" : ""),
  );
}
const port = Number(env.PORT || 4178);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error("Invalid PORT");
const origin = "http://127.0.0.1:" + port;
const mime = {
  ".html": "text/html; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".css": "text/css",
  ".webp": "image/webp",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".csv": "text/csv",
};
async function runApi(req, res, data) {
  if (
    data.op === "load" &&
    data.streakDay !== undefined &&
    data.streakDay !== kitDay()
  )
    delete data.rev;
  if (
    [
      "load",
      "config",
      "studentResults",
      "contestSchedule",
      "trackingStatus",
    ].includes(data.op) ||
    (!auth && data.op === "login")
  )
    return handle(req, res, data);
  let refreshed;
  // Check access again before committing a snapshot. A slow external site must
  // never hold up the write queue or update a different handle.
  if (data.op === "sync") {
    const target = await handle(req, res, data);
    if (target.expired) return target;
    refreshed = {
      ...target,
      activity: await snapshot(
        target.name,
        target.handle,
        fetch,
        Date.now(),
        target.context,
      ),
    };
  }
  // Retry only actions with no external side effects after a failed revision check.
  const retryable =
    auth &&
    [
      "sync",
      "tracking",
      "lesson",
      "practiceDay",
      "weeklyTarget",
      "classSheet",
      "saveProblem",
      "forgetProblem",
      "importProblems",
      "recordResults",
      "platformOpen",
      "study",
      "quizAnswer",
      "quizNext",
      "quizStar",
      "quizStart",
      "read",
      "item",
      "respond",
      "profile",
    ].includes(data.op);
  for (let n = 0; ; n++) {
    try {
      return await atomic(() => handle(req, res, data, refreshed));
    } catch (error) {
      if (!retryable || n >= 3 || !error.retryable) throw error;
      await new Promise((done) =>
        setTimeout(done, Math.random() * 50 + 30 * (n + 1)),
      );
    }
  }
}
export async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; connect-src 'self' " +
      (auth?.url || "") +
      "; base-uri 'none'; form-action 'self'",
  );
  res.setHeader("Cache-Control", "no-store");
  try {
    if (
      renderHost &&
      req.url === "/healthz" &&
      ["GET", "HEAD"].includes(req.method)
    ) {
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("ok");
      return;
    }
    const allowed = hosted
      ? [env.PUBLIC_ORIGIN]
      : [
          origin,
          "http://localhost:" + port,
          ...(env.PUBLIC_ORIGIN ? [env.PUBLIC_ORIGIN] : []),
        ];
    assert(
      allowed.some((x) => new URL(x).host === req.headers.host),
      "Open the main SkillTrail domain configured by your administrator.",
    );
    const { pathname: path, searchParams } = new URL(req.url, origin);
    // Vercel may expose the rewritten entrypoint to a Node function.
    const apiRoute = path === "/api" || (serverless && path === "/api/index");
    // A private portal gets its own install identity. Only its existing role
    // link may be used for launching. Never copy the referring URL or session.
    if (
      apiRoute &&
      ["GET", "HEAD"].includes(req.method) &&
      searchParams.has("manifest")
    ) {
      const portal = searchParams.get("manifest");
      assert(searchParams.size === 1 && /^[\w-]{24}$/.test(portal));
      const d = (await db.get("campus"))?.value.campuses[0];
      assert(d);
      const role = roleFor(d, portal);
      const start = portalPath(role, d.portals);
      const base = JSON.parse(
        readFileSync(
          serverless
            ? new URL("./public/manifest.webmanifest", import.meta.url)
            : join(root, "dist", "manifest.webmanifest"),
          "utf8",
        ),
      );
      res.setHeader("Content-Type", mime[".webmanifest"]);
      res.end(
        JSON.stringify({
          ...base,
          name: "SkillTrail " + role,
          short_name: "SkillTrail " + role,
          id: start,
          start_url: start,
          scope: start,
        }),
      );
      return;
    }
    if (
      hosted &&
      apiRoute &&
      req.method === "GET" &&
      req.headers.authorization === "Bearer " + env.CRON_SECRET &&
      env.CRON_SECRET?.length >= 20
    ) {
      await scheduled();
      res.end("ok");
      return;
    }
    if (
      serverless &&
      apiRoute &&
      req.method === "POST" &&
      req.headers.authorization?.startsWith("SkillTrail ")
    ) {
      res.setHeader("Content-Type", "application/json");
      if (
        env.VERCEL_ENV !== "production" ||
        env.PUBLIC_ORIGIN !== "https://skill-trail-theta.vercel.app" ||
        !(await useTicket(db, req.headers.authorization))
      ) {
        res.statusCode = 403;
        res.end(JSON.stringify({ error: "Invalid scheduler request." }));
        return;
      }
      // Only the already-authenticated, single-use scheduler call receives
      // these two fields. Keep the existing heartbeat body unchanged.
      const check = await runClock(db);
      if (check) {
        res.setHeader("X-SkillTrail-CLIST", check.state);
        res.setHeader("X-SkillTrail-CLIST-At", String(check.at));
      }
      res.end(JSON.stringify({ skilltrailTick: true }));
      return;
    }
    if (apiRoute || serverless) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      assert(
        req.method === "POST" &&
          req.headers["x-skilltrail"] === "web" &&
          (!req.headers.origin ||
            allowed.includes(req.headers.origin) ||
            (!hosted &&
              env.DEV === "yes" &&
              req.headers.origin === "http://localhost:5173")),
      );
      if (serverless && req.body) {
        const data =
          typeof req.body === "string" ? JSON.parse(req.body) : req.body;
        res.end(JSON.stringify(await runApi(req, res, data)));
        return;
      }
      const parts = [];
      let n = 0;
      for await (const part of req) {
        n += part.length;
        assert(n < 3000000, "Upload a file under 2 MB.");
        parts.push(part);
      }
      const data = JSON.parse(Buffer.concat(parts));
      res.end(JSON.stringify(await runApi(req, res, data)));
      return;
    }
    assert(req.method === "GET" || req.method === "HEAD");
    const file = resolve(
      root,
      "dist",
      "." +
        (path === "/" ||
        path === "/setup" ||
        path === "/student.platform" ||
        /^\/s\/[a-zA-Z0-9_-]+$/.test(path)
          ? "/index.html"
          : path),
    );
    if (
      !file.startsWith(
        resolve(root, "dist") + (process.platform === "win32" ? "\\" : "/"),
      ) ||
      !mime[extname(file)] ||
      !existsSync(file)
    ) {
      res.writeHead(404).end();
      return;
    }
    if (path.startsWith("/assets/"))
      res.setHeader("Cache-Control", "public,max-age=31536000,immutable");
    if (path.startsWith("/brand/") || path.startsWith("/platforms/"))
      res.setHeader("Cache-Control", "public,max-age=86400");
    res.setHeader("Content-Type", mime[extname(file)]);
    createReadStream(file).pipe(res);
  } catch (err) {
    // Supabase SSR can set session cookies before SkillTrail checks the
    // verified address, membership and database write. Discard on failure.
    res.removeHeader("Set-Cookie");
    const safe = err instanceof Validation;
    if (!safe) console.error("Request failed:", err.name);
    res.writeHead(safe ? 400 : 500, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        error: safe
          ? err.message
          : "The server could not finish this action. Check your connection and try again.",
      }),
    );
  }
}
// Reserve jobs before delivery. Provider latency never holds the application write lock.
let running = false;
export async function scheduled() {
  if (running) return;
  running = true;
  try {
    const batch = await atomic(async () => {
      const now = Date.now();
      db.sessions?.prune();
      for (const [k, s] of sessions) if (s.expires < now) sessions.delete(k);
      for (const [k, a] of throttle)
        if (a.at(-1) < now - 60000) throttle.delete(k);
      const snap = await db.get("campus");
      if (!snap || snap.value.campuses.length !== 1) return [];
      const before = JSON.stringify(snap.value);
      const d = snap.value.campuses[0];
      await cleanup(snap.value);
      tick(d);
      const jobs = claim(d);
      if (before !== JSON.stringify(snap.value))
        await db.save("campus", snap.value, snap.revision);
      return jobs;
    });
    if (batch.length) {
      const results = new Map((await sendBatch(batch)).map((j) => [j.id, j]));
      await atomic(async () => {
        const snap = await db.get("campus");
        if (!snap) return;
        for (const j of snap.value.campuses[0].jobs) {
          const updated = results.get(j.id);
          if (updated && j.lease === updated.lease && j.status === "sending")
            Object.assign(j, updated);
        }
        await db.save("campus", snap.value, snap.revision);
      });
    }
  } finally {
    running = false;
  }
}
async function startWebService() {
  if (renderHost) {
    if (!existsSync(join(root, "dist", "index.html")))
      throw Error("Build missing. Use npm ci --include=dev && npm run build.");
    // Fail closed on a missing migration, mismatched key or unavailable database.
    // This read cannot create a campus, overwrite its records or send mail.
    try {
      await db.get("campus");
    } catch (error) {
      const status = error?.supabaseStatus;
      const reason =
        status === 401 || status === 403
          ? "Supabase denied the database read. Check the server key, matching project URL and service role permissions."
          : status === 404
            ? "Check that db/supabase.sql ran in the selected project and that its records table is available."
            : "Check db/supabase.sql, project availability, URL, and original DATA_ENCRYPTION_KEY.";
      throw Error(
        "Supabase startup check failed. " +
          (Number.isInteger(status) ? "HTTP " + status + ". " : "") +
          reason,
      );
    }
  }
  const server = createServer(handler);
  setInterval(
    () =>
      scheduled().catch(() =>
        console.error("Background processing will retry."),
      ),
    renderHost ? 60000 : 15000,
  ).unref();
  server.on("error", (e) => {
    console.error(
      "Could not start the SkillTrail server.",
      e.code,
      "Check for another copy or change PORT in .env.",
    );
    process.exitCode = 1;
  });
  server.listen(port, renderHost ? "0.0.0.0" : "127.0.0.1", () => {
    if (renderHost) {
      console.log(
        "SkillTrail is listening on port " +
          port +
          ". Open /setup on your service domain to get started.",
      );
      return;
    }
    const start = origin + "/#owner=" + ownerKey;
    console.log(
      "SkillTrail is running on this computer. Keep this window open.\nStudent and staff address  " +
        origin +
        "\nPrivate college setup address  " +
        start +
        "\nDo not share the setup address. Press Ctrl+C to stop.",
    );
    if (process.argv.includes("--open") && process.platform === "win32") {
      const launcher = spawn(
        process.env.ComSpec || "cmd.exe",
        ["/d", "/c", "start", "", start],
        { windowsHide: true, stdio: "ignore" },
      );
      launcher.on("error", () =>
        console.log("Open the private setup address above in your browser."),
      );
      launcher.unref();
    }
  });
}

if (!serverless)
  startWebService().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
