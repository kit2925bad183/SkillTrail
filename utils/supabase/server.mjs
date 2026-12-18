// The desktop app has a Node HTTP server, not a Next routing layer.
import {
  createServerClient,
  parseCookieHeader,
  serializeCookieHeader,
} from "@supabase/ssr";
export function createClient(req, res, config) {
  const cookies = new Map(
    parseCookieHeader(req.headers.cookie || "").map((c) => [c.name, c.value]),
  );
  return createServerClient(config.url, config.key, {
    cookieOptions: {
      name: "st-auth",
      sameSite: "lax",
      path: "/",
      secure: !!process.env.PUBLIC_ORIGIN,
      httpOnly: true,
    },
    cookies: {
      getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
      setAll: (entries) => {
        const raw = res.getHeader("set-cookie");
        let set = Array.isArray(raw) ? raw : raw ? [raw] : [];
        for (const { name, value, options } of entries) {
          cookies.set(name, value);
          set = set.filter((k) => !k.startsWith(name + "="));
          set.push(
            serializeCookieHeader(name, value, {
              ...options,
              httpOnly: true,
              secure: !!process.env.PUBLIC_ORIGIN,
              sameSite: "lax",
              path: "/",
            }),
          );
        }
        res.setHeader("Set-Cookie", set);
      },
    },
  });
}
