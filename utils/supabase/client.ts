import { createBrowserClient } from "@supabase/ssr";
// Public browser reads only. Privileged auth cookies stay HTTP-only on the Node server.
export function createClient(config: { url: string; key: string }) {
  return createBrowserClient(config.url, config.key, {
    cookieOptions: { name: "st-public" },
    auth: { detectSessionInUrl: false },
  });
}
