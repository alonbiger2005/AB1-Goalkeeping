// Tiny static server for the assistant test fixtures (no Next.js, no database).
//   /assistant/*  -> public/assistant/*
//   /api/*        -> 404 (tests mock /api/assistant with page.route)
//   everything else -> tests/assistant/fixtures/*
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");
const assets = path.resolve(here, "../../public/assistant");
const port = Number(process.argv[2] || 4790);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

/** The React fixture is bundled on request with the esbuild that tsx/vitest
 * already install; the React test is skipped when esbuild isn't available. */
let reactBundle = null;
async function bundleReactFixture() {
  if (reactBundle) return reactBundle;
  const { build } = await import("esbuild");
  const out = await build({
    entryPoints: [path.join(fixtures, "react-form.tsx")],
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    minify: true,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  reactBundle = out.outputFiles[0].text;
  return reactBundle;
}

http
  .createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
    if (pathname === "/react-form.js") {
      try {
        const js = await bundleReactFixture();
        res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
        res.end(js);
      } catch (e) {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end(`React fixture unavailable: ${e instanceof Error ? e.message : e}`);
      }
      return;
    }
    if (pathname.startsWith("/api/")) {
      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false }));
      return;
    }
    const base = pathname.startsWith("/assistant/") ? assets : fixtures;
    const rel = pathname.startsWith("/assistant/") ? pathname.slice("/assistant/".length) : pathname === "/" ? "index.html" : pathname.slice(1);
    const file = path.resolve(base, rel);
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, "127.0.0.1", () => console.log(`assistant fixtures on http://127.0.0.1:${port}`));
