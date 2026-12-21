import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Mail,
  Link2,
  Hash,
  Eye,
  EyeOff,
  LockKeyhole,
  PlayCircle,
  ArrowRight,
} from "lucide-react";
import { api, Logo, Form, Field, brand, type Obj } from "./core";
import { readVerificationLink } from "../utils/supabase/verification.mjs";
function Campus({ cfg }: { cfg: Obj }) {
  return (
    <div className="schoolBrand">
      <img className="kitBadge" src="/brand/kit.webp" alt="KIT Coimbatore" />
      <span>
        {cfg.school || "KALAIGNARKARUNANIDHI INSTITUTE OF TECHNOLOGY - CBE"}
      </span>
    </div>
  );
}
export function Start({ cfg, enter }: { cfg: Obj; enter: () => void }) {
  const [fail, set] = useState(0);
  return (
    <main className="start">
      <button
        className="launch"
        onClick={enter}
        aria-label="Open SkillTrail sign-in"
      >
        {fail ? (
          <Logo />
        ) : (
          <img
            className="animatedLockup"
            height="600"
            width="720"
            src={brand + "skilltrail-lockup.png"}
            onError={() => set(1)}
            alt="SkillTrail"
          />
        )}
        <span className="portalEnter">
          {cfg.role || "KIT"} sign-in <ArrowRight size={17} />
        </span>
      </button>
    </main>
  );
}
export function SetupGate({
  error,
  unlock,
}: {
  error: string;
  unlock: (key: string) => void;
}) {
  return (
    <main className="access">
      <section className="login">
        <Logo />
        <Campus cfg={{}} />
        <h1>Set up SkillTrail</h1>
        <p>
          College owner only. Open your hosting service’s Environment settings
          and copy the value of{" "}
          <strong style={{ overflowWrap: "anywhere" }}>
            SKILLTRAIL_SETUP_KEY
          </strong>
          .
        </p>
        <Form
          submit="Continue"
          onSave={({ key }) => {
            const value = String(key).trim();
            if (!value || value.startsWith("sb_"))
              throw Error(
                "Enter the SkillTrail setup key. Keep Supabase keys in your hosting settings.",
              );
            unlock(value);
          }}
        >
          <Field
            label="Setup key"
            name="key"
            type="password"
            autoComplete="off"
            spellCheck={false}
          />
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}
        </Form>
        <div className="centerhint">
          <a href="/student.platform">Student sign-in</a>
        </div>
      </section>
    </main>
  );
}

