import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Mail,
  Clock3,
  Eye,
  EyeOff,
  LockKeyhole,
  PlayCircle,
  ArrowRight,
  CircleCheck,
  WifiOff,
} from "lucide-react";
import { prepareSetup, renderHost } from "./boot";
import { api, Logo, Form, Field, brand, type Obj } from "./core";
import { InstallButton } from "./install";
import { EmailSetup } from "./emailSetup";
import {
  codeLifetimeMs,
  resendDelayMs,
  codePattern,
  readEmailCode,
  codeSecondsLeft,
} from "../utils/supabase/verification.mjs";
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
// The light follows the illustrated path in the same coordinate system as
// the artwork. The animation is decorative and never gates entry.
function CampusScene() {
  return (
    <div className="campusScene" aria-hidden="true">
      <svg viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice">
        <image href={brand + "campus-flight.webp"} width="1672" height="941" />
        <path
          className="lightFlight"
          d="M1350 852 C1595 760 1352 762 1117 728 S1238 633 1221 579 S913 523 939 465 C956 414 1090 401 1128 367 L1210 284 1405 161"
          fill="none"
          stroke="#fffbe6"
          strokeWidth="4"
          strokeLinecap="round"
          pathLength="1"
        />
      </svg>
    </div>
  );
}
// Keep the decorative campus separate from the form and its focus order.
function ClayCampus() {
  return (
    <div className="clayCampus" aria-hidden="true">
      <svg viewBox="0 0 100 800" preserveAspectRatio="none">
        <path
          fill="#c8f2ea"
          d="M0 0H94C105 236 5 258 38 477C52 580 104 673 60 800H0Z"
        />
        <path
          fill="var(--paper)"
          d="M0 0H81C100 184 0 294 30 477C48 590 83 692 54 800H0Z"
        />
      </svg>
    </div>
  );
}
const introductions: Record<string, string> = {
  Student: "Practise coding, find your next contest and follow your progress.",
  "Class Rep": "Check in on your class and keep your own practice going.",
  Teacher: "Plan lessons, follow your classes and guide your students.",
  HoD: "Follow your department’s progress across classes and contests.",
  Dean: "Compare departments and review learning across campus.",
  Principal: "Explore participation and achievement across the college.",
  Administrator: "Manage campus access, classes and student activity.",
};
export function Start({
  cfg,
  enter,
  loading,
}: {
  cfg: Obj;
  enter: () => void;
  loading: boolean;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(() => setSlow(true), 2200);
    return () => clearTimeout(timer);
  }, [loading]);
  return (
    <main className="start">
      <CampusScene />
      <div className="gatewayHead">
        <Campus cfg={cfg} />
        <InstallButton />
      </div>
      <div className="invitation">
        <button
          className={loading ? "launch connecting" : "launch"}
          onClick={enter}
          disabled={loading}
          aria-label={
            loading ? "Connecting to SkillTrail" : "Open SkillTrail sign-in"
          }
          aria-describedby="portalIntro"
        >
          <Logo />
          <span className="portalIntro" id="portalIntro">
            {introductions[cfg.role] ||
              "Coding, learning and campus events at KIT Coimbatore."}
          </span>
          <span className="portalEnter" role="status">
            {loading ? (
              <>
                <span className="startSpinner" aria-hidden="true" />
                {slow
                  ? "Starting the server. This can take a minute."
                  : "Connecting…"}
              </>
            ) : (
              <>
                {cfg.role || "KIT"} sign-in <ArrowRight size={17} />
              </>
            )}
          </span>
        </button>
      </div>
    </main>
  );
}
export function SetupGate({
  error,
  unlock,
  busy,
}: {
  error: string;
  unlock: (key: string) => void;
  busy: boolean;
}) {
  const [attempt, retry] = useState(0);
  const [status, show] = useState<
    "connecting" | "starting" | "ready" | "failed"
  >(renderHost ? "connecting" : "ready");
  useEffect(() => {
    if (!renderHost || busy) return;
    const request = new AbortController();
    show("connecting");
    const slow = window.setTimeout(() => show("starting"), 2400);
    void prepareSetup(request.signal).then((ok) => {
      clearTimeout(slow);
      if (!request.signal.aborted) show(ok ? "ready" : "failed");
    });
    return () => {
      clearTimeout(slow);
      request.abort();
    };
  }, [busy, attempt]);
  const ready = status === "ready" && !busy;
  return (
    <main className="access">
      <ClayCampus />
      <section className="login">
        <Logo />
        <Campus cfg={{}} />
        <h1>Set up SkillTrail</h1>
        <p>
          College owner only. In your hosting service’s Environment settings,
          copy the value of{" "}
          <strong style={{ overflowWrap: "anywhere" }}>
            SKILLTRAIL_SETUP_KEY
          </strong>
          .
        </p>
        {renderHost && (
          <div
            className={"setupStatus " + (busy ? "checking" : status)}
            role="status"
          >
            {busy ? (
              <>
                <span className="startSpinner" /> Checking your setup key…
              </>
            ) : status === "ready" ? (
              <>
                <CircleCheck size={18} /> Server ready
              </>
            ) : status === "failed" ? (
              <>
                <WifiOff size={18} />
                <span>
                  Unable to connect. Check your internet connection and try
                  again.
                </span>
                <button type="button" onClick={() => retry((n) => n + 1)}>
                  Retry connection
                </button>
              </>
            ) : (
              <>
                <span className="startSpinner" />
                {status === "starting"
                  ? "Server starting. You can enter your key while you wait."
                  : "Connecting to SkillTrail…"}
              </>
            )}
          </div>
        )}
        <Form
          submit={busy ? "Checking…" : "Continue"}
          blocked={!ready}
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
            readOnly={busy}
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
    [deadline, setDeadline] = useState(0),
    [mail, setMail] = useState(""),
    [initial, begin] = useState<Obj>({});
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const left = codeSecondsLeft(deadline);
      setSeconds(left);
      if (left === 0) window.clearInterval(timer);
    };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);
  const resendSeconds = seconds - (codeLifetimeMs - resendDelayMs) / 1000;
  const resendLocked = resendSeconds > 0;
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
    setDeadline(0);
    setSeconds(0);
    show(false);
    say("");
    warn("");
  }

  const emailOn = !!(cfg.auth || cfg.channels?.email);
  const needsEmail = !!cfg.auth && !signin;
  const op = signin ? "login" : setup ? "setup" : join ? "join" : "reset";
  async function sendCode(form: HTMLFormElement) {
    if (wait || resendLocked) return;
    const email = form.elements.namedItem("email");
    if (email instanceof HTMLInputElement && !email.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(form));
    warn("");
    load(true);
    try {
      const result = await api("emailCode", {
        flow: op,
        email: fields.email,
        roll: fields.roll,
        phone: fields.phone,
        starter: fields.starter,
        invite: fields.invite,
        setupKey: cfg.setupKey,
      });
      const expiresAt =
        Date.now() +
        Math.min(codeLifetimeMs, result.expiresInMs ?? codeLifetimeMs);
      setDeadline(expiresAt);
      setSeconds(codeSecondsLeft(expiresAt));
      const code = form.elements.namedItem("pin");
      if (code instanceof HTMLInputElement) {
        code.value = "";
        code.focus();
      }
      say(
        reset
          ? "If this account exists, check your inbox and spam for the latest code."
          : "Check your inbox and spam. Enter the digits from the newest email here.",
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
    if (needsEmail) {
      if (deadline && Date.now() >= deadline)
        throw Error("This code expired. Request a new email code.");
      v.pin = readEmailCode(v.pin);
      if (!v.pin) throw Error("Enter only the digits from the newest email.");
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
      <ClayCampus />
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
              ? "First visit? Use your register number and the temporary password from your teacher."
              : "Use your college email. If you have an invitation, choose Activate account below."
            : setup
              ? "Use your administrator email. Choose a personal SkillTrail password that differs from your Google password."
              : join
                ? initial.collect
                  ? "Add your own contact details, enter the private invitation from your teacher, verify your email and choose a new password."
                  : learner
                    ? "If your teacher registered you without an email, first sign in with your register number. Otherwise use your assigned email and choose a personal password."
                    : "Use your assigned college email. Set a personal password or use your existing one for an extra role."
                : needsEmail
                  ? "Verify your email and choose a new password."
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
                onChange={(e) => {
                  setMail(e.target.value);
                  if (deadline) {
                    setDeadline(0);
                    setSeconds(0);
                    say("");
                    warn("");
                    const code = e.target.form?.elements.namedItem("pin");
                    if (code instanceof HTMLInputElement) code.value = "";
                  }
                }}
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
                  disabled={wait || resendLocked}
                  onClick={(e) => sendCode(e.currentTarget.form!)}
                >
                  <Mail size={17} />
                  {wait
                    ? "Requesting…"
                    : deadline
                      ? resendLocked
                        ? "Resend in " + resendSeconds + "s"
                        : "Resend email code"
                      : "Send email code"}
                </button>
              )}
              {msg && (
                <div
                  className={"otpStatus" + (seconds <= 30 ? " otpUrgent" : "")}
                >
                  <div role="status">
                    {seconds
                      ? msg
                      : "This code expired. Request a new email code."}
                  </div>
                  {seconds > 0 && (
                    <div
                      className="otpTime"
                      role="timer"
                      aria-label="Time left to submit the code"
                    >
                      <Clock3 size={17} aria-hidden="true" />
                      <span>Code expires in</span>
                      <strong>
                        {Math.floor(seconds / 60)}:
                        {String(seconds % 60).padStart(2, "0")}
                      </strong>
                    </div>
                  )}
                </div>
              )}
              {error && (
                <div className="alert" role="alert">
                  {error}
                </div>
              )}
              {(reset || emailOn) && (
                <Field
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
                  pattern={cfg.auth ? codePattern : undefined}
                  title={
                    cfg.auth
                      ? "Enter only the digits from your newest email"
                      : undefined
                  }
                  placeholder={
                    cfg.auth ? "Enter the code from your email" : undefined
                  }
                  optional={join && !cfg.auth && !initial.collect}
                  autoComplete="one-time-code"
                />
              )}
              {needsEmail && (
                <div className="codeHelp">
                  {deadline
                    ? "Submit the form before the timer ends. Only the latest code works."
                    : "You have 4 minutes to enter the code and submit this form."}{" "}
                  Never share your code.
                  <details className="mailGuide">
                    <summary>Missing a code or received a link?</summary>
                    <div className="mailSteps">
                      <span>
                        Check your email address and Spam. Use only the newest
                        email. Wait one minute before requesting another code.
                      </span>
                      <span>
                        If the email only says “Accept invitation” or “Sign in”,
                        leave the link unopened.{" "}
                        {cfg.directCodes
                          ? "Look for a new message titled “Your SkillTrail verification code”."
                          : "Ask the college owner to check the email templates."}
                      </span>
                      {join && (
                        <span>
                          Enter any private invitation in the invitation field
                          above. It cannot be used as your password or email
                          code.
                        </span>
                      )}
                    </div>
                  </details>
                </div>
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
        {cfg.setupKey && !cfg.directCodes && <EmailSetup url={cfg.auth?.url} />}
        {cfg.setupKey && cfg.directCodes && !cfg.channels?.email && (
          <div role="alert" className="alert">
            Add GMAIL_APP_PASSWORD in Vercel Production settings and redeploy to
            enable email codes.
          </div>
        )}
        {signin && (
          <>
            <div className="centerhint">
              Have an invitation?{" "}
              <button className="text" onClick={() => go("Activate account")}>
                Activate account
              </button>
            </div>
            <InstallButton />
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
