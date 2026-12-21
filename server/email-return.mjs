import { createHmac, randomInt } from "node:crypto";
import { assert, key } from "./campus.mjs";
import { seal, unseal } from "./privacy.mjs";

// The email URL contains only an opaque challenge index and a fresh nonce.
// It never selects a role, supplies a setup key or authorizes an account.
const mac = (value) =>
  createHmac("sha256", process.env.SUPABASE_SECRET_KEY)
    .update("skilltrail-email-v1:" + value)
    .digest();
export const challengeId = (identifier) =>
  mac("request:" + identifier).toString("hex");
export function emailDestination(index) {
  const origin = process.env.PUBLIC_ORIGIN;
  if (!origin?.startsWith("https://")) return {};
  const nonce = key();
  const url = new URL("/", origin);
  url.searchParams.set("st_return", index + "." + nonce);
  return { nonce, redirectTo: url.href };
}

const invalid =
  "This email link is incomplete, expired or already used. Return to the original form and request a fresh email.";
const invalidPin =
  "Check the number on the email return page. Use it in the same browser that requested the email.";

// Keep the browser's PKCE verifier on the original device. A phone opening
// the email gets a number to type there, never a SkillTrail session. A short
// lifetime and revision checks make the handoff one-use across restarts.
export async function emailReturn(db, client, input) {
  const reference = input.reference;
  assert(
    typeof reference === "string" &&
      /^[a-f0-9]{64}\.[\w-]{24}$/.test(reference),
    invalid,
  );
  const [index, nonce] = reference.split(".");
  const record = "challenge-" + index;
  const saved = await db.get(record);
  const row = saved?.value;
  const now = Date.now();
  assert(
    row &&
      row.nonce === nonce &&
      row.tries < 5 &&
      row.until > now &&
      !row.handoff,
    invalid,
  );
  let proof;
  if (row.type === "invite") {
    const { access, refresh } = input;
    assert(
      !input.code &&
        row.invitedId &&
        typeof access === "string" &&
        access.length > 0 &&
        access.length < 8192 &&
        typeof refresh === "string" &&
        refresh.length > 0 &&
        refresh.length < 512,
      invalid,
    );
    const { data, error } = await client.auth.getUser(access);
    assert(
      !error &&
        data?.user?.id === row.invitedId &&
        data.user.email_confirmed_at,
      invalid,
    );
    proof = { access_token: access, refresh_token: refresh };
  } else {
    assert(
      ["email", "recovery"].includes(row.type) &&
        !input.access &&
        !input.refresh &&
        typeof input.code === "string" &&
        /^[\w-]{24,256}$/.test(input.code),
      invalid,
    );
    proof = { code: input.code };
  }
  const pin = String(randomInt(10000000, 100000000));
  const until = Math.min(now + 4 * 60000, row.until);
  row.handoff = {
    until,
    wrapped: seal(proof, mac(reference + ":" + pin), record),
  };
  await db.save(record, row, saved.revision);
  return { pin, seconds: Math.max(0, Math.floor((until - Date.now()) / 1000)) };
}

export function takeReturnProof(row, record, pin) {
  assert(row.handoff.until > Date.now(), invalid);
  const reference = record.slice("challenge-".length) + "." + row.nonce;
  try {
    return unseal(row.handoff.wrapped, mac(reference + ":" + pin), record);
  } catch {
    assert(false, invalidPin);
  }
}
