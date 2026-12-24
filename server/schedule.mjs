// Public dates only. The single upstream request never contains campus data,
// account names or the student's cookies. Keep it outside the write queue.
const source = "https://contest-hive.vercel.app/api/all";
const routes = {
  codechef: ["CodeChef", /^https:\/\/(?:www\.)?codechef\.com\/[\w-]+\/?$/],
  leetcode: [
    "LeetCode",
    /^https:\/\/(?:www\.)?leetcode\.com\/contest\/[\w-]+\/?$/,
  ],
  codeforces: ["Codeforces", /^https:\/\/codeforces\.com\/contest\/\d+\/?$/],
  atcoder: ["AtCoder", /^https:\/\/atcoder\.jp\/contests\/[\w-]+\/?$/],
  hackerrank: [
    "HackerRank",
    /^https:\/\/(?:www\.)?hackerrank\.com\/contests\/[\w-]+\/?$/,
  ],
  hackerearth: [
    "HackerEarth",
    /^https:\/\/(?:www\.)?hackerearth\.com\/challenges\/(?:[\w-]+\/){0,2}[\w-]+\/?$/,
  ],
};
const hour = 3600000;
const utc = (s) =>
  typeof s === "string" && /Z$/.test(s) ? Date.parse(s) : NaN;

export function readSchedule(feed, now) {
  const updated = utc(feed?.lastUpdated);
  if (
    feed?.ok !== true ||
    !feed.data ||
    !(updated <= now + 300000 && updated >= now - 24 * hour)
  )
    throw Error("Schedule unavailable");
  const seen = new Set(),
    events = [];
  let sources = 0;
  for (const [key, [platform, allowed]] of Object.entries(routes)) {
    const rows = feed.data[key];
    if (!Array.isArray(rows)) continue;
    sources++;
    for (const r of rows) {
      const starts = utc(r?.startTime),
        ends = utc(r?.endTime);
      if (
        !(starts > 0 && starts < ends && ends > now) ||
        typeof r.title !== "string" ||
        !r.title.trim() ||
        typeof r.url !== "string" ||
        r.url.length > 250 ||
        !allowed.test(r.url)
      )
        continue;
      const id = r.url.replace(/\/$/, "").replace("://www.", "://");
      if (seen.has(id)) continue;
      seen.add(id);
      events.push({
        id,
        starts,
        ends,
        platform,
        type: "Coding contest",
        title: r.title.trim().slice(0, 160),
        link: r.url,
        external: true,
      });
    }
  }
  if (!sources) throw Error("Missing platforms");
  return {
    events: events.sort((a, b) => a.starts - b.starts),
    updated,
    partial: sources < Object.keys(routes).length,
  };
}

async function download(request, now) {
  const response = await request(source, {
    redirect: "error",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(4500),
  });
  if (!response.ok || !response.body) throw Error("No calendar");
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > 512 * 1024) throw Error("Oversized calendar");
    chunks.push(chunk);
  }
  return readSchedule(JSON.parse(Buffer.concat(chunks).toString("utf8")), now);
}

// Share the result and concurrent fetches within one server process. A failed
// refresh may use a recently checked schedule with an explicit warning.
export function calendarCache(request = fetch, clock = Date.now) {
  let cached,
    pending,
    retryAt = 0,
    failed = false;
  return async () => {
    const now = clock();
    if (now >= retryAt) {
      pending ??= download(request, now)
        .then((result) => {
          cached = result;
          failed = false;
        })
        .catch(() => {
          failed = true;
        })
        .finally(() => {
          retryAt = clock() + (failed ? 60000 : 10 * 60000);
          pending = null;
        });
      await pending;
    }
    if (!cached || cached.updated < now - 24 * hour)
      return { events: [], unavailable: true };
    return {
      ...cached,
      stale: failed,
      events: cached.events.filter((e) => e.ends > now),
    };
  };
}
export const contestSchedule = calendarCache();
