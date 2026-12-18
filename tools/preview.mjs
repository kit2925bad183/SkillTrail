// Standalone loopback demo. No real accounts, credential loading, database or external delivery.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { resolve, extname, sep } from "node:path";
import { act, assert, view, Validation, tick } from "../server/campus.mjs";

import { sampleCampus } from "../server/sample.mjs";

const root = fileURLToPath(new URL("../dist", import.meta.url));
const routeNames = {
  admin: "Administrator",
  principal: "Principal",
  dean: "Dean",
  hod: "HoD",
  teacher: "Teacher",
  rep: "Class Rep",
  student: "Student",
};
const pages = Object.entries(routeNames).map(([slug, role]) => ({
  role,
  href: "/preview/" + slug,
}));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".csv": "text/csv",
};
export function createTour() {
  let campus = sampleCampus(true);
  const files = new Map();
  function run(b) {
    const page = pages.find((c) => c.href === b.tourPath);
    if (b.op === "config")
      return {
        tour: true,
        pages,
        role: page?.role || "",
        signedIn: !!page,
        channels: { email: false, sms: false, push: "" },
      };
    if (b.op === "resetTour") {
      campus = sampleCampus(true);
      files.clear();
      return { ok: true };
    }
    assert(page, "Choose a role on the preview page.");
    const d = structuredClone(campus);
    const choices = pages.map((p) => {
      const x = d.members.find(
        (x) => x.role === p.role && x.active && x.account,
      );
      assert(x, "Restart the sample campus to restore all roles.");
      return { ...p, id: x.id, name: x.name, college: d.label };
    });
    const m = d.members.find(
      (x) => x.id === choices.find((x) => x.role === page.role).id,
    );
    assert(
      !b.actor || b.actor === m.id,
      "The preview was reset. Reload this dashboard.",
    );
    const message =
      "This action needs the real app. The preview uses fictional records and cannot send messages.";
    assert(
      typeof b.op === "string" &&
        ![
          "login",
          "setup",
          "demo",
          "reset",
          "join",
          "emailCode",
          "changePassword",
          "sync",
          "logout",
          "switch",
        ].includes(b.op),
      message,
    );
    assert(
      !b.packed &&
        !b.sendEmail &&
        !(b.op === "prefs" && (b.email || b.push || b.sms)),
      message,
    );
    if (["access", "deleteAccount"].includes(b.op))
      assert(
        !choices.some((x) => x.id === b.id),
        "Keep all seven example roles available for the tour.",
      );
    tick(d);
    assert(b.op !== "whatsapp", "This channel is disabled.");
    delete b.whatsapp;
    if (b.op === "file") {
      const file = files.get(b.id);
      assert(
        file &&
          view(d, m).events.some((e) =>
            [...e.rows, e.mine].some((r) => r?.file === b.id),
          ),
        "This attachment is unavailable.",
      );
      return { file };
    }
    if (["invite", "renew", "import"].includes(b.op)) {
      b.starterHash = b.starter ? "preview-only" : undefined;
      delete b.starter;
      if (b.op === "import" && !b.preview)
        assert(
          b.starterHash,
          "Use a made-up temporary password for the preview.",
        );
    }
    const result = b.op === "load" ? {} : act(d, m, b);
    if (b.op === "import" && b.preview) return result;
    if (result.store) {
      assert(files.size < 12, "Reset the preview to clear sample attachments.");
      files.set(result.store.id, result.store.body);
      delete result.store;
    }
    if (result.removal) {
      for (const f of result.removal.files) files.delete(f);
      delete result.removal;
    }
    const data = {
      ...view(d, m),

      tour: true,
      choices,
    };
    campus = d;
    return { ...result, data };
  }
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    try {
      const hosts = ["127.0.0.1", "localhost"].map(
        (name) => name + ":" + req.socket.localPort,
      );
      assert(hosts.includes(req.headers.host));
      const origin = "http://" + req.headers.host;
      const path = new URL(req.url, origin).pathname;
      if (path === "/api") {
        res.setHeader("Content-Type", "application/json");
        assert(
          req.method === "POST" &&
            req.headers["x-skilltrail"] === "web" &&
            (!req.headers.origin || req.headers.origin === origin),
        );
        let n = 0;
        const data = [];
        for await (const buf of req) {
          n += buf.length;
          assert(n < 3000000, "File too large.");
          data.push(buf);
        }
        res.end(JSON.stringify(run(JSON.parse(Buffer.concat(data)))));
        return;
      }
      const index = path === "/" || pages.some((x) => x.href === path);
      const file = resolve(root, index ? "index.html" : "." + path);
      if (
        req.method !== "GET" ||
        !file.startsWith(root + sep) ||
        !types[extname(file)] ||
        (!index &&
          !/^\/(assets\/|brand\/|platforms\/|Class-roster\.docx$)/.test(path))
      ) {
        res.writeHead(404).end();
        return;
      }
      const bytes = readFileSync(file);
      res.setHeader("Content-Type", types[extname(file)]);
      res.end(bytes);
    } catch (e) {
      const status =
        e.code === "ENOENT" ? 404 : e instanceof Validation ? 400 : 500;
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          error:
            status === 400
              ? e.message
              : "Preview unavailable. Check that the complete package is extracted.",
        }),
      );
    }
  });
}
if (
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
  const server = createTour();
  server.on("error", () => {
    console.error(
      "The preview port is busy. Close the previous preview window before restarting.",
    );
    process.exitCode = 1;
  });
  server.listen(4179, "127.0.0.1", () => {
    const origin = "http://127.0.0.1:4179";
    console.log(
      "SkillTrail    /    KIT role preview\n\nOpen all roles   " +
        origin +
        "\n",
    );
    for (const p of pages) console.log(p.role.padEnd(18) + origin + p.href);
    console.log(
      "\nUse sample data only. Keep this window running. Press Ctrl+C to stop.",
    );
    if (process.argv.includes("--open") && process.platform === "win32") {
      const opener = spawn(
        process.env.ComSpec || "cmd.exe",
        ["/d", "/c", "start", "", origin],
        { windowsHide: true, stdio: "ignore" },
      );
      opener.on("error", () => console.log("Open the address above."));
      opener.unref();
    }
  });
}
