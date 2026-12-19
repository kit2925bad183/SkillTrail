import assert from "node:assert/strict";
// No network calls. Used by both hosting adapters.
export function mockSupabase(email, records = new Map()) {
  const user = {
    id: "aabbccdd-2020-4bbb-bbbb-012345670000",
    email,
    email_confirmed_at: "2026-01-01T00:00:00Z",
    aud: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const payload = Buffer.from(
    JSON.stringify({ alg: "HS256", exp: Math.floor(Date.now() / 1000) + 3600 }),
  ).toString("base64url");
  const session = {
    user,
    access_token: payload + "." + payload + ".dummy",
    refresh_token: "local-refresh-token",
    token_type: "bearer",
    expires_in: 3600,
  };
  return async (url, opts = {}) => {
    const u = new URL(url);
    assert.equal(u.host, "mock.supabase.co");
    if (u.pathname.startsWith("/rest/")) {
      const key = u.searchParams.get("key")?.slice(3);
      const row = records.get(key);
      if (opts.method === "GET") return Response.json(row ? [row] : []);
      const record = JSON.parse(opts.body);
      if (
        opts.method === "PATCH" &&
        row?.revision !== Number(u.searchParams.get("revision").slice(3))
      )
        return Response.json([]);
      records.set(record.key, record);
      return Response.json([record]);
    }
    return Response.json(
      u.pathname.endsWith("verify") || u.pathname.endsWith("token")
        ? session
        : user,
    );
  };
}
