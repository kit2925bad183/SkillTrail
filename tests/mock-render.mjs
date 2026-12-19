// Loaded only in the test server subprocess, before it imports the app.
import { mockSupabase } from "./mock-supabase.mjs";
import { seal } from "../server/privacy.mjs";
const records = new Map();
if (process.env.TEST_DATABASE === "mismatch") {
  records.set("campus", {
    value: seal(
      { campuses: [] },
      Buffer.alloc(32, 3),
      "SkillTrail/record/campus",
    ),
    revision: 1,
  });
}
globalThis.fetch =
  process.env.TEST_DATABASE === "unavailable"
    ? async () => new Response(null, { status: 503 })
    : mockSupabase(process.env.OWNER_EMAIL, records);
