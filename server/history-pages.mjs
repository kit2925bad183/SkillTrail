import { deflateRawSync, inflateRawSync } from "node:zlib";
import { publicSubmissions } from "./activity.mjs";
import { dayMs } from "./streaks.mjs";

// Small profiles are recomputed from one page. For larger profiles, keep a
// compressed index of identifiers, dates and verdicts inside campus encryption.
// It is never returned by a view and is removed with the linked handle.
const limit = 20000;
function decode(index, cf) {
  if (!index?.packed) return [];
  const tuples = JSON.parse(
    inflateRawSync(Buffer.from(index.packed, "base64"), {
      maxOutputLength: 12 * 1024 * 1024,
    }).toString(),
  );
  return tuples.map(([id, at, contest, key, verdict, official]) => ({
    row: { id },
    at: at * 1000,
    contest,
    key,
    ok: !!verdict,
    official: !!official,
    label: cf ? "Problem " + key : key,
  }));
}
function pack(items) {
  const tuples = items.map((i) => [
    i.row.id,
    i.at / 1000,
    i.contest,
    i.key,
    +i.ok,
    +!!i.official,
  ]);
  return deflateRawSync(JSON.stringify(tuples), { level: 2 }).toString(
    "base64",
  );
}

export async function historyPages({ cf, handle, at, index, page, pause }) {
  const saved = decode(index, cf);
  const wasCapped = !!index?.capped;
  const size = cf ? 1000 : 500;
  const start = cf ? 0 : 1;
  const fresh = [];
  let pending = false,
    cursor,
    partial = false;
  const read = async (from) => {
    const rows = await page(from);
    if (!Array.isArray(rows) || rows.length > size) throw Error("Invalid page");
    const items = publicSubmissions(rows, handle, at, cf ? start : from);
    for (const i of items) {
      if (
        (cf && !Number.isSafeInteger(i.contest)) ||
        (!cf && !/^[\w-]{1,80}$/.test(i.contest || ""))
      )
        i.contest = undefined;
      if (cf)
        i.official =
          i.row.author?.participantType === "CONTESTANT" &&
          i.row.author.members?.some(
            (m) => m.handle?.toLowerCase() === handle.toLowerCase(),
          );
    }
    if (rows.length >= size || saved.length) {
      if (!items.every((i) => Number.isSafeInteger(i.row.id)))
        throw Error("Missing submission ID");
    }
    fresh.push(...items);
    return rows;
  };
  if (cf) {
    // Always fetch the newest page. Locate the previous head to adjust our
    // offset for new submissions. If pages no longer overlap, scan again.
    const head = await read(1);
    if (head.length === size) {
      const shift = index ? head.findIndex((r) => r.id === index.head) : -1;
      pending = shift < 0 || !!index?.pending;
      cursor = shift < 0 ? size : index.cursor + shift;
      if (pending && saved.length && cursor < limit) {
        try {
          await pause(2200);
          const older = await read(cursor);
          // Re-read the boundary item so a page move can never skip silently.
          if (
            !older.length ||
            older[0].id === head[0].id ||
            (!saved.some((i) => i.row.id === older[0].id) &&
              older[0].id !== head.at(-1).id)
          ) {
            cursor = size;
            partial = true;
          } else {
            pending = older.length === size;
            cursor += Math.max(0, older.length - 1);
          }
        } catch {
          partial = true;
        }
      }
    }
    if (saved.length && head.length < size) {
      // A formerly large feed may be temporarily truncated. Preserve observed
      // results and rescan the next time a full page is available.
      pending = partial = true;
      cursor = size;
    }
    index = { head: head[0]?.id };
  } else {
    // AtCoder Problems pages run oldest first. Overlap the last second,
    // including simultaneous submissions. Keep a live sample during the scan.
    const from = index?.cursor || start;
    const rows = await read(from);
    const last = Math.min(
      Math.floor(at / 1000),
      rows.reduce((n, r) => Math.max(n, r.epoch_second), from),
    );
    pending = rows.length === size;
    cursor = pending ? last : Math.max(from, last - 60);
    if (pending && last <= from) throw Error("Stalled history page");
    if (pending) {
      try {
        await pause(1150);
        const since = Math.max(last, Math.floor((at - 30 * dayMs) / 1000));
        const tail = await read(since);
        if (since === last && tail.length < size) {
          pending = false;
          cursor = Math.max(
            1,
            tail.reduce((n, r) => Math.max(n, r.epoch_second), last) - 60,
          );
        }
        if (tail.length === size && since > last) {
          await pause(1150);
          await read(Math.floor((at - dayMs) / 1000));
        }
      } catch {
        partial = true;
      }
    }
    index = {};
  }
  if (!saved.length && fresh.length < size && !pending)
    return { items: fresh, limited: false };
  const byId = new Map();
  for (const item of [...saved, ...fresh]) byId.set(item.row.id, item);
  const items = [...byId.values()].sort(
    (a, b) => b.at - a.at || b.row.id - a.row.id,
  );
  const capped =
    wasCapped ||
    items.length > limit ||
    (pending && (items.length >= limit || (cf && cursor >= limit)));
  if (items.length > limit) items.length = limit;
  const more = pending && !capped;
  return {
    items,
    limited: pending || capped || partial,
    historyPending: more,
    historyCapped: capped,
    pageFailed: partial,
    index: { ...index, cursor, pending: more, capped, packed: pack(items) },
  };
}
