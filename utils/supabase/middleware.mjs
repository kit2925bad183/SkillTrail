import { createClient } from "./server.mjs";
export { createClient };
// Validate identity and let @supabase/ssr rotate expired access tokens via setAll.
export async function refresh(req, res, config, uid) {
  const client = createClient(req, res, config);
  const { data, error } = await client.auth.getUser();
  if (
    error &&
    (error.status >= 500 ||
      error.status === 429 ||
      error.name === "AuthRetryableFetchError")
  )
    throw new Error("Sign-in service is temporarily unavailable.");
  return (
    !error && !!uid && data?.user?.id === uid && !!data.user.email_confirmed_at
  );
}

// Only the server can send an invitation. Never return this client in the public config.
import { createClient as createServiceClient } from "@supabase/supabase-js";
function service(url) {
  return createServiceClient(url, process.env.SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
export async function sendInvite(url, address, redirectTo) {
  return service(url).auth.admin.inviteUserByEmail(address, { redirectTo });
}
// Server only. generateLink issues an OTP without sending the provider's
// template. Discard all URLs and hashes before handing off to the mailer.
export async function issueEmailCode(url, email, type) {
  const { data, error } = await service(url).auth.admin.generateLink({
    type: type === "email" ? "magiclink" : type,
    email,
  });
  if (error) return { error };
  return {
    data: {
      user: { id: data.user?.id, email: data.user?.email },
      code: data.properties?.email_otp,
    },
  };
}
export async function removeUser(url, uid) {
  const { error } = await service(url).auth.admin.deleteUser(uid);
  if (error && error.code !== "user_not_found") throw error;
}
