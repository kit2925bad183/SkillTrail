// Trust only configured origins and provider settings, never a request header.
// Render generates 256-bit keys in base64. Preserve the original 32 bytes.
export function encryptionKeyHex(value) {
  if (typeof value !== "string") return "";
  if (/^[a-f0-9]{64}$/i.test(value)) return value.toLowerCase();
  if (!/^[A-Za-z0-9+/_-]{43}=?$/.test(value)) return "";
  const raw = Buffer.from(value, "base64");
  const normal = value
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .replace(/=$/, "");
  return raw.length === 32 && raw.toString("base64").slice(0, -1) === normal
    ? raw.toString("hex")
    : "";
}
// Render dashboard pastes can contain a whole dotenv assignment. Never log
// input, token fragments or provider response bodies, even on a failed deploy.
export function renderServerKey(raw) {
  const clean = (s) =>
    s
      .trim()
      .replace(/^(["'])(.*)\1$/, "$2")
      .trim();
  const key = clean(
    clean(raw || "").replace(/^(?:export\s+)?SUPABASE_SECRET_KEY\s*=\s*/, ""),
  );
  const reject = (reason) => {
    throw Error(
      "SUPABASE_SECRET_KEY " +
        reason +
        ". Copy the full backend key from Supabase Settings > API Keys > Secret keys into Render Environment.",
    );
  };
  if (!key) reject("is empty");
  if (key.startsWith("sb_publishable_")) reject("contains a publishable key");
  if (key.startsWith("sbp_")) reject("contains a personal access token");
  if (/[*•…]|\.\.\./.test(key)) reject("appears masked or incomplete");
  if (/\s/.test(key)) reject("contains spaces or multiple lines");
  if (/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) return key;
  // Legacy JWTs still require authorization by Supabase during the startup read.
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) {
    let role;
    try {
      role = JSON.parse(
        Buffer.from(key.split(".")[1], "base64url").toString("utf8"),
      ).role;
    } catch {
      reject("has a malformed legacy token");
    }
    if (role !== "service_role") reject("is not a legacy service role key");
    return key;
  }
  reject("has an unrecognized format");
}

export function hostingSettings(env) {
  const invalid = [];
  const selected =
    env.VERCEL_ENV === "production"
      ? env.VERCEL_PROJECT_PRODUCTION_URL
      : env.VERCEL_URL;
  const domain =
    env.PUBLIC_ORIGIN?.trim() ||
    (env.RENDER === "true"
      ? env.RENDER_EXTERNAL_URL
      : selected
        ? "https://" + selected
        : "");
  let origin;
  try {
    const url = new URL(domain);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    )
      origin = url.origin;
  } catch {
    /* Report variable names only. */
  }
  if (!origin) invalid.push("PUBLIC_ORIGIN");
  const owner = env.OWNER_EMAIL?.trim().toLowerCase() || "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(owner) || owner.endsWith(".invalid"))
    invalid.push("OWNER_EMAIL");
  if (env.SKILLTRAIL_DB !== "supabase") invalid.push("SKILLTRAIL_DB");
  if (
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(
      env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "",
    )
  )
    invalid.push("NEXT_PUBLIC_SUPABASE_URL");
  if (
    !(
      env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    )?.startsWith("sb_publishable_")
  )
    invalid.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  if (!/^(sb_secret_|eyJ)/.test(env.SUPABASE_SECRET_KEY || ""))
    invalid.push("SUPABASE_SECRET_KEY");
  if (!encryptionKeyHex(env.DATA_ENCRYPTION_KEY))
    invalid.push("DATA_ENCRYPTION_KEY");
  if (
    !/^[A-Za-z0-9_-]{32,}$/.test(env.SKILLTRAIL_SETUP_KEY || "") &&
    !encryptionKeyHex(env.SKILLTRAIL_SETUP_KEY)
  )
    invalid.push("SKILLTRAIL_SETUP_KEY");
  const secrets = [
    "DATA_ENCRYPTION_KEY",
    "SKILLTRAIL_SETUP_KEY",
    "SUPABASE_SECRET_KEY",
    "CRON_SECRET",
  ];
  for (const [i, k] of secrets.entries()) {
    if (
      env[k] &&
      secrets
        .slice(0, i)
        .some(
          (x) =>
            (encryptionKeyHex(env[x]) || env[x]) ===
            (encryptionKeyHex(env[k]) || env[k]),
        )
    )
      invalid.push(k + " must be unique");
  }
  return { origin, invalid };
}
