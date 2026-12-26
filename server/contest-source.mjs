import { contestSources } from "./platforms.mjs";
import { resultLimit } from "./results.mjs";
import { Validation } from "./campus.mjs";

function credentials(env) {
  return [env.CLIST_USERNAME?.trim() || "", env.CLIST_API_KEY?.trim() || ""];
}

function settingsIssue(env) {
  const [user, key] = credentials(env);
  if (!user && !key) return "missing-both";
  if (!user) return "missing-username";
  if (!key) return "missing-key";
  if (!/^[\w.+-]{1,100}$/.test(user)) return "invalid-username";
  if (!/^[\w.-]{8,256}$/.test(key)) return "invalid-key";
  return null;
}
export function clistReady(env = process.env) {
  return settingsIssue(env) === null;
}

// Only ever forward server credentials to CLIST. Use the same request
// builder for the diagnostic and for the normal background imports.
async function clistList(path, params, request, signal, env) {
  const [user, key] = credentials(env);
  const url = new URL("https://clist.by/api/v4/" + path + "/");
  url.search = new URLSearchParams({ format: "json", ...params });
  const res = await request(url.href, {
    signal,
    redirect: "error",
    cache: "no-store",
    headers: {
      Authorization: "ApiKey " + user + ":" + key,
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    const error = new Error("CLIST request failed");
    error.status = res.status;
    throw error;
  }
  const { objects } = await res.json();
  if (!Array.isArray(objects)) throw new SyntaxError("Unexpected response");
  return objects;
}

// Check the catalogue only. No student account, submission or roster is
// used, and no upstream text, credentials or response headers leave here.
export async function checkClist(request = fetch, env = process.env) {
  const issue = settingsIssue(env);
  if (issue) return issue;
  try {
    const hosts = ["codechef.com", "leetcode.com"];
    const platforms = await clistList(
      "resource",
      { name__in: hosts.join(","), limit: "2" },
      request,
      AbortSignal.timeout(5000),
      env,
    );
    return hosts.every((host) => platforms.some((p) => p?.name === host))
      ? "connected"
      : "incomplete";
  } catch (e) {
    if (e?.status === 401) return "rejected";
    if (e?.status === 403) return "denied";
    if (e?.status === 429) return "limited";
    if (e?.status === 400 || e instanceof SyntaxError) return "unexpected";
    return "unavailable";
  }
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
  const list = (path, params) => clistList(path, params, request, signal, env);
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
