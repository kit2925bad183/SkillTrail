import { defaultOwnerEmail } from "../server/sender.mjs";
import { randomBytes } from "node:crypto";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
export async function configure({
  folder,
  email = defaultOwnerEmail,
  secret,
  request = fetch,
}) {
  const local = resolve(folder, ".env");
  if (existsSync(local))
    throw Error(
      "An existing .env was left unchanged. Follow SUPABASE-SETUP.txt to update it manually.",
    );
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z0-9-]+$/i.test(email))
    throw Error("Enter a valid administrator email address.");
  if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(secret))
    throw Error("Use a project secret key beginning with sb_secret_.");
  const env = parseEnv(readFileSync(resolve(folder, ".env.local"), "utf8"));
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  if (
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
    !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")
  )
    throw Error("Check .env.local.");
  let ok = false;
  try {
    const response = await request(
      url + "/rest/v1/skilltrail_records?select=revision&limit=0",
      {
        headers: { apikey: secret },
        signal: AbortSignal.timeout(12000),
        redirect: "error",
      },
    );
    ok = response.ok && Array.isArray(await response.json());
  } catch {}
  if (!ok)
    throw Error(
      "Could not verify database access. Check the SQL setup, internet connection and project key. No settings were saved.",
    );
  writeFileSync(
    local,
    [
      "SKILLTRAIL_DB=supabase",
      "OWNER_EMAIL=" + email.toLowerCase(),
      "SUPABASE_SECRET_KEY=" + secret,
      "DATA_ENCRYPTION_KEY=" + randomBytes(32).toString("hex"),
      "DISABLE_DEMO=yes",
      "",
    ].join("\n"),
    { flag: "wx", mode: 0o600 },
  );
}
async function main() {
  if (existsSync(".env"))
    throw Error(
      "An existing .env was left unchanged. Follow SUPABASE-SETUP.txt to update it manually.",
    );
  if (!process.stdin.isTTY)
    throw Error("Open this tool in a private terminal.");
  let hidden = false;
  const stream = new Writable({
    write(chunk, encoding, callback) {
      if (!hidden) process.stdout.write(chunk);
      callback();
    },
  });
  const rl = createInterface({
    input: process.stdin,
    output: stream,
    terminal: true,
    historySize: 0,
  });
  try {
    const url = parseEnv(
      readFileSync(".env.local", "utf8"),
    ).NEXT_PUBLIC_SUPABASE_URL;
    console.log(
      "SkillTrail cloud setup\nProject  " +
        url +
        "\nStop SkillTrail and complete SUPABASE-SETUP.txt first. The new database starts separately from local records.\nYour key stays in a private .env file on this computer and is sent only to the project above. Keep the configured folder private.",
    );
    const email =
      defaultOwnerEmail || (await rl.question("Administrator email  ")).trim();
    console.log("Original administrator   " + email);
    process.stdout.write(
      "Paste the project secret key and press Enter. Input is hidden.  ",
    );
    hidden = true;
    const secret = (await rl.question("")).trim();
    hidden = false;
    console.log("\nChecking the database table...");
    await configure({ folder: process.cwd(), email, secret });
    console.log(
      "Database read verified. Open START-SKILLTRAIL.cmd and use your private setup link. Test email delivery before importing students.",
    );
  } finally {
    rl.close();
  }
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
