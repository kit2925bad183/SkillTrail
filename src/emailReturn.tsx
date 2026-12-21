import { useEffect, useState } from "react";
import { Clock3, Copy, Check, MailCheck, MailWarning } from "lucide-react";
import { api, Logo, type Obj } from "./core";

// Parse the provider response before the student portal or any router starts.
// The email tab never signs itself in or gets a private role URL.
export function readEmailReturn() {
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.slice(1));
  const hasError = [query, fragment].some(
    (p) => p.has("error") || p.has("error_code"),
  );
  if (
    !query.has("st_return") &&
    !query.has("code") &&
    !fragment.has("access_token") &&
    !hasError
  )
    return null;
  history.replaceState({}, "", location.pathname);
  const reference = query.get("st_return");
  const code = query.get("code");
  const access = fragment.get("access_token");
  const refresh = fragment.get("refresh_token");
  if (hasError || !reference || (!code && !(access && refresh))) return {};
  return { reference, code, access, refresh };
}

export function EmailReturn({ input }: { input: Obj }) {
  const [number, setNumber] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!input.reference) {
      setError(
        "This link has expired, was already used or came from an earlier version of SkillTrail.",
      );
      return;
    }
    let active = true;
    let timer: number | undefined;
    api("emailReturn", input)
      .then((result) => {
        if (!active) return;
        if (!result.pin || !result.seconds)
          throw Error("This link has expired.");
        const deadline = Date.now() + 1000 * result.seconds;
        setNumber(result.pin);
        setSeconds(result.seconds);
        const tick = () => {
          const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
          setSeconds(left);
          if (left === 0) {
            window.clearInterval(timer);
            setNumber("");
            setError("Your code expired.");
          }
        };
        timer = window.setInterval(tick, 1000);
      })
      .catch(() => {
        if (active)
          setError("This link is incomplete, expired or already used.");
      });
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [input]);
  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }
  return (
    <main className="access">
      <section className="login emailReturn" aria-labelledby="returnTitle">
        <Logo />
        {error ? (
          <>
            <MailWarning className="returnIcon expired" aria-hidden="true" />
            <h1 id="returnTitle">Link unavailable</h1>
            <p role="alert">{error}</p>
            <div className="returnNote">
              Return to your original SkillTrail form. If a code is already
              displayed in another tab, use that code. Otherwise choose{" "}
              <strong>Send email code</strong> once and open only the newest
              email.
            </div>
          </>
        ) : number ? (
          <>
            <MailCheck className="returnIcon" aria-hidden="true" />
            <h1 id="returnTitle">Your SkillTrail code</h1>
            <p>
              Enter this number in the <strong>Numeric code</strong> field on
              the device where you requested the email.
            </p>
            <div className="numberPanel">
              <output aria-label="SkillTrail code">{number}</output>
              <span>
                <Clock3 size={16} aria-hidden="true" />
                Expires in {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, "0")}
              </span>
            </div>
            <button type="button" className="primary" onClick={copyNumber}>
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? "Code copied" : "Copy code"}
            </button>
            {copyFailed && (
              <p role="status">
                Select the number above to copy it, or type it manually.
              </p>
            )}
            <div className="returnNote">
              Finish the original form to continue. Keep this code private. If
              you did not request it, close this page.
            </div>
          </>
        ) : (
          <h1 id="returnTitle" role="status">
            Opening your email link…
          </h1>
        )}
      </section>
    </main>
  );
}
