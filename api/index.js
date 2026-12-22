import { hostingSettings, renderServerKey } from "../server/hosting.mjs";

// Validate before opening storage. An incomplete cloud deployment never starts
// a local SQLite installation and never exposes credentials to visitors.
export default async function skillTrail(req, res) {
  // Preserve the same backend key if moving a working Render project.
  // Validate before importing the storage or email modules.
  let validSecret = true;
  try {
    process.env.SUPABASE_SECRET_KEY = renderServerKey(
      process.env.SUPABASE_SECRET_KEY,
    );
  } catch {
    validSecret = false;
  }
  const checked = hostingSettings(process.env);
  if (!validSecret && !checked.invalid.includes("SUPABASE_SECRET_KEY"))
    checked.invalid.push("SUPABASE_SECRET_KEY");
  const unavailable = () => {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(
      JSON.stringify({
        error:
          "SkillTrail setup is incomplete. The administrator can check Vercel function logs and the deployment guide.",
      }),
    );
  };
  if (checked.invalid.length || !process.env.VERCEL) {
    console.error(
      "SkillTrail hosting settings to check",
      ...checked.invalid,
      process.env.VERCEL ? "" : "VERCEL",
    );
    return unavailable();
  }
  process.env.PUBLIC_ORIGIN = checked.origin;
  let service;
  try {
    service = await import("../server.mjs");
  } catch (err) {
    console.error(
      "SkillTrail could not start. Check the deployment files and environment settings.",
      err.name,
    );
    return unavailable();
  }
  return service.handler(req, res);
}
