import { createHmac } from "node:crypto";

// Preserve existing private record keys without exposing email addresses.
export const challengeId = (identifier) =>
  createHmac("sha256", process.env.SUPABASE_SECRET_KEY)
    .update("skilltrail-email-v1:request:" + identifier)
    .digest("hex");
