import { encryptionKeyHex } from "./hosting.mjs";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assert } from "./campus.mjs";

export function seal(value, secret, scope) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  cipher.setAAD(Buffer.from(scope));
  const body = Buffer.concat([
    cipher.update(JSON.stringify(value), "utf8"),
    cipher.final(),
  ]);
  return {
    sealed: 1,
    iv: iv.toString("base64"),
    body: body.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
}
export function unseal(blob, secret, scope) {
  if (blob?.sealed !== 1) throw Error("Unrecognized file");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    secret,
    Buffer.from(blob.iv, "base64"),
    { authTagLength: 16 },
  );
  decipher.setAAD(Buffer.from(scope));
  decipher.setAuthTag(Buffer.from(blob.tag, "base64"));
  return JSON.parse(
    Buffer.concat([
      decipher.update(Buffer.from(blob.body, "base64")),
      decipher.final(),
    ]).toString("utf8"),
  );
}

export function storageKey(folder, remote) {
  let raw = process.env.DATA_ENCRYPTION_KEY;
  if (!raw && !remote) {
    const file = join(folder, "records.key");
    try {
      writeFileSync(file, randomBytes(32).toString("hex"), {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
    }
    raw = readFileSync(file, "utf8").trim();
  }
  const hex = encryptionKeyHex(raw);
  if (!hex)
    throw Error(
      "Supply a stable 256-bit DATA_ENCRYPTION_KEY in hex or base64. Keep it with your private backup.",
    );
  return Buffer.from(hex, "hex");
}
export function unpackClass(packed, unlock, target) {
  let data;
  try {
    const key = String(unlock).trim();
    if (
      !/^[a-f0-9]{64}$/i.test(key) ||
      typeof packed !== "string" ||
      packed.length > 500000
    )
      throw Error();
    data = unseal(
      JSON.parse(packed),
      Buffer.from(key, "hex"),
      "SkillTrail/class/v1",
    );
    if (
      !Array.isArray(data.rows) ||
      !data.rows.every(
        (r) => r.role === "Student" && r.roll && r.name && !r.email,
      ) ||
      !/^[\w-]{24}:[0-9a-f]{128}$/.test(data.starterHash)
    )
      throw Error();
  } catch {
    assert(false, "Check the private roster file and its owner key.");
  }
  assert(
    target &&
      target.department === data.department &&
      target.name === data.name,
    "Choose " +
      data.name +
      " in " +
      data.department +
      " before importing this class.",
  );
  return data;
}
