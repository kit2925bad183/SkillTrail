// Read-only deployment smoke test. No credentials, student data, or messages.
import { pathToFileURL } from "node:url";
export async function checkSite(value, request = fetch) {
  let base;
  try {
    base = new URL(value);
  } catch {
    throw Error("Enter your full production address, starting with https://.");
  }
  if (
    base.protocol !== "https:" ||
    base.username ||
    base.password ||
    base.pathname !== "/" ||
    base.search ||
    base.hash
  )
    throw Error(
      "Use only the HTTPS domain. Leave out the setup key, paths and private links.",
    );
  const get = (path, opts = {}) =>
    request(base.origin + path, {
      signal: AbortSignal.timeout(90000),
      redirect: "error",
      ...opts,
    });
  const page = await get("/student.platform");
  const html = await page.text();
  if (!page.ok || !html.includes('id="root"') || !html.includes("SkillTrail"))
    throw Error(
      "The student page did not load. Check the production domain and hosting routes.",
    );
  const script = html.match(/src="(\/assets\/[\w.-]+\.js)"/)?.[1];
  if (!script || !(await get(script)).ok)
    throw Error(
      "The compiled app bundle is missing. Check the build and dist directory.",
    );
  const response = await get("/api", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-skilltrail": "web",
      origin: base.origin,
    },
    body: JSON.stringify({ op: "config", portal: "" }),
  });
  if (!response.ok)
    throw Error(
      "The API returned HTTP " +
        response.status +
        ". Check hosting logs, Supabase settings and the SQL migration.",
    );
  const info = await response.json();
  if (
    info.role !== "Student" ||
    info.roleLinks ||
    info.ownerEmail ||
    info.setup ||
    info.signedIn ||
    info.demo ||
    !info.auth?.url ||
    !info.auth?.key?.startsWith("sb_publishable_")
  )
    throw Error(
      "The public portal configuration was unexpected. Check access controls and hosting settings.",
    );
  return base.origin + "/student.platform";
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const link = await checkSite(process.argv[2]);
    console.log(
      "Student page, app bundle and public API configuration passed.",
      link,
    );
    console.log(
      "Test private sign-in, storage and delivery separately before rollout.",
    );
  } catch (error) {
    console.error("Site check failed.", error.message);
    process.exitCode = 1;
  }
}
