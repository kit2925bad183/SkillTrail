// Shared by the request handler and form. The server enforces the deadline.
export const codeLifetimeMs = 4 * 60 * 1000;
export const resendDelayMs = 60 * 1000;
export const codePattern = "[0-9]{6,10}";
const numericCode = new RegExp("^" + codePattern + "$");

export function readEmailCode(input) {
  if (typeof input !== "string") return "";
  const value = input.trim();
  return numericCode.test(value) ? value : "";
}

export function codeSecondsLeft(deadline, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
