import { api } from "./core";
import { waitForServer } from "./connection";

export const renderHost = location.hostname.endsWith(".onrender.com");
let readyUntil = 0;

export async function prepareSetup(signal: AbortSignal) {
  const ready = await waitForServer(signal);
  readyUntil = ready ? Date.now() + 60_000 : 0;
  return ready;
}

export async function openPortal(
  secret: string,
  invite: boolean,
  signal: AbortSignal,
) {
  // Recheck after an idle tab or a direct owner launch. A timed-out
  // or cancelled check must never fall through and submit the key.
  if (secret && renderHost) {
    if (Date.now() >= readyUntil && !(await prepareSetup(signal)))
      throw Error(
        "The server is still starting. Your key was not sent. Retry the connection.",
      );
    readyUntil = 0;
  }
  const config = async () => {
    const info = await api(
      "config",
      { setupKey: secret, resume: !invite },
      signal,
    );
    if (
      (!info.role && !info.tour) ||
      (secret && info.role !== "Administrator" && !info.tour)
    )
      throw Object.assign(Error("Unexpected portal response."), {
        invalidReply: true,
      });
    return info;
  };
  try {
    return await config();
  } catch (err: any) {
    if (signal.aborted || !renderHost) throw err;
    const temporary =
      err instanceof TypeError ||
      [408, 502, 503, 504].includes(err.status) ||
      (err.invalidReply && (!err.status || err.status < 400));
    if (!temporary) throw err;
    if (secret)
      throw Error(
        "The server did not confirm your key. Wait for Server ready, then press Continue again.",
      );
    // Only the initial read without a setup key can be retried.
    if (await waitForServer(signal)) return config();
    throw Error("Unable to connect. Check your connection and try again.");
  }
}
