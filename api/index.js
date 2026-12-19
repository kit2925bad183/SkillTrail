import { hostingSettings } from "../server/hosting.mjs";

// Validate before opening storage. An incomplete cloud deployment never starts
// a local SQLite installation and never exposes credentials to visitors.
export default async function skillTrail(req, res) {
  const checked = hostingSettings(process.env);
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
