import { ratedRounds, codeforcesRounds } from "./results.mjs";
import { Validation } from "./campus.mjs";
import {
  dayMs,
  istOffset,
  kitDay,
  normalDays,
  publicSources,
} from "./streaks.mjs";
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
          if (time >= at - 30 * dayMs && time <= at) pushes.push(time);
        }
        if (rows.length < 100) break;
      }
      return {
        at,
        repositories: info.public_repos,
        pushes: pushes.length,
        window: events,
        days: dates(pushes),
      };
    }
    if (name === "AtCoder") {
      const start = ((today - 29) * dayMs - istOffset) / 1000;
      const rows = await get(
        "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?" +
          new URLSearchParams({ user: handle, from_second: String(start) }),
      );
      if (!Array.isArray(rows)) throw Error();
      const accepted = rows.filter(
        (r) =>
          r.result === "AC" &&
          r.user_id === handle &&
          Number.isSafeInteger(r.epoch_second) &&
          r.epoch_second >= start &&
          r.epoch_second * 1000 <= at,
      );
      if (
        rows.some(
          (x) => x.user_id !== handle || !Number.isSafeInteger(x.epoch_second),
        )
      )
        throw Error();
      return {
        at,
        window: rows.length,
        limited: rows.length >= 500,
        solved: new Set(accepted.map((x) => x.problem_id)).size,
        days: dates(accepted.map((x) => x.epoch_second * 1000)),
      };
    }
    const { status, result } = await get(
      "https://codeforces.com/api/user.status?" +
        new URLSearchParams({ handle, from: "1", count: "1000" }),
    );
    if (status !== "OK" || !Array.isArray(result)) throw Error();
    const accepted = result.filter(
      (x) =>
        x.verdict === "OK" &&
        x.creationTimeSeconds > 0 &&
        x.creationTimeSeconds * 1000 <= at,
    );
    if (accepted.some((x) => !Number.isSafeInteger(x.creationTimeSeconds)))
      throw Error();
    return {
      at,
      window: result.length,
      limited: result.length >= 1000,
      rounds: codeforcesRounds(result, handle, at),
      solved: new Set(
        accepted.map(
          (x) =>
            (x.problem.contestId ?? x.problem.name) + "-" + x.problem.index,
        ),
      ).size,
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
  const data =
    activity.status === "fulfilled"
      ? activity.value
      : { at, days: [], practiceFailed: true };
  if (name === "GitHub") return data;
  return {
    ...data,
    rounds: [
      ...(history.status === "fulfilled" ? history.value : []),
      ...(data.rounds || []),
    ],
    historyFailed: history.status === "rejected",
  };
}
