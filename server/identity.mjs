import { consent, whatsappAllowed, welcomeMessage } from "./whatsapp.mjs";
import { collegeName, phone, learners, watchStandings } from "./kit.mjs";
import { randomInt, timingSafeEqual, scrypt } from "node:crypto";
import { promisify } from "node:util";
import {
  assert,
  email,
  id,
  key,
  hash,
  text,
  member,
  invite,
  addNotice,
  audit,
  fresh,
} from "./campus.mjs";
import { channels } from "./notifications.mjs";
import { deliverCode } from "./code-mail.mjs";
import ssr from "../vendor/ssr.cjs";
import {
  codeLifetimeMs,
  resendDelayMs,
  readEmailCode,
} from "../utils/supabase/verification.mjs";
import { challengeId } from "./email-return.mjs";
export const derive = async (p, s = key()) =>
  s +
  ":" +
  (
    await promisify(scrypt)(p, s, 64, {
      N: 32768,
      r: 8,
      p: 3,
      maxmem: 67108864,
    })
  ).toString("hex");
export async function valid(account, p) {
  const parts = account?.password?.split(":");
  const test = await derive(p, parts?.[0] || key());
  return (
    !!parts && timingSafeEqual(Buffer.from(test), Buffer.from(account.password))
  );
}
const codes = new Map(),
  last = new Map();
export const cloud = ssr;
function findInvite(state, address, raw, role) {
  if (raw) {
    const [cid, mid, secret] = text(raw, 180).split(".");
    const d = state.campuses.find((x) => x.id === cid),
      m = d && member(d, mid);
    if (m && m.inviteHash === hash(secret)) return { d, m };
    return {};
  }
  for (const d of state.campuses) {
    const m = d.members.find(
      (x) =>
        x.email === address &&
        (!role || x.role === role) &&
        x.active &&
        !x.account &&
        x.inviteHash &&
        x.expiry > Date.now(),
    );
    if (m) return { d, m };
  }
  return {};
}
// A pending SkillTrail member might already have verified an earlier
// Supabase invitation. Only an explicit duplicate can use the existing-user
// path. Other validation failures (including mail restrictions) must surface.
function alreadyRegistered(error) {
  return (
    ["email_exists", "user_already_exists"].includes(error?.code) ||
    (!error?.code &&
      error?.status === 422 &&
      /^A user with this email address has already been registered[.]?$/i.test(
        error.message || "",
      ))
  );
}

function emailFailure(error) {
  if (
    error.status === 429 ||
    ["over_email_send_rate_limit", "over_request_rate_limit"].includes(
      error.code,
    )
  )
    return "Too many email requests. No new email was sent. With the default Supabase sender, wait one hour from your last delivered message before requesting another.";
  if (error.code === "email_address_not_authorized")
    return "Supabase cannot send to this address with the current email settings. The administrator must configure a custom SMTP sender in Supabase Auth.";
  if (error.code === "otp_disabled" || error.code === "email_provider_disabled")
    return "Email verification is disabled. Ask the administrator to enable email sign-in in Supabase Auth.";
  return "Supabase could not send a code. Ask the administrator to check Supabase Auth logs and the email sender.";
}

