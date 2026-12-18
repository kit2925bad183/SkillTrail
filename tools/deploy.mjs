import { existsSync, readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import { join, resolve } from "node:path";

const requirements = [
  "OWNER_EMAIL",
  "SKILLTRAIL_DB",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "DATA_ENCRYPTION_KEY",
  "PUBLIC_ORIGIN",
  "SKILLTRAIL_SETUP_KEY",
  "CRON_SECRET",
  "DISABLE_DEMO",
];
export function missingSettings(raw) {
  const keys = new Set(raw.split(/[^A-Za-z0-9_]+/));
  return requirements.filter((k) => !keys.has(k));
}
export function inspectSource(root) {
  for (const path of [
    "vercel.json",
    "api/index.js",
    "vendor/ssr.cjs",
    "server/privacy.mjs",
    "package-lock.json",
    ".vercelignore",
  ]) {
    if (!existsSync(join(root, path)))
      throw Error(
        "Missing " + path + ". Use the full SkillTrail Vercel folder.",
      );
  }
  for (const entry of [
    ".env*",
    "data/",
    "*.key",
    "KIT-*.json",
    "KIT-*.txt",
    "*.sqlite",
    "*.csv",
    "Student_List.docx",
  ]) {
    if (
      !readFileSync(join(root, ".vercelignore"), "utf8")
        .split(/\r?\n/)
        .includes(entry)
    )
      throw Error("Restore the release .vercelignore file before publishing.");
  }
  function inspect(dir) {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (
        [".git", "node_modules", ".vercel", "dist", "runtime", "data"].includes(
          f.name,
        )
      )
        continue;
      if (
        f.isSymbolicLink() ||
        /^(KIT-.*\.(txt|json)|Student_List\.docx)$|\.(key|pem|sqlite|csv|xlsx|db|log)$/i.test(
          f.name,
        )
      )
        throw Error(
          "Move rosters, exports, local data, keys and symbolic links outside the deployment folder.",
        );
      if (f.isDirectory()) inspect(join(dir, f.name));
    }
  }
  inspect(root);
}
function run(cmd, args, quiet = false, optional = false) {
  const r = spawnSync(cmd, args, {
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    shell: process.platform === "win32",
    env: { ...process.env, NO_COLOR: "1" },
  });
  if (!optional && r.status !== 0)
    throw Error(
      "Command failed. Check the selected project, internet connection and CLI access. No further steps were run.",
    );
  return quiet ? r.stdout + "\n" + r.stderr : r.status;
}
async function main() {
  if (Number(process.versions.node.split(".")[0]) < 24)
    throw Error("Install Node.js 24 with npm first.");
  inspectSource(process.cwd());
  if (process.argv.includes("--check")) {
    console.log("Source checks passed. No network requests were made.");
    return;
  }
  const vc = (...args) => run("npx", ["--yes", "vercel@latest", ...args]);
  console.log("Checking the application locally before hosting.");
  run("npm", ["ci"]);
  run("npm", ["run", "verify"]);
  if (run("npx", ["--yes", "vercel@latest", "whoami"], false, true) !== 0)
    vc("login");
  if (!existsSync(".vercel/project.json")) vc("link");
  const info = JSON.parse(readFileSync(".vercel/project.json", "utf8"));
  console.log("Linked Vercel project", info.projectName || info.projectId);
  const env = run(
    "npx",
    ["--yes", "vercel@latest", "env", "list", "--environment", "production"],
    true,
  );
  const missing = missingSettings(env);
  if (missing.length)
    throw Error(
      "Add these Production variables in Vercel, then run again. See VERCEL-SETUP.txt.\n" +
        missing.join("\n"),
    );
  console.log(
    "Confirm the project above, the dedicated Supabase database, working sender and stable encryption key. No class files should be in your source folder.",
  );
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  let answer;
  try {
    answer = await input.question(
      "Type DEPLOY to publish this project to production or press Enter to stop. ",
    );
  } finally {
    input.close();
  }
  if (answer !== "DEPLOY") return;
  inspectSource(process.cwd());
  vc("deploy", "--prod");
  console.log(
    "Open your production domain with the private setup fragment as shown in VERCEL-SETUP.txt. Test sign-in before inviting students.",
  );
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
)
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
