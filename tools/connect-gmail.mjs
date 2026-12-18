import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import {
  existsSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { defaultSender, gmailUrl, windowsSecret } from "../server/sender.mjs";
import delivery from "../vendor/delivery.cjs";

export async function connect(folder, raw, verify, protect = windowsSecret) {
  const password = raw.replace(/\s/g, "");
  if (!/^[A-Za-z0-9]{16}$/.test(password))
    throw Error("Enter the 16-character Google App Password.");
  try {
    await verify(gmailUrl(defaultSender, password));
  } catch {
    throw Error(
      "Gmail did not confirm sign-in. Check your internet connection and the App Password for the displayed address. No setting was changed.",
    );
  }
  const encrypted = protect(password, true);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, "gmail.dpapi"),
    tmp = file + "." + process.pid;
  writeFileSync(tmp, encrypted, { flag: "wx", mode: 0o600 });
  try {
    renameSync(tmp, file);
  } finally {
    if (existsSync(tmp)) unlinkSync(tmp);
  }
}

async function main() {
  if (!defaultSender) throw Error("Set OWNER_EMAIL before running the helper.");
  if (!process.stdin.isTTY || process.platform !== "win32")
    throw Error("Use CONNECT-GMAIL.cmd in a private Windows terminal.");
  for (const name of [".env", ".env.local"])
    if (existsSync(name)) process.loadEnvFile(name);
  if (
    process.env.SMTP_URL ||
    process.env.GMAIL_APP_PASSWORD ||
    (process.env.GMAIL_ADDRESS && process.env.GMAIL_ADDRESS !== defaultSender)
  ) {
    throw Error(
      "A different sender setting is already configured. Review your private .env and system settings. No changes made.",
    );
  }
  const dir = resolve(process.env.SKILLTRAIL_DATA || "data");
  console.log(
    "SkillTrail   /   Gmail setup\nSender   " +
      defaultSender +
      "\n\nTurn on Google 2-Step Verification and create an App Password at\nhttps://myaccount.google.com/apppasswords\nUse only the App Password. Never type your usual Google password.\nThe connection check signs in to Gmail without sending a message.\nA verified setting replaces this computer's previous SkillTrail Gmail setting.",
  );
  const rl = createInterface({
    input: process.stdin,
    output: new Writable({
      write(_chunk, _enc, done) {
        done();
      },
    }),
    terminal: true,
    historySize: 0,
  });
  let entry;
  try {
    process.stdout.write(
      "\nPaste the 16-character App Password. Input stays hidden. Press Enter.  ",
    );
    entry = await rl.question("");
  } finally {
    rl.close();
  }
  console.log("\nChecking Gmail access...");
  await connect(dir, entry, async (url) => {
    const mail = delivery.mailer.createTransport(url);
    try {
      if (!(await mail.verify())) throw Error();
    } finally {
      mail.close();
    }
  });
  console.log(
    "Gmail sign-in verified. Windows protected the setting for this account. Restart START-SKILLTRAIL.cmd. No email was sent.",
  );
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
