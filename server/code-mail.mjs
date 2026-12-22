import { assert } from "./campus.mjs";
import { readEmailCode } from "../utils/supabase/verification.mjs";

// Only the server constructs this message. No provider URL, invitation
// secret or user-supplied HTML belongs in a verification email.
export async function deliverCode(address, code) {
  const digits = readEmailCode(code);
  assert(
    digits,
    "No numeric code was issued. Contact your college administrator.",
  );
  const { mailer } = (await import("../vendor/delivery.cjs")).default;
  let accepted = false;
  try {
    const transport = mailer.createTransport(process.env.SMTP_URL);
    const result = await transport.sendMail({
      from: process.env.MAIL_FROM,
      to: { name: "", address },
      subject: "Your SkillTrail verification code",
      text: [
        "Your SkillTrail verification code is " + digits,
        "Enter it in SkillTrail within 4 minutes. Never share this code.",
        "If you did not request this code, ignore this email.",
      ].join("\n\n"),
    });
    accepted = result.accepted?.length === 1 && !result.rejected?.length;
  } catch {
    // SMTP errors can contain a recipient or message. Never log or return them.
  }
  assert(
    accepted,
    "Email delivery could not be confirmed. Ask the owner to check the email sender and its App Password. Wait a minute before trying again.",
  );
}
