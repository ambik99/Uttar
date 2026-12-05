// Puts the built site together in dist/, the folder Cloudflare serves. Everything
// is under uttar/ (docs/adr/0004): the Landing Page (apps/landing, Astro) at
// uttar/, the app (apps/app, React) at uttar/app/, and the checked Chapter Notes
// (content/notes/*.json) at uttar/notes/.

import { cp, mkdir, rm, stat } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";

const path = (relative) => fileURLToPath(new URL(`../${relative}`, import.meta.url));
const DIST = path("dist");
const SITE = `${DIST}/uttar`;

async function mustExist(folder, hint) {
  try {
    await stat(folder);
  } catch {
    throw new Error(`${folder} is missing. ${hint}`);
  }
}

await rm(DIST, { recursive: true, force: true });

await mustExist(path("apps/landing/dist"), "Run `npm run build`.");
await cp(path("apps/landing/dist"), SITE, { recursive: true });

await mustExist(path("apps/app/dist"), "Run `npm run build`.");
await cp(path("apps/app/dist"), `${SITE}/app`, { recursive: true });

// Only the notes files themselves: folders and .json files.
await mkdir(`${SITE}/notes`, { recursive: true });
await cp(path("content/notes"), `${SITE}/notes`, {
  recursive: true,
  filter: async (source) => (await stat(source)).isDirectory() || extname(source) === ".json",
});

console.log("Assembled dist/uttar/ (Landing Page, app at app/, Chapter Notes at notes/).");