async function challenge(
  local,
  client,
  address,
  flow,
  mode,
  pin,
  context,
  config,
  account,
) {
  let identifier = flow + ":" + address + ":" + context;
  for (const [k, v] of codes) if (v.until <= Date.now()) codes.delete(k);
  for (const [k, v] of last)
    if (v + resendDelayMs <= Date.now()) last.delete(k);
  const db = config?.db;
  const index = db ? challengeId(identifier) : hash(identifier);
  const codeKey = "challenge-" + index;
  const saved = db ? await db.get(codeKey) : null;
  if (mode === "send") {
    if (db)
      assert(
        !saved || Date.now() - saved.value.at >= resendDelayMs,
        "Wait a minute before requesting another code.",
      );
    assert(
      Date.now() - (last.get(address) || 0) >= resendDelayMs,
      "Wait one minute before requesting another code.",
    );
    last.set(address, Date.now());
    if (local) {
      assert(
        channels().email,
        "Email is not configured. Use your private invitation or recovery key.",
      );
      const token = String(randomInt(100000, 1000000));
      const { mailer } = (await import("../vendor/delivery.cjs")).default;
      const info = await mailer.createTransport(process.env.SMTP_URL).sendMail({
        from: process.env.MAIL_FROM,
        to: address,
        subject: "SkillTrail verification code",
        text:
          "Your SkillTrail verification code is " +
          token +
          ". It expires in four minutes. Do not share this code. If you did not request it, ignore this message.",
      });
      assert(
        info.accepted?.length,
        "Your email provider could not accept this request.",
      );
      const at = Date.now();
      codes.set(identifier, {
        digest: hash(token),
        until: at + codeLifetimeMs,
        tries: 0,
      });
      return at + codeLifetimeMs;
    } else {
      let type = flow === "reset" ? "recovery" : account ? "email" : "invite";
      if (config.directCodes) {
        assert(
          channels().email,
          "The owner must configure email delivery in Vercel before requesting codes.",
        );
        // Claim a revision before issuing anything. Two Vercel instances
        // cannot both send a code for the same pending challenge.
        const revision = saved?.revision || 0;
        const at = Date.now();
        await db.save(codeKey, { at, until: 0, tries: 5 }, revision);
        let issued = await ssr.issueEmailCode(config.url, address, type);
        if (type === "invite" && alreadyRegistered(issued.error)) {
          type = "email";
          issued = await ssr.issueEmailCode(config.url, address, type);
        }
        if (issued.error) assert(false, emailFailure(issued.error));
        const { user, code } = issued.data;
        assert(
          user?.id &&
            user.email === address &&
            (!account || user.id === account.uid),
          "Unable to confirm the email account. Contact your administrator.",
        );
        await deliverCode(address, code);
        const until = at + codeLifetimeMs;
        await db.save(
          codeKey,
          { type, invitedId: user.id, tries: 0, at, until },
          revision + 1,
        );
        return until;
      }
      // The Supabase-managed sender uses the three {{ .Token }} templates.
      let result;
      if (type === "invite") {
        result = await ssr.sendInvite(config.url, address);
        if (alreadyRegistered(result.error)) type = "email";
      }
      if (type === "email")
        result = await client.auth.signInWithOtp({
          email: address,
          options: { shouldCreateUser: false },
        });
      if (type === "recovery")
        result = await client.auth.resetPasswordForEmail(address);
      if (result.error) assert(false, emailFailure(result.error));
      const at = Date.now();
      const row = {
        type,
        invitedId: type === "invite" ? result.data?.user?.id : undefined,
        tries: 0,
        at,
        until: at + codeLifetimeMs,
      };
      if (db) await db.save(codeKey, row, saved?.revision || 0);
      else codes.set(identifier, row);
      return row.until;
    }
  }
  if (local) {
    let row = codes.get(identifier);
    assert(
      row &&
        row.until > Date.now() &&
        ++row.tries <= 5 &&
        hash(pin) === row.digest,
      "Invalid or expired email code.",
    );
    codes.delete(identifier);
    return;
  }
  const pending = db ? saved?.value : codes.get(identifier);
  assert(
    pending &&
      pending.until > Date.now() &&
      pending.at + codeLifetimeMs > Date.now() &&
      pending.tries < 5 &&
      !pending.handoff,
    "Select Send email code and enter the newest code within 4 minutes.",
  );
  const value = readEmailCode(pin);
  assert(value, "Enter only the digits from the newest verification email.");
  pending.tries++;
  if (db) await db.save(codeKey, pending, saved.revision);
  const { data, error } = await client.auth.verifyOtp({
    email: address,
    token: value,
    type: pending.type,
  });
  assert(
    !error &&
      data?.user?.email === address &&
      data.user.email_confirmed_at &&
      (!pending.invitedId || data.user.id === pending.invitedId),
    "The code is invalid, expired or already used. Check the newest email.",
  );
  if (db)
    await db.save(
      codeKey,
      { at: pending.at, until: 0, tries: 5 },
      saved.revision + 1,
    );
  codes.delete(identifier);
  return data.user;
}
export const ownerId = (state) =>
  state.owner ||
  (!state.ownerEmailHash &&
    state.campuses
      .flatMap((c) => c.members)
      .find((x) => x.role === "Administrator" && x.account)?.account);
