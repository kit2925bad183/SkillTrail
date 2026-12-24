// The browser and API use the same list. No external passwords or tokens are collected.
export const directory = [
  ["CodeChef", "www.codechef.com", "/users/", "/practice", "Practice"],
  ["Codeforces", "codeforces.com", "/profile/", "/problemset", "Problems"],
  ["LeetCode", "leetcode.com", "/u/", "/problemset/", "Problems"],
  ["HackerRank", "www.hackerrank.com", "/profile/", "/domains", "Practice"],
  ["Codolio", "codolio.com", "/profile/", "/", "Dashboard"],
  ["GitHub", "github.com", "/", "/explore", "Explore"],
  ["HackerEarth", "www.hackerearth.com", "/@", "/challenges/", "Challenges"],
  [
    "GeeksforGeeks",
    "www.geeksforgeeks.org",
    "/profile/",
    "/explore",
    "Practice",
  ],
  ["AtCoder", "atcoder.jp", "/users/", "/contests/", "Contests"],
  ["Kaggle", "www.kaggle.com", "/", "/learn", "Learn"],
  [
    "Skill India",
    "www.skillindiadigital.gov.in",
    "",
    "/free-online-courses",
    "Courses",
  ],
  ["NPTEL", "nptel.ac.in", "", "/courses", "Courses"],
  ["Unstop", "unstop.com", "/u/", "/hackathons", "Hackathons"],
  ["Devfolio", "devfolio.co", "/@", "/hackathons", "Hackathons"],
];
export const names = directory.map((p) => p[0]);
export function destination(name, handle = "", link = "") {
  const p = directory.find((x) => x[0] === name);
  if (!p) return null;
  const [, host, path, resource, label] = p;
  const root = "https://" + host;
  const valid = /^[\w.-]{1,64}$/.test(handle) && !/^\.{1,2}$/.test(handle);
  let profile = path && valid ? root + path + encodeURIComponent(handle) : "";
  if (link) {
    try {
      const url = new URL(link);
      if (
        !valid ||
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        url.hostname.replace(/^www\./, "") !== host.replace(/^www\./, "") ||
        url.pathname === "/" ||
        url.search ||
        url.hash ||
        (profile &&
          url.pathname.replace(/\/+$/, "").toLowerCase() !==
            new URL(profile).pathname.toLowerCase())
      )
        return null;
      profile = url.href;
    } catch {
      return null;
    }
  }
  return { root, profile, content: root + resource, label };
}

// Profile URLs are identifiers. Only a validated handle goes to the fixed API
// endpoints. Never request a student-supplied URL or store a share token.
export function resolveProfile(name, input = "", link = "") {
  const row = directory.find(([n]) => n === name);
  if (!row) return null;
  const [, host, prefix] = row;
  const raw = input.trim();
  const looksLikeUrl = raw.includes("/");
  const profile = looksLikeUrl ? raw : !raw ? link : "";
  let handle = raw.replace(/^@/, "");
  if (profile) {
    if (!prefix || /[\\\s]|\.{2}\//.test(profile)) return null;
    try {
      const url = new URL(
        profile.includes("://") ? profile : "https://" + profile,
      );
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.port ||
        url.hostname.replace(/^www\./, "") !== host.replace(/^www\./, "") ||
        !url.pathname.startsWith(prefix)
      )
        return null;
      handle = url.pathname.slice(prefix.length).replace(/\/$/, "");
    } catch {
      return null;
    }
  }
  if (!/^[\w.-]{1,64}$/.test(handle) || /^\.{1,2}$/.test(handle)) return null;
  const site = destination(name, handle, raw ? link : "");
  if (!site) return null;
  return { handle, link: profile ? site.profile : link };
}
export const contestSources = ["CodeChef", "LeetCode"];