export function Access({
  back,
  cfg,
  done,
}: {
  back: () => void;
  cfg: Obj;
  done: (r: Obj) => void;
}) {
  const [mode, change] = useState(
      cfg.invite
        ? "Activate account"
        : cfg.setup && location.pathname === "/setup"
          ? "Set up a college"
          : "Sign in",
    ),
    [reveal, show] = useState(false),
    [msg, say] = useState(""),
    [error, warn] = useState(""),
    [wait, load] = useState(false),
    [seconds, setSeconds] = useState(0),
    [useLink, setUseLink] = useState(false),
    [mail, setMail] = useState(""),
    [initial, begin] = useState<Obj>({});
  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(
      () => setSeconds((v) => Math.max(0, v - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [seconds]);
  const learner = ["Student", "Class Rep"].includes(cfg.role);
  const signin = mode === "Sign in",
    setup = mode === "Set up a college",
    join = mode === "Activate account",
    reset = mode === "Reset password";
  function go(p: string) {
    if (p !== "Activate account") {
      begin({});
      if (!mail.includes("@")) setMail("");
    }
    change(p);
    setUseLink(false);
    show(false);
    say("");
    warn("");
  }

  const emailOn = !!(cfg.auth || cfg.channels?.email);
  const needsEmail = !!cfg.auth && !signin;
  const op = signin ? "login" : setup ? "setup" : join ? "join" : "reset";
  async function sendCode(form: HTMLFormElement) {
    if (wait || seconds) return;
    const email = form.elements.namedItem("email");
    if (email instanceof HTMLInputElement && !email.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(form));
    say("");
    warn("");
    load(true);
    try {
      await api("emailCode", {
        flow: op,
        email: fields.email,
        roll: fields.roll,
        phone: fields.phone,
        starter: fields.starter,
        invite: fields.invite,
        setupKey: cfg.setupKey,
      });
      setSeconds(60);
      const code = form.elements.namedItem("pin");
      if (code instanceof HTMLInputElement) {
        code.value = "";
        code.focus();
      }
      say(
        cfg.auth
          ? (reset
              ? "If the account exists, check your email."
              : "Check your inbox and spam.") +
              " Keep this form open. If the latest email has a Sign in button, tap it once and enter the number shown by SkillTrail here. If it contains digits, enter them directly."
          : reset
            ? "If the account exists, check your inbox and spam for the latest recovery code."
            : "Request accepted. Enter the newest numeric code from your inbox or spam within 10 minutes. Leave this page open.",
      );
    } catch (e: any) {
      warn(e.message);
    } finally {
      load(false);
    }
  }
  async function submit(v: Obj) {
    if (wait) throw Error("Wait for the email request to finish.");
    if (!signin && v.password !== v.confirm)
      throw Error("Your passwords must match.");
    if (needsEmail && useLink) {
      const link = readVerificationLink(v.pin, cfg.auth.url);
      if (!link || (link.type === "recovery") !== reset)
        throw Error(
          "Copy the original link from your latest SkillTrail email. If you received digits, choose Numeric code.",
        );
      v.pin = link.clean;
    }
    if (join && !v.invite && !v.pin)
      throw Error("Enter your private invitation or an email code.");
    if (join && v.starter && v.starter === v.password)
      throw Error(
        "Choose a personal password different from the temporary password.",
      );
    delete v.confirm;
    const reply = await api(op, { ...v, setupKey: cfg.setupKey });
    if (reply.activate) {
      begin({ ...reply, starter: v.password });
      setMail("");
      go("Activate account");
      return;
    }
    begin({});
    done(reply);
  }
  return (
    <main className="access">
      <section className="login">
        <button
          className="icon back"
          aria-label="Back"
          onClick={() => (signin ? back() : go("Sign in"))}
        >
          <ArrowLeft size={20} />
        </button>
        <Logo />
        <Campus cfg={cfg} />
        <div className="portalRole" data-role={cfg.role}>
          {cfg.role} portal
        </div>
        <h1>{mode}</h1>
        <p>
          {signin
            ? learner
              ? "Enter your register number or college email. On your first visit, use the temporary password from your teacher."
              : "Use the college email assigned to this role."
            : setup
              ? "Use your administrator email. Choose a personal SkillTrail password that differs from your Google password."
              : join
                ? initial.collect
                  ? "Add your own contact details, enter the private invitation from your teacher, verify your email and choose a new password."
                  : learner
                    ? "If your teacher registered you without an email, first sign in with your register number. Otherwise use your assigned email and choose a personal password."
                    : "Use your assigned college email. Set a personal password or use your existing one for an extra role."
                : emailOn
                  ? "Request a recovery code or enter it below."
                  : "Use your saved recovery key."}
        </p>

        <Form key={mode} submit={mode} onSave={submit}>
          {setup && (
            <>
              <Field
                label="College name"
                value={cfg.school}
                readOnly
                name="label"
                placeholder="Your institution"
              />
              <Field
                label="Administrator name"
                value="Campus Admin"
                name="name"
                autoComplete="name"
              />
            </>
          )}
          <label>
            {setup
              ? "Administrator email"
              : signin && learner
                ? "Register number or college email"
                : cfg.role === "Administrator"
                  ? "Email address"
                  : "College email"}
            <div className="withicon">
              <Mail />
              <input
                required
                type={signin && learner ? "text" : "email"}
                name="email"
                value={setup && cfg.ownerEmail ? cfg.ownerEmail : mail}
                readOnly={setup && !!cfg.ownerEmail}
                onChange={(e) => setMail(e.target.value)}
                autoComplete="username"
                placeholder={
                  signin && learner
                    ? "Register number or email"
                    : "name@college.edu"
                }
              />
            </div>
          </label>

          {join && (
            <>
              {initial.roll && (
                <Field
                  name="roll"
                  label="Register number"
                  value={initial.roll}
                  readOnly
                />
              )}
              {initial.collect && (
                <>
                  <Field
                    name="phone"
                    type="tel"
                    label="Mobile number"
                    placeholder="10 digits or country code"
                    autoComplete="tel"
                  />
                  <Field
                    name="sms"
                    type="checkbox"
                    label="Send contest reminders by SMS"
                    optional
                  />
                  {!emailOn && (
                    <p className="notice">
                      Ask your administrator to connect an email sender to
                      enable verification.
                    </p>
                  )}
                </>
              )}
              <Field
                label={
                  initial.roll
                    ? "Temporary password"
                    : "Temporary password (if assigned)"
                }
                value={initial.starter}
                optional={!initial.roll}
                type="password"
                name="starter"
                maxLength={128}
                autoComplete="off"
              />
              <Field
                label={
                  emailOn && !initial.collect
                    ? "Private invitation code (if supplied)"
                    : "Private invitation code"
                }
                name="invite"
                value={cfg.invite}
                optional={emailOn && !initial.collect}
                placeholder="From your administrator"
                autoComplete="off"
              />
            </>
          )}
          {!signin && (join || reset || needsEmail) && (
            <>
              {emailOn && (
                <button
                  type="button"
                  className="linebtn"
                  disabled={wait || seconds > 0}
                  onClick={(e) => sendCode(e.currentTarget.form!)}
                >
                  <Mail size={17} />
                  {wait
                    ? "Requesting…"
                    : seconds
                      ? "Request again in " + seconds + "s"
                      : msg
                        ? "Resend email code"
                        : "Send email code"}
                </button>
              )}
              {msg && (
                <div className="notice" role="status">
                  {msg}
                </div>
              )}
              {error && (
                <div className="alert" role="alert">
                  {error}
                </div>
              )}
              {needsEmail && (
                <div
                  className="verificationChoice"
                  role="group"
                  aria-label="Verification method"
                >
                  <button
                    type="button"
                    aria-pressed={!useLink}
                    onClick={() => setUseLink(false)}
                  >
                    <Hash size={16} aria-hidden="true" /> Numeric code
                  </button>
                  <button
                    type="button"
                    aria-pressed={useLink}
                    onClick={() => setUseLink(true)}
                  >
                    <Link2 size={16} aria-hidden="true" /> Email link
                  </button>
                </div>
              )}
              {needsEmail && useLink ? (
                <>
                  <div className="codeHelp" id="linkInstructions">
                    In your newest email, right-click or press and hold the
                    button. Choose <strong>Copy link address</strong> and paste
                    it below. Keep the link private. Opening it first can use it
                    up.
                  </div>
                  <Field
                    key="link"
                    name="pin"
                    type="password"
                    label="Private email link"
                    placeholder="Paste the unopened link here"
                    aria-describedby="linkInstructions"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={4096}
                  />
                </>
              ) : (
                (reset || emailOn) && (
                  <Field
                    key="code"
                    label={
                      emailOn
                        ? reset && !cfg.auth
                          ? "Email code or recovery key"
                          : join && !cfg.auth && !initial.collect
                            ? "Email code (or use private invitation above)"
                            : "Email verification code"
                        : "Saved recovery key"
                    }
                    name="pin"
                    inputMode={cfg.auth ? "numeric" : undefined}
                    pattern={cfg.auth ? "[0-9]{4,10}" : undefined}
                    title={
                      cfg.auth
                        ? "Enter the number shown by SkillTrail or your email"
                        : undefined
                    }
                    optional={join && !cfg.auth && !initial.collect}
                    autoComplete="one-time-code"
                  />
                )
              )}
              {needsEmail && (
                <details className="codeHelp">
                  <summary>Did the link open localhost?</summary>
                  Older links cannot be reused. Request one new email. If the
                  address still points to localhost, choose{" "}
                  <strong>Email link</strong>
                  and paste the newest unopened link. Never share the link.
                </details>
              )}
            </>
          )}
          <label>
            {signin ? "Password" : join ? "Personal password" : "New password"}
            <div className="withicon">
              <LockKeyhole />
              <input
                name="password"
                type={reveal ? "text" : "password"}
                required
                autoComplete={signin ? "current-password" : "new-password"}
                minLength={signin ? 1 : 10}
                maxLength={128}
                placeholder={
                  signin ? "Enter your password" : "At least 10 characters"
                }
              />
              <button
                type="button"
                className="icon"
                aria-label={reveal ? "Hide password" : "Show password"}
                onClick={() => show(!reveal)}
              >
                {reveal ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {!signin && (
            <Field
              name="confirm"
              label="Repeat personal password"
              type="password"
              autoComplete="new-password"
              maxLength={128}
            />
          )}
          {signin && (
            <button
              className="text forgot"
              type="button"
              onClick={() => go("Reset password")}
            >
              Forgot password?
            </button>
          )}
        </Form>
        {signin && (
          <>
            <div className="centerhint">
              First time?{" "}
              <button className="text" onClick={() => go("Activate account")}>
                Activate account
              </button>
            </div>
            {cfg.setup && (
              <button
                className="linebtn"
                onClick={() => go("Set up a college")}
              >
                Set up a college
                <ArrowRight size={17} />
              </button>
            )}
            {cfg.demo && (
              <button
                className="demo"
                disabled={wait}
                onClick={async () => {
                  load(true);
                  try {
                    done(await api("demo", { setupKey: cfg.setupKey }));
                  } catch (e: any) {
                    warn(e.message);
                  } finally {
                    load(false);
                  }
                }}
              >
                <PlayCircle size={19} />
                Explore sample campus
              </button>
            )}
            {error && <p className="alert">{error}</p>}
          </>
        )}
      </section>
    </main>
  );
}
