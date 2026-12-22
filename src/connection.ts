// Public, credential-free proof that the same endpoint as the sign-in form
// is responding. A gateway can return HTTP 200 with its own HTML page.
export async function waitForServer(signal: AbortSignal) {
  const until = Date.now() + 90_000;
  while (!signal.aborted && navigator.onLine !== false && Date.now() < until) {
    const probe = new AbortController();
    const cancel = () => probe.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, Math.min(10_000, until - Date.now()));
    try {
      const response = await fetch("/api", {
        method: "POST",
        signal: probe.signal,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        headers: {
          "Content-Type": "application/json",
          "X-SkillTrail": "web",
          Accept: "application/json",
        },
        body: JSON.stringify({ op: "config" }),
      });
      if (response.ok) {
        const info = await response.json();
        if (info?.role === "Student" && info.signedIn === false && !info.error)
          return !signal.aborted && Date.now() < until;
      } else if (![408, 502, 503, 504].includes(response.status)) {
        return false;
      }
    } catch {
      // Only this public check may be repeated while the service starts.
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
    if (signal.aborted) return false;
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(delay);
        signal.removeEventListener("abort", done);
        resolve();
      };
      const delay = setTimeout(done, Math.min(1800, until - Date.now()));
      signal.addEventListener("abort", done, { once: true });
    });
  }
  return false;
}

export async function readReply(response: Response) {
  const data = await response.json().catch(() => null);
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Object.assign(
      Error(
        "SkillTrail could not confirm the result. Check your connection before trying again.",
      ),
      { status: response.status, invalidReply: true },
    );
  if (!response.ok || data.error)
    throw Object.assign(
      Error(data.error || "Could not complete this action."),
      { status: response.status },
    );
  return data;
}
