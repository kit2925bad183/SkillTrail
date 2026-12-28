import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { defineConfig } from "vite";

// Pin only the common, public HTML and its critical assets to this exact
// release. No portal paths, configuration, records, or API URLs are included.
function buildShell() {
  const html = readFileSync("dist/index.html", "utf8");
  const paths = [
    "/index.html",
    ...Array.from(
      html.matchAll(/(?:href|src)="(\/assets\/[\w.-]+\.(?:js|css))"/g),
      (m) => m[1],
    ),
    "/brand/mark-128.png",
    "/brand/campus-flight.webp",
    "/brand/kit.webp",
    "/brand/fonts/DMSans_400Regular.ttf",
    "/brand/fonts/DMSans_700Bold.ttf",
  ];
  const hash = (data) => createHash("sha256").update(data).digest("base64");
  const files = Object.fromEntries(
    paths.map((path) => [path, "sha256-" + hash(readFileSync("dist" + path))]),
  );
  const js = readFileSync("public/sw.js", "utf8");
  const version = hash(JSON.stringify(files)).slice(0, 20);
  writeFileSync(
    "dist/sw.js",
    js.replace(
      "const shell = null;",
      "const shell = " + JSON.stringify({ version, files }) + ";",
    ),
  );
}

export default defineConfig({
  server: { proxy: { "/api": "http://127.0.0.1:4178" } },
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks: {
          framework: ["react", "react-dom/client", "react/jsx-runtime"],
        },
      },
    },
  },
  plugins: [
    {
      name: "skilltrail-public-shell",
      apply: "build",
      writeBundle: { order: "post", handler: buildShell },
    },
  ],
});
