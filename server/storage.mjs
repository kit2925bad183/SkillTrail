import { seal, unseal, storageKey } from "./privacy.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { assert, Validation } from "./campus.mjs";
export function storage(folder, auth) {
  if (!auth) mkdirSync(folder, { recursive: true, mode: 0o700 });
  const key = storageKey(folder, auth);
  const encode = (k, v) => seal(v, key, "SkillTrail/record/" + k);
  const decode = (k, v) =>
    v?.sealed === 1 ? unseal(v, key, "SkillTrail/record/" + k) : v;
  if (!auth) {
    const db = new DatabaseSync(join(folder, "skilltrail.sqlite"));
    db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3500; CREATE TABLE IF NOT EXISTS records (key TEXT PRIMARY KEY,revision INTEGER NOT NULL,value TEXT NOT NULL) STRICT",
    );
    const version = db.prepare("SELECT revision FROM records WHERE key=?");
    const get = db.prepare("SELECT revision,value FROM records WHERE key=?");
    const put = db.prepare(
      "UPDATE records SET value=?,revision=revision+1 WHERE key=? AND revision=?",
    );
    const create = db.prepare(
      "INSERT OR IGNORE INTO records (key,revision,value) VALUES (?,1,?)",
    );
    // Only the digest indexes a session. Bind the encrypted payload to that digest.
    db.exec(
      "CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL, payload TEXT NOT NULL) STRICT; CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)",
    );
    const readSession = db.prepare(
      "SELECT payload FROM sessions WHERE digest=? AND expires>?",
    );
    const endSession = db.prepare("DELETE FROM sessions WHERE digest=?");
    const writeSession = db.prepare(
      "INSERT OR REPLACE INTO sessions VALUES(?,?,?)",
    );
    const expire = db.prepare("DELETE FROM sessions WHERE expires<=?");
    return {
      sessions: {
        get(digest) {
          const row = readSession.get(digest, Date.now());
          return row && decode("session/" + digest, JSON.parse(row.payload));
        },
        set(digest, session) {
          expire.run(Date.now());
          writeSession.run(
            digest,
            session.expires,
            JSON.stringify(encode("session/" + digest, session)),
          );
        },
        delete(digest) {
          endSession.run(digest);
        },
        prune() {
          expire.run(Date.now());
        },
      },
      async revision(k) {
        return version.get(k)?.revision;
      },
      async get(k) {
        const r = get.get(k);
        return r
          ? { value: decode(k, JSON.parse(r.value)), revision: r.revision }
          : null;
      },
      async save(k, v, revision = 0) {
        const result = revision
          ? put.run(JSON.stringify(encode(k, v)), k, revision)
          : create.run(k, JSON.stringify(encode(k, v)));
        assert(result.changes === 1, "Records changed. Refresh and try again.");
      },
      async deleteEvidence(id) {
        db.prepare("DELETE FROM records WHERE key=?").run("file-" + id);
      },
      close() {
        db.close();
      },
    };
  }
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw Error("Missing server Supabase secret");
  async function request(path, method = "GET", payload) {
    const h = {
      apikey: secret,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    };
    if (secret.startsWith("ey")) h.Authorization = "Bearer " + secret;
    const res = await fetch(auth.url + "/rest/v1/skilltrail_records" + path, {
      headers: h,
      method,
      body: payload ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      const error = new Error("Check Supabase connection and migration.");
      error.supabaseStatus = res.status;
      throw error;
    }
    return res.json();
  }
  return {
    async revision(k) {
      return (
        await request("?key=eq." + encodeURIComponent(k) + "&select=revision")
      )[0]?.revision;
    },
    async get(k) {
      const row = (
        await request(
          "?key=eq." + encodeURIComponent(k) + "&select=revision,value",
        )
      )[0];
      if (row) row.value = decode(k, row.value);
      return row;
    },
    async save(k, value, revision = 0) {
      const rows = await request(
        revision
          ? "?select=revision&key=eq." +
              encodeURIComponent(k) +
              "&revision=eq." +
              revision
          : "?select=revision",
        revision ? "PATCH" : "POST",
        { key: k, revision: revision + 1, value: encode(k, value) },
      );
      if (rows.length !== 1) {
        const error = new Validation("Records changed. Refresh and retry.");
        error.retryable = true;
        throw error;
      }
    },
    async deleteEvidence(id) {
      await request("?key=eq." + encodeURIComponent("file-" + id), "DELETE");
    },
    close() {},
  };
}
