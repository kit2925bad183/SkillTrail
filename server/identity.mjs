import { consent, whatsappAllowed, welcomeMessage } from "./whatsapp.mjs";
import { collegeName, phone, learners } from "./kit.mjs";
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
import ssr from "../vendor/ssr.cjs";
import { readVerificationLink } from "../utils/supabase/verification.mjs";
import {
  challengeId,
  emailDestination,
  takeReturnProof,
} from "./email-return.mjs";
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
  known,
) {
  let identifier = flow + ":" + address + ":" + context;
  for (const [k, v] of codes) if (v.until <= Date.now()) codes.delete(k);
  for (const [k, v] of last) if (v + 60000 <= Date.now()) last.delete(k);
  const db = config?.db;
  const index = db ? challengeId(identifier) : hash(identifier);
  const codeKey = "challenge-" + index;
  const saved = db ? await db.get(codeKey) : null;
  if (mode === "send") {
    if (db)
      assert(
        !saved || Date.now() - saved.value.at >= 59000,
        "Wait a minute before requesting another code.",
      );
    assert(
      Date.now() - (last.get(address) || 0) > 59000,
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
          ". It expires in ten minutes. Do not share this code. If you did not request it, ignore this message.",
      });
      assert(
        info.accepted?.length,
        "Your email provider could not accept this request.",
      );
      codes.set(identifier, {
        digest: hash(token),
        until: Date.now() + 600000,
        tries: 0,
      });
    } else {
      const { nonce, redirectTo } = db ? emailDestination(index) : {};
      let type = flow === "reset" ? "recovery" : known ? "email" : "invite";
      let result;
      if (type === "invite") {
        result = await ssr.sendInvite(config.url, address, redirectTo);
        if (alreadyRegistered(result.error)) type = "email";
      }
      if (type === "email")
        result = await client.auth.signInWithOtp({
          email: address,
          options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
        });
      if (type === "recovery")
        result = await client.auth.resetPasswordForEmail(address, {
          redirectTo,
        });
      if (result.error) assert(false, emailFailure(result.error));
      const row = {
        type,
        nonce,
        invitedId: type === "invite" ? result.data?.user?.id : undefined,
        tries: 0,
        at: Date.now(),
        until: Date.now() + 600000,
      };
      if (db) await db.save(codeKey, row, saved?.revision || 0);
      else codes.set(identifier, row);
    }
    return;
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
    pending && pending.until > Date.now() && pending.tries < 5,
    "Select Send email code and use the latest message within 10 minutes.",
  );
  const value = typeof pin === "string" ? pin.trim() : "";
  const link = readVerificationLink(value, config.url);
  assert(
    /^[0-9]{4,10}$/.test(value) || (link && link.type === pending.type),
    "Use the code or original verification link from your latest SkillTrail request.",
  );
  pending.tries++;
  if (db) await db.save(codeKey, pending, saved.revision);
  let result;
  if (pending.handoff) {
    const proof = takeReturnProof(pending, codeKey, value);
    result = proof.code
      ? await client.auth.exchangeCodeForSession(proof.code)
      : await client.auth.setSession(proof);
  } else {
    result = await client.auth.verifyOtp(
      link
        ? { token_hash: link.tokenHash, type: pending.type }
        : { email: address, token: value, type: pending.type },
    );
  }
  const { data, error } = result;
  assert(
    !error &&
      data?.user?.email === address &&
      data.user.email_confirmed_at &&
      (!pending.invitedId || data.user.id === pending.invitedId),
    pending.handoff
      ? "Could not verify this email. Enter the number in the original browser, or request a fresh email if it has expired."
      : "The code or link is invalid, expired or already used. Check your latest email.",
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
    if (reset && !account) return { sent: true };
    await challenge(
      !auth,
      client,
      address,
      op,
      "send",
      "",
      context,
      auth,
      !!account,
    );
    return { sent: true };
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
    m.account = account.id;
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
