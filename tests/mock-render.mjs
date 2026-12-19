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
const status = { unavailable: 503, denied: 401, table: 404 }[
  process.env.TEST_DATABASE
];
globalThis.fetch = status
  ? async () =>
      new Response("Do not log " + process.env.SUPABASE_SECRET_KEY, { status })
  : mockSupabase(process.env.OWNER_EMAIL, records);
