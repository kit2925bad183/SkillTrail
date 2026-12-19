import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

// Initial setup and the default sender use the same mailbox. Changing the
// outgoing transport later must never move ownership of an existing account.
export const defaultOwnerEmail =
  process.env.OWNER_EMAIL?.trim().toLowerCase() || "";
export const defaultSender = defaultOwnerEmail;
export function gmailUrl(address, secret) {
  return (
    "smtps://" +
    encodeURIComponent(address) +
    ":" +
    encodeURIComponent(secret.replace(/\s+/g, "")) +
    "@smtp.gmail.com:465/?connectionTimeout=8000&greetingTimeout=8000&socketTimeout=10000"
  );
}
// Only pass secrets on anonymous subprocess streams. Never log command output.
export function windowsSecret(value, encrypt) {
  if (process.platform !== "win32")
    throw Error("Run Gmail setup with your Windows account.");
  const script = encrypt
    ? "$v=ConvertTo-SecureString -String $s -AsPlainText -Force; [Console]::Out.Write((ConvertFrom-SecureString -SecureString $v))"
    : '$v=ConvertTo-SecureString -String $s; [Console]::Out.Write([System.Net.NetworkCredential]::new("",$v).Password)';
  const exe = join(
    process.env.SystemRoot || "C:\\Windows",
    "System32",
    "WindowsPowerShell",
    "v1.0",
    "powershell.exe",
  );
  const ps = spawnSync(
    exe,
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      '$ErrorActionPreference="Stop"; $s=[Console]::In.ReadToEnd().Trim(); ' +
        script,
    ],
    {
      input: value,
      encoding: "utf8",
      windowsHide: true,
      timeout: 15000,
      stdio: ["pipe", "pipe", "ignore"],
    },
  );
  if (ps.status !== 0 || !ps.stdout?.trim())
    throw Error(
      "Windows could not access the private Gmail setting. Run CONNECT-GMAIL.cmd with the same Windows user.",
    );
  return ps.stdout.trim();
}
export function configureSender(env, folder, unlock = windowsSecret) {
  if (env.SMTP_URL) return;
  const sender =
    env.GMAIL_ADDRESS?.trim() || env.OWNER_EMAIL?.trim() || defaultSender;
  let password = env.GMAIL_APP_PASSWORD;
  if (
    !password &&
    !env.VERCEL &&
    env.RENDER !== "true" &&
    folder &&
    sender === defaultSender
  ) {
    const dest = join(folder, "gmail.dpapi");
    if (existsSync(dest)) {
      try {
        password = unlock(readFileSync(dest, "utf8"), false);
      } catch {
        console.warn(
          "Email disabled. Run CONNECT-GMAIL.cmd under this Windows account.",
        );
      }
    }
  }
  if (password?.trim() && sender) {
    env.SMTP_URL = gmailUrl(sender, password);
    env.MAIL_FROM = sender;
  }
}
