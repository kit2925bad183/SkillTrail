import { api } from "./core";

const render = location.hostname.endsWith(".onrender.com");

// Only a user opening a portal starts this bounded check. No background
// keep-alive, account credentials, role links or form submissions.
async function waitForServer(signal: AbortSignal) {
  const until = Date.now() + 80_000;
  while (Date.now() < until && !signal.aborted && navigator.onLine) {
    const probe = new AbortController();
    const cancel = () => probe.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, Math.min(8_000, until - Date.now()));
    try {
      const r = await fetch("/healthz", {
        signal: probe.signal,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
      });
      if (r.ok && (await r.text()).trim() === "ok") return true;
    } catch {
      // A gateway error can be temporary while the free service starts.
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
    if (!signal.aborted)
      await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  return false;
}

// A cached setup form may be ready before the host. Start waking it while
// the owner reads the form so the private key only needs to be sent once.
const setupReady =
  render && location.pathname === "/setup"
    ? waitForServer(new AbortController().signal)
    : null;

export async function openPortal(
  secret: string,
  invite: boolean,
  signal: AbortSignal,
) {
  if (secret && setupReady) await setupReady;
  const config = () =>
    api("config", { setupKey: secret, resume: !invite }, signal);
  try {
    return await config();
  } catch (err: any) {
    if (
      signal.aborted ||
      !render ||
      secret ||
      !(err instanceof TypeError || [502, 503, 504].includes(err.status))
    )
      throw err;
    // Retry just the initial read once after the server is healthy. Never
    // replay a password, verification code, setup key or account action.
    if (await waitForServer(signal)) return config();
    throw Error("Unable to connect. Check your connection and try again.");
  }
}
