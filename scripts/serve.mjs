// Minimal static server that serves dist/ the way Cloudflare does: files by
// path, a folder's index.html for folder URLs, and a redirect to add the
// trailing slash to a folder URL (html_handling "auto-trailing-slash", a 307).
// Like the Worker, it redirects / to /uttar/ (a 302). No dependencies; /uttar/api/* is not
// served here (use `npm run dev` for the Worker).
//
// Usage: node scripts/serve.mjs [port]
//   port defaults to the PORT env or 4173.

import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SITE_ROOT = resolve(fileURLToPath(new URL("../dist", import.meta.url)));
const PORT = Number(process.argv[2] || process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};

/** The file to send, a redirect to the folder URL, or null for "not found". */
async function resolvePath(pathname) {
  const decoded = decodeURIComponent(pathname);
  const candidate = normalize(join(SITE_ROOT, decoded));
  if (candidate !== SITE_ROOT && !candidate.startsWith(SITE_ROOT + sep)) return null;
  try {
    const info = await stat(candidate);
    if (info.isDirectory()) {
      const index = join(candidate, "index.html");
      await stat(index);
      return pathname.endsWith("/") ? { file: index } : { redirect: `${pathname}/` };
    }
    return { file: candidate };
  } catch {
    return null;
  }
}

createServer(async (req, res) => {
  const pathname = (req.url || "/").split("?")[0];
  const found = pathname === "/" ? { redirect: "/uttar/", status: 302 } : await resolvePath(pathname);
  if (!found) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  if (found.redirect) {
    res.writeHead(found.status ?? 307, { location: found.redirect });
    res.end();
    return;
  }
  const body = await readFile(found.file);
  res.writeHead(200, {
    "content-type": TYPES[extname(found.file)] || "application/octet-stream",
    "cache-control": "no-cache",
  });
  res.end(body);
}).listen(PORT, () => {
  console.log(`Serving ${SITE_ROOT} at http://localhost:${PORT}/uttar/`);
});
