self.addEventListener("push", (e) => {
  let data = e.data?.json() || {};
  e.waitUntil(
    self.registration.showNotification(data.title || "SkillTrail", {
      body: "Open your inbox for details.",
      tag: data.tag,
      data: { inbox: data.inbox },
      icon: "/brand/app-192.png",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const path = e.notification.data?.inbox;
  const valid =
    typeof path === "string" &&
    /^\/(student\.platform|s\/[A-Za-z0-9_-]+)#Inbox$/.test(path);
  e.waitUntil(
    self.clients.openWindow(valid ? path : "/student.platform#Inbox"),
  );
});

// Vite supplies a release-specific allowlist. Navigation responses, API
// traffic and private role manifests are never written to the cache.
const shell = null;
const prefix = "skilltrail-shell-";
const cacheName = prefix + shell?.version;
const render = self.location.hostname.endsWith(".onrender.com");
if (shell) {
  self.addEventListener("install", (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(cacheName);
        // Integrity rejects gateway HTML, redirects, and mixed deployments.
        await cache.addAll(
          Object.entries(shell.files).map(
            ([path, integrity]) =>
              new Request(path, {
                integrity,
                credentials: "omit",
                redirect: "error",
                referrerPolicy: "no-referrer",
              }),
          ),
        );
        await self.skipWaiting();
      })(),
    );
  });
}
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      if (shell) {
        const old = (await caches.keys()).filter(
          (key) => key.startsWith(prefix) && key !== cacheName,
        );
        await Promise.all(old.map((key) => caches.delete(key)));
      }
      await self.clients.claim();
    })(),
  ),
);
async function cached(path) {
  try {
    return await caches.match(path, { cacheName });
  } catch {
    return undefined;
  }
}
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Earlier owner bookmarks used a public numeric release marker. Serve the
  // same shell for those visits while still excluding all auth parameters.
  const releaseBookmark = url.pathname === "/setup" && /^\?release=\d{1,6}$/.test(url.search);
  if (url.origin !== self.location.origin || (url.search && !releaseBookmark)) return;
  if (shell && request.mode !== "navigate" && shell.files[url.pathname]) {
    event.respondWith(
      cached(url.pathname).then((hit) => hit || fetch(request)),
    );
    return;
  }
  if (
    request.mode !== "navigate" ||
    request.destination !== "document" ||
    !/^\/(?:setup|student\.platform|s\/[a-zA-Z0-9_-]+)?$/.test(url.pathname)
  )
    return;
  event.respondWith(
    (async () => {
      if (self.navigator?.onLine === false) return waitingPage();
      if (shell && request.cache !== "reload") {
        const hit = await cached("/index.html");
        if (hit) return hit;
      }
      return render
        ? openPortal(request)
        : fetch(request).catch(() => waitingPage());
    })(),
  );
});

async function openPortal(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const page = await fetch(request, { signal: controller.signal });
    if (![502, 503, 504].includes(page.status)) return page;
  } catch {
    // A timed-out or offline visit can still display the local retry screen.
  } finally {
    clearTimeout(timer);
  }
  return waitingPage();
}

function waitingPage() {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Connecting to SkillTrail</title>
<style nonce="${nonce}">
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:linear-gradient(140deg,#e6f9f3,#f0f5fc);color:#112f40;font:16px/1.55 system-ui,sans-serif}
main{width:min(100%,430px);background:white;border:1px solid #d7e7e4;border-radius:24px;padding:clamp(22px,6vw,36px);box-shadow:0 16px 60px #09473f10}
header{display:flex;align-items:center;gap:10px;color:#007965;font-size:21px;font-weight:750}
svg{width:36px;height:36px}
h1{font-size:26px;line-height:1.2;letter-spacing:-.6px;margin:26px 0 12px}
p{color:#476371;margin:0 0 22px}
progress{width:100%;height:9px;accent-color:#087964;margin-bottom:18px}
button{border:0;border-radius:12px;background:#007965;color:white;padding:13px 20px;font:inherit;font-weight:650;width:100%;cursor:pointer}
</style>
</head>
<body><main>
<header><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="11" fill="currentColor"/><path d="M8 24h7v-6h6v-6h7" fill="none" stroke="white" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>SkillTrail</header>
<h1>Connecting to your portal</h1>
<p role="status">${render ? "The server may be waking up. This page will retry automatically for up to 90 seconds." : "Check your internet connection and try again. Your campus data needs a connection."}</p>
<progress aria-label="Waiting for the server"></progress>
<button type="button">Try again now</button>
</main>
<script nonce="${nonce}">
const key = "skilltrail-recovery";
const end = Date.now() + 90000;
const statusText = document.querySelector("p");
const button = document.querySelector("button");
let stopped = false;
button.onclick = () => {
  stopped = true;
  try { sessionStorage.removeItem(key); } catch {}
  location.reload();
};
function stop() {
  stopped = true;
  document.querySelector("h1").textContent = "Still unable to connect";
  document.querySelector("progress").hidden = true;
  statusText.textContent = "Check your connection and try again in a moment. You do not need to reset your password.";
}
async function check() {
  if (stopped) return;
  if (Date.now() >= end) return stop();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(8000, end - Date.now()));
  try {
    const response = await fetch("/healthz", {
      cache: "no-store", credentials: "omit", redirect: "error", signal: controller.signal
    });
    if (response.ok && (await response.text()).trim() === "ok" && !stopped) {
      // Do not loop on a healthy probe with a failing portal route.
      try { sessionStorage.setItem(key, String(Date.now())); } catch { return stop(); }
      stopped = true;
      location.reload();
      return;
    }
  } catch {} finally { clearTimeout(timer); }
  if (!stopped) setTimeout(check, Math.max(0, Math.min(5000, end - Date.now())));
}
if (!navigator.onLine || !${render}) {
  document.querySelector("h1").textContent = "Unable to connect";
  statusText.textContent = "Reconnect to the internet to open SkillTrail. Your campus data stays on the server.";
  document.querySelector("progress").hidden = true;
  window.addEventListener("online", () => location.reload(), { once: true });
} else {
  try {
    if (Date.now() - Number(sessionStorage.getItem(key)) < 120000) stop();
    else setTimeout(check, 3000);
  } catch { stop(); }
}
</script></body></html>`,
    {
      status: 503,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
      },
    },
  );
}
