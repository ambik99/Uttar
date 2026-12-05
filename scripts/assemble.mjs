// Puts the built site together in dist/, the folder Cloudflare serves. Everything
// is under uttar/ (docs/adr/0004): the Landing Page (apps/landing, Astro) at
// uttar/, the app (apps/app, React) at uttar/app/, and the checked Chapter Notes
// (content/notes/*.json) at uttar/notes/, with an index.json per Subject listing
// the slugs of its Chapters that have notes.

import { cp, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";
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

// The index the Notes tab reads first. The notes files are checked by the unit
// tests (packages/content/src/notesFiles.test.ts), not here.
for (const entry of await readdir(path("content/notes"), { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const subjectId = entry.name;
  const slugs = (await readdir(path(`content/notes/${subjectId}`)))
    .filter((name) => extname(name) === ".json")
    .map((name) => basename(name, ".json"))
    .sort();
  const index = { version: 1, subjectId, slugs };
  await writeFile(`${SITE}/notes/${subjectId}/index.json`, `${JSON.stringify(index, null, 2)}\n`);
}

console.log("Assembled dist/uttar/ (Landing Page, app at app/, Chapter Notes at notes/).");
