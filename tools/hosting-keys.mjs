import { randomBytes } from "node:crypto";
const generate = () => randomBytes(32).toString("hex");
console.log(
  "Keep these three values private. Add them to the hosting environment only.",
);
console.log("SKILLTRAIL_SETUP_KEY=" + generate());
console.log("CRON_SECRET=" + generate());

console.log("DATA_ENCRYPTION_KEY=" + generate());
