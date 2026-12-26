import {
  activityMetrics,
  publicSubmissions,
  enrichAtCoder,
} from "./activity.mjs";
import { ratedRounds, codeforcesRounds } from "./results.mjs";
import { Validation } from "./campus.mjs";
import {
  dayMs,
  istOffset,
  kitDay,
  normalDays,
  publicSources,
} from "./streaks.mjs";
let calendar;
async function atCoderCalendar(get, request) {
  if (request === fetch && calendar?.until > Date.now()) return calendar.data;
  if (request === fetch) await new Promise((done) => setTimeout(done, 1150));
  const data = await get(
    "https://kenkoooo.com/atcoder/resources/contests.json",
  );
  if (!Array.isArray(data)) throw Error();
  if (request === fetch) calendar = { data, until: Date.now() + 3600000 };
  return data;
}
function breakdown(labels) {
  const counts = new Map();
  for (const label of labels) {
    if (typeof label !== "string" || label.length > 60 || !label.trim())
      continue;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10);
}
export async function snapshot(name, handle, request = fetch, at = Date.now()) {
  if (
    !/^[\w.-]{1,64}$/.test(handle) ||
    /^\.{1,2}$/.test(handle) ||
    !publicSources.includes(name)
  )
    throw new Validation("Check the platform and username.");
  const options = {
    signal: AbortSignal.timeout(9000),
    redirect: "error",
    headers: { "User-Agent": "SkillTrail-KIT", Accept: "application/json" },
  };
  async function get(url) {
    const res = await request(url, options);
    if (!res.ok) throw Error();
    return res.json();
  }
  const today = kitDay(at);
  function dates(values) {
    return normalDays(
      values
        .filter((t) => Number.isFinite(t) && t > 0 && t <= at)
        .map((t) => kitDay(t)),
      today,
    );
  }
  async function practice() {
    if (name === "GitHub") {
      const base = "https://api.github.com/users/" + encodeURIComponent(handle);
      const info = await get(base);
      if (
        info.login?.toLowerCase() !== handle.toLowerCase() ||
        !Number.isSafeInteger(info.public_repos) ||
        info.public_repos < 0
      )
        throw Error();
      const pushes = [];
      const projects = new Set();
      let events = 0;
      for (let page = 1; page <= 3; page++) {
        const rows = await get(
          base + "/events/public?per_page=100&page=" + page,
        );
        if (!Array.isArray(rows)) throw Error();
        events += rows.length;
        for (const event of rows) {
          if (
            event.type !== "PushEvent" ||
            event.public !== true ||
            event.actor?.login?.toLowerCase() !== handle.toLowerCase()
          )
            continue;
          const time = Date.parse(event.created_at);
          if (!Number.isFinite(time)) throw Error();
          if (time >= at - 30 * dayMs && time <= at) {
            pushes.push(time);
            const full = event.repo?.name;
            if (
              typeof full === "string" &&
              /^[a-zA-Z0-9-]{1,39}\/[\w.-]{1,100}$/.test(full) &&
              !/^\.{1,2}$/.test(full.split("/")[1])
            )
              projects.add(full);
          }
        }
        if (rows.length < 100) break;
      }
      return {
        at,
        repositories: info.public_repos,
        projects: [...projects].slice(0, 12),
        pushes: pushes.length,
        lastActivityAt: pushes.length ? Math.max(...pushes) : undefined,
        window: events,
        days: dates(pushes),
      };
    }
    if (name === "AtCoder") {
      const start = ((today - 29) * dayMs - istOffset) / 1000;
      const feed = (from) =>
        get(
          "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?" +
            new URLSearchParams({ user: handle, from_second: String(from) }),
        );
      const rows = await feed(start);
      if (!Array.isArray(rows) || rows.some((x) => x.user_id !== handle))
        throw Error();
      const limited = rows.length >= 500;
      // The feed starts at the oldest requested time. If it fills, also
      // sample today so active students don't get stuck on an older page.
      if (limited && rows.every((x) => Number.isSafeInteger(x.id))) {
        const midnight = (today * dayMs - istOffset) / 1000;
        const newest = Math.max(...rows.map((r) => r.epoch_second));
        if (request === fetch)
          await new Promise((done) => setTimeout(done, 1150));
        const recent = await feed(Math.max(newest, midnight));
        if (
          !Array.isArray(recent) ||
          recent.some(
            (x) => x.user_id !== handle || !Number.isSafeInteger(x.id),
          )
        )
          throw Error();
        rows.push(...recent);
      }
      const items = publicSubmissions(rows, handle, at, start);
      return {
        at,
        limited,
        ...activityMetrics(items, at),
        days: dates(items.filter((i) => i.ok).map((i) => i.at)),
        items,
        start,
      };
    }
    const { status, result } = await get(
      "https://codeforces.com/api/user.status?" +
        new URLSearchParams({ handle, from: "1", count: "1000" }),
    );
    if (status !== "OK" || !Array.isArray(result)) throw Error();
    const items = publicSubmissions(result, handle, at);
    const accepted = items.filter((i) => i.ok).map((i) => i.row);
    const unique = new Map(
      items.filter((i) => i.ok).map((i) => [i.key, i.row.problem]),
    );
    return {
      at,
      ...activityMetrics(items, at),
      limited: result.length >= 1000,
      rounds: codeforcesRounds(
        items.map((i) => i.row),
        handle,
        at,
      ),
      languages: breakdown(accepted.map((a) => a.programmingLanguage)),
      topics: breakdown(
        [...unique.values()].flatMap((p) =>
          Array.isArray(p.tags) ? p.tags : [],
        ),
      ),
      days: dates(accepted.map((x) => x.creationTimeSeconds * 1000)),
    };
  }
  async function contestHistory() {
    if (name === "GitHub") return [];
    // Codeforces limits requests to one per two seconds. The server
    // reserves both request slots before starting a refresh.
    if (name === "Codeforces" && request === fetch)
      await new Promise((done) => setTimeout(done, 2150));
    const endpoint =
      name === "Codeforces"
        ? "https://codeforces.com/api/user.rating?" +
          new URLSearchParams({ handle })
        : "https://atcoder.jp/users/" +
          encodeURIComponent(handle) +
          "/history/json";
    return ratedRounds(name, handle, await get(endpoint), at);
  }
  const [activity, history] = await Promise.allSettled([
    practice(),
    contestHistory(),
  ]);
  if (
    activity.status === "rejected" &&
    (name === "GitHub" ||
      history.status === "rejected" ||
      !history.value.length)
  ) {
    throw new Validation(
      name +
        " did not return public activity for that handle. Check the username or try later. Your previous snapshot is unchanged.",
    );
  }
  const { items, start, ...data } =
    activity.status === "fulfilled"
      ? activity.value
      : { at, days: [], practiceFailed: true };
  if (name === "GitHub") return data;
  let rounds = history.status === "fulfilled" ? history.value : [];
  if (
    name === "AtCoder" &&
    items?.length &&
    !data.limited &&
    rounds.some((r) => r.at >= start * 1000) &&
    items.some((i) => i.contest)
  ) {
    try {
      rounds = enrichAtCoder(
        rounds,
        items,
        await atCoderCalendar(get, request),
        start,
      );
    } catch {
      /* Keep standings if the optional contest calendar is delayed. */
    }
  }
  return {
    ...data,
    rounds: [...rounds, ...(data.rounds || [])],
    historyFailed: history.status === "rejected",
  };
}