export async function identify({
  state,
  b,
  ownerKey,
  auth,
  req,
  res,
  sessions,
}) {
  const sending = b.op === "emailCode",
    op = sending ? b.flow : b.op;
  assert(
    ["join", "setup", "reset", "login"].includes(op) &&
      (!sending || op !== "login"),
  );
  let loginName = text(b.email, 254);
  const loginFailure = "Check your username and password.";
  if (op === "login" && !loginName.includes("@")) {
    const role = b.portalRole || "Student";
    assert(learners({ role }), loginFailure);
    const match = state.campuses[0]?.members.find(
      (x) =>
        x.active &&
        x.role === role &&
        x.roll?.toUpperCase() === loginName.toUpperCase(),
    );
    if (!match?.account) {
      const correct = await valid(
        { password: match?.starterHash },
        text(b.password, 128),
      );
      assert(
        match && correct && match.inviteHash && match.expiry > Date.now(),
        loginFailure,
      );
      return { activate: true, roll: match.roll, collect: !match.email };
    }
    loginName = match.email;
  }
  const address = email(loginName),
    client = auth && ssr.createClient(req, res, auth);
  let account = state.accounts.find((a) => a.email === address);
  const owner = ownerId(state);
  const reset = op === "reset",
    setup = op === "setup",
    join = op === "join";
  if (setup) {
    assert(
      !state.campuses.length,
      "KIT is already set up. Sign in using the administrator link.",
    );
    assert(
      ownerKey === b.setupKey &&
        (!owner || owner === account?.id) &&
        (!state.ownerEmailHash || state.ownerEmailHash === hash(address)),
      "Only the installation owner can create a college from the private startup link.",
    );
    if (process.env.OWNER_EMAIL)
      assert(
        address === email(process.env.OWNER_EMAIL),
        "Use the configured owner email.",
      );
  }
  const { d, m } = join
    ? findInvite(state, address, b.invite, b.portalRole)
    : {};
  const collect = join && m && learners(m) && !m.email;
  let mobile = "";
  if (join) {
    assert(
      m &&
        (collect || m.email === address) &&
        m.active &&
        !m.account &&
        m.inviteHash &&
        m.expiry > Date.now(),
      "No matching active invitation. Ask the administrator for your personal code.",
    );
    if (collect) {
      assert(
        b.invite &&
          m.starterHash &&
          m.roll &&
          m.roll.toUpperCase() === text(b.roll, 40, false).toUpperCase(),
        "Use your register number and the private code from your teacher.",
      );
      assert(
        !account && !d.members.some((x) => x.email === address),
        "Choose your own unused email or contact your administrator.",
      );
      mobile = phone(b.phone);
      assert(mobile, "Enter your mobile number.");
      assert(
        auth || channels().email,
        "Email verification must be set up by the administrator before first sign-in.",
      );
    }
    if (b.whatsapp && !sending) {
      assert(
        whatsappAllowed(m),
        "WhatsApp updates are for learners and teachers.",
      );
      mobile = phone(b.phone);
      assert(mobile, "Enter your own WhatsApp number to opt in.");
    }
    if (m.starterHash)
      assert(
        b.starter &&
          (await valid({ password: m.starterHash }, text(b.starter, 128))),
        "Check the temporary password supplied by the administrator.",
      );
  }
  if (b.portalRole && !setup) {
    if (join)
      assert(
        m.role === b.portalRole,
        "Use the sign-in link for your assigned role.",
      );
    else if (account)
      assert(
        state.campuses[0]?.members.some(
          (x) =>
            x.active && x.account === account.id && x.role === b.portalRole,
        ),
        "This account cannot sign in here.",
      );
  }
  const context = m ? m.id + "-" + m.inviteHash : account?.id || "new-owner";
  if (sending) {
    // Keep the response shape and lifetime the same for unknown reset addresses.
    const until =
      reset && !account
        ? Date.now() + codeLifetimeMs
        : await challenge(
            !auth,
            client,
            address,
            op,
            "send",
            "",
            context,
            auth,
            account,
          );
    return {
      sent: true,
      expiresInMs: reset ? codeLifetimeMs : Math.max(0, until - Date.now()),
    };
  }
  const pass = text(b.password, 128);
  if (join && m.starterHash)
    assert(
      !(await valid({ password: m.starterHash }, pass)),
      "Your personal password must differ from the class password.",
    );
  if (!account || reset)
    assert(
      pass.length >= 10,
      "Use at least 10 characters for your personal password.",
    );
  if (auth) {
    let user;
    if (reset || !account) {
      assert(
        op !== "login" && (!reset || account),
        "Check your email and password.",
      );
      user = await challenge(
        false,
        client,
        address,
        op,
        "verify",
        b.pin,
        context,
        auth,
      );
      assert(
        !account || user.id === account.uid,
        "Your verified identity does not match.",
      );
      const updated = await client.auth.updateUser({ password: pass });
      assert(
        !updated.error,
        "Choose a new password that meets the project requirements.",
      );
    } else {
      const { data, error } = await client.auth.signInWithPassword({
        email: address,
        password: pass,
      });
      user = data.user;
      assert(
        !error && user?.id === account.uid && user.email_confirmed_at,
        "Check your email and password.",
      );
      if (join || setup) {
        const checked = await challenge(
          false,
          client,
          address,
          op,
          "verify",
          b.pin,
          context,
          auth,
        );
        assert(checked.id === account.uid);
      }
    }
    if (!account) {
      account = { id: id(), uid: user.id, email: address };
      state.accounts.push(account);
    }
  } else {
    if (
      join &&
      (collect ||
        !b.invite ||
        (m.starterHash && learners(m) && channels().email))
    )
      await challenge(true, null, address, op, "verify", b.pin, context);
    if (reset) {
      assert(account, "Check your email and recovery code.");
      if (!account.recovery || account.recovery !== hash(b.pin))
        await challenge(true, null, address, op, "verify", b.pin, context);
    }
    if (!account || reset) {
      assert(op !== "login", "Check your email and password.");
      if (!account) {
        account = { id: id(), email: address };
        state.accounts.push(account);
      }
      account.password = await derive(pass);
    } else assert(await valid(account, pass), "Check your email and password.");
  }
  if (reset) {
    codes.delete("reset:" + address + ":" + account.id);
    for (const [i, s] of sessions)
      if (s.account === account.id) sessions.delete(i);
  }
  let current,
    result = {};
  if (!auth && (!account.recovery || reset)) {
    result.recovery = key();
    account.recovery = hash(result.recovery);
  }
  if (setup) {
    state.owner = account.id;
    delete state.ownerEmailHash;
    let campus = fresh(collegeName);
    invite(campus, { name: b.name, email: address, role: "Administrator" });
    const a = campus.members[0];
    a.account = account.id;
    delete a.inviteHash;
    current = a.id;
    state.campuses.push(campus);
    audit(campus, a, "College created");
  }
  if (join) {
    codes.delete("join:" + address + ":" + context);
    if (collect) {
      m.email = address;
      m.phone = mobile;
      m.prefs.sms = !!b.sms;
      m.emailVerifiedAt = Date.now();
    }
    const finish = learners(m) ? watchStandings(d) : undefined;
    m.account = account.id;
    finish?.();
    if (b.whatsapp) {
      if (m.phone !== mobile) m.prefs.sms = false;
      m.phone = mobile;
      consent(m, true, true);
    }
    if (learners(m))
      addNotice(d, m, {
        key: "joined-" + m.id,
        kind: "Class",
        title: "Welcome to SkillTrail!",
        body: welcomeMessage(m),
        inAppOnly: true,
      });
    delete m.inviteHash;
    delete m.starterHash;
    delete m.expiry;
    current = m.id;
    audit(d, m, "Account activated");
  }
  return { account, current, result };
}
