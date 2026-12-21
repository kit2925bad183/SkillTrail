import { MailWarning } from "lucide-react";
import { Logo } from "./core";

// Discard old email responses before the portal or router reads any credentials.
// A link must never grant a session or be submitted as a code.
export function readEmailReturn() {
  const query = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.slice(1));
  const legacy = [query, fragment].some((p) =>
    [
      "st_return",
      "code",
      "access_token",
      "refresh_token",
      "error",
      "error_code",
    ].some((key) => p.has(key)),
  );
  if (legacy) history.replaceState({}, "", location.pathname);
  return legacy;
}

export function EmailReturn() {
  return (
    <main className="access">
      <section className="login emailReturn" aria-labelledby="returnTitle">
        <Logo />
        <MailWarning className="returnIcon expired" aria-hidden="true" />
        <h1 id="returnTitle">Use your email code</h1>
        <p>
          SkillTrail now uses numeric codes. This sign-in link cannot complete
          verification.
        </p>
        <div className="returnNote">
          Go back to your original form and select{" "}
          <strong>Send email code</strong>. Enter the digits from the newest
          email and submit within 4 minutes. If you only receive a button,
          contact your college administrator.
        </div>
      </section>
    </main>
  );
}
