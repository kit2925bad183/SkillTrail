import { contestSources } from "./platforms.mjs";
import { resultLimit } from "./results.mjs";
import { Validation } from "./campus.mjs";

export function clistReady(env = process.env) {
  return (
    /^[\w.+-]{1,100}$/.test(env.CLIST_USERNAME || "") &&
    /^[\w.-]{8,256}$/.test(env.CLIST_API_KEY || "")
  );
}

const positive = (x) => Number.isSafeInteger(x) && x > 0;
function solvedCount(problems) {
  if (!problems || typeof problems !== "object" || Array.isArray(problems))
    return;
  const values = Object.values(problems);
  if (!values.length) return;
  let count = 0;
  for (const p of values) {
    // Scores can be points, partial credit or penalties. Never treat points
    // as solves or count activity after the contest.
    if (p?.partial || p?.binary === false || /^-/.test(p?.result)) continue;
    if (
      p?.binary === true ||
      /^\+/.test(p?.result) ||
      ["AC", "OK"].includes(p?.verdict)
    )
      count++;
    else return;
  }
  return count;
}
export async function contestSnapshot(
  name,
  handle,
  request = fetch,
  at = Date.now(),
  env = process.env,
  cursor,
) {
  if (
    !contestSources.includes(name) ||
    !/^[\w.-]{1,64}$/.test(handle) ||
    /^\.{1,2}$/.test(handle) ||
    !clistReady(env)
  )
    throw new Validation("Check the username and campus CLIST connection.");
  const resource = name === "CodeChef" ? "codechef.com" : "leetcode.com";
  const keys = name === "CodeChef" ? [handle] : [handle + "@.com", handle];
  const signal = AbortSignal.timeout(8500);
  async function list(path, params) {
    const url = new URL("https://clist.by/api/v4/" + path + "/");
    url.search = new URLSearchParams({ format: "json", ...params });
    const response = await request(url.href, {
      signal,
      redirect: "error",
      headers: {
        Authorization: "ApiKey " + env.CLIST_USERNAME + ":" + env.CLIST_API_KEY,
        Accept: "application/json",
      },
    });
    if (!response.ok) throw Error();
    const { objects } = await response.json();
    if (!Array.isArray(objects)) throw Error();
    return objects;
  }
  try {
    const accounts = await list("account", {
      resource,
      handle__in: keys.join(","),
      limit: "2",
    });
    const account = keys
      .map((k) =>
        accounts.find((a) => a.resource === resource && a.handle === k),
      )
      .find(Boolean);
    if (!positive(account?.id)) throw Error();
    // Always check the first page for recent contests. Continue one
    // overlapping older page per run, using only our fixed CLIST endpoint.
    const page = (offset) =>
      list("statistics", {
        offset: String(offset),
        account_id: String(account.id),
        order_by: "-date",
        limit: "100",
        with_problems: "true",
      });
    const rows = await page(0);
    const head = rows[0]?.contest_id;
    let next;
    if (rows.length === 100) {
      const shift = cursor
        ? rows.findIndex((x) => x.contest_id === cursor.head)
        : -1;
      const offset = shift < 0 ? 99 : cursor.offset && cursor.offset + shift;
      next = { head, offset: 0 };
      if (offset && offset < resultLimit) {
        const old = await page(offset);
        if (old.length === 100) {
          if (old[0].contest_id === head) throw Error();
          if (offset + 99 < resultLimit) next.offset = offset + 99;
        }
        rows.push(...old);
      }
    }
    const rounds = [];
    for (const row of rows) {
      if (row.account_id !== account.id || row.handle !== account.handle)
        throw Error();
      const end = Date.parse(
        /Z$|[+-]\d\d:?\d\d$/.test(row.date) ? row.date : row.date + "Z",
      );
      if (
        !positive(row.contest_id) ||
        !positive(row.place) ||
        !(end > 0 && end <= at) ||
        typeof row.event !== "string" ||
        !row.event.trim()
      )
        continue;
      const solved = solvedCount(row.problems);
      rounds.push({
        id: "clist-" + row.contest_id,
        title: row.event.trim().replace(/\s+/g, " ").slice(0, 140),
        at: end,
        dateKind: "Ended",
        rank: row.place,
        ...(Number.isSafeInteger(row.new_rating)
          ? { rating: row.new_rating }
          : {}),
        ...(Number.isSafeInteger(row.rating_change)
          ? { delta: row.rating_change }
          : {}),
        ...(solved === undefined ? {} : { solved }),
      });
    }
    if (rows.length && !rounds.length) throw Error();
    return {
      at,
      rounds,
      contestOnly: true,
      contestCursor: next,
      historyPending: !!next?.offset,
    };
  } catch {
    throw new Validation(
      "CLIST could not find results right now. Check the exact handle or try later. Saved results are unchanged.",
    );
  }
}
