// activeTab applies only after a user opens this popup. No background
// collection, persistent storage, page content, credentials or content scripts.
chrome.tabs.query({ currentWindow: true, active: true }).then(([tab]) => {
  if (!tab?.url) return;
  const u = new URL(tab.url);
  const host = u.hostname.replace(/^www\./, "");
  const sites = {
    "leetcode.com": /^\/problems\/[\w-]+/,
    "codechef.com": /^\/problems\/[\w-]+/,
    "codeforces.com":
      /^\/(?:problemset\/problem\/\d+\/\w+|contest\/\d+\/problem\/\w+)/,
    "atcoder.jp": /^\/contests\/[\w-]+\/tasks\/[\w-]+/,
    "geeksforgeeks.org": /^\/problems\/[\w-]+(?:\/\d+)?/,
    "hackerrank.com": /^\/challenges\/[\w-]+\/problem/,
    "hackerearth.com": /^\/practice\/[\w/-]+\/algorithm\/[\w-]+/,
  };
  const path = Object.hasOwn(sites, host) && u.pathname.match(sites[host])?.[0];
  if (!path || u.protocol !== "https:" || u.username || u.password || u.port)
    return;
  const btn = document.querySelector("button");
  document.querySelector("#status").textContent =
    "Review this " +
    host +
    " problem in the KIT student portal. You decide whether to save it.";
  btn.disabled = false;
  btn.onclick = () =>
    chrome.tabs.create({
      url:
        "https://skill-trail-theta.vercel.app/student.platform#question=" +
        encodeURIComponent(u.origin + path),
    });
});
