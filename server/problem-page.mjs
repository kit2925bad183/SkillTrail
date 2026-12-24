// Canonical problem pages only. Never store query strings, submissions or tracking parameters.
const routes = [
  ["LeetCode", "leetcode.com", /^\/problems\/([\w-]+)(?:\/description)?$/],
  ["CodeChef", "codechef.com", /^\/problems\/[\w-]+$/],
  [
    "Codeforces",
    "codeforces.com",
    /^\/(?:problemset\/problem\/\d+\/\w+|contest\/\d+\/problem\/\w+)$/,
  ],
  ["AtCoder", "atcoder.jp", /^\/contests\/[\w-]+\/tasks\/[\w-]+$/],
  ["GeeksforGeeks", "geeksforgeeks.org", /^\/problems\/[\w-]+(?:\/\d+)?$/],
  ["HackerRank", "hackerrank.com", /^\/challenges\/[\w-]+(?:\/problem)?$/],
  [
    "HackerEarth",
    "hackerearth.com",
    /^\/practice\/[\w/-]+\/algorithm\/[\w-]+$/,
  ],
];
export function problemPage(value) {
  if (typeof value !== "string" || value.length > 800) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.port || url.username || url.password)
      return null;
    const host = url.hostname.replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "");
    const found = routes.find(
      ([, site, pattern]) => site === host && pattern.test(path),
    );
    if (!found) return null;
    const platform = String(found[0]);
    const canonical =
      platform === "Codeforces"
        ? path.replace(
            /^\/contest\/(\d+)\/problem\//,
            "/problemset/problem/$1/",
          )
        : platform === "LeetCode"
          ? path.replace(/\/description$/, "") + "/"
          : platform === "HackerRank"
            ? path.replace(/\/problem$/, "") + "/problem"
            : path;
    const prefix = [
      "CodeChef",
      "HackerRank",
      "HackerEarth",
      "GeeksforGeeks",
    ].includes(platform)
      ? "www."
      : "";
    return { platform, url: "https://" + prefix + host + canonical };
  } catch {
    return null;
  }
}
export const levels = ["Easy", "Medium", "Hard"];
