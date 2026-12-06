// Fetching Chapter Notes from /uttar/notes/ and keeping them for offline use
// (CONTEXT.md: Save for Offline). Notes are fetched network first, so a
// corrected file arrives as soon as it ships, and every good response is kept in
// the Cache API under NOTES_CACHE; offline, the kept copy is used. Notes are
// not precached on install: a Chapter is kept once opened, and Save for
// Offline keeps a whole Subject. The offline copy (sw.ts) leaves notes
// requests to this file and keeps the cache across updates.

import { chapterSlug, notesFileName, type ChapterNotes } from "@uttar/content";
import { readChapterNotes, readNotesIndex } from "./notes.ts";
import { NOTES_CACHE } from "./notesCache.ts";

// The app is at /uttar/app/; the notes are beside it at /uttar/notes/.
const NOTES_BASE = `${import.meta.env.BASE_URL.replace(/app\/$/, "")}notes/`;

const indexUrl = (subjectId: string) => `${NOTES_BASE}${subjectId}/index.json`;
const chapterUrl = (subjectId: string, chapter: string) =>
  `${NOTES_BASE}${subjectId}/${encodeURIComponent(notesFileName(chapter))}`;

async function openCache(): Promise<Cache | null> {
  try {
    return "caches" in globalThis ? await caches.open(NOTES_CACHE) : null;
  } catch {
    return null;
  }
}

/** No usable answer from the network: offline, or a server error. The kept copy is used instead. */
class Unreachable extends Error {}

const MISSING = Symbol("missing");

/**
 * The JSON at url from the network, kept in the cache when the response is OK
 * and parses. A 404 is MISSING (and drops any kept copy); no network or a server error throws Unreachable.
 */
async function fetchAndKeep(url: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-cache" });
  } catch {
    throw new Unreachable();
  }
  const cache = await openCache();
  if (response.status === 404) {
    await cache?.delete(url).catch(() => false);
    return MISSING;
  }
  if (!response.ok) throw new Unreachable();
  const text = await response.text();
  const json: unknown = JSON.parse(text);
  await cache?.put(url, new Response(text, { headers: { "content-type": "application/json" } })).catch(() => undefined);
  return json;
}

/** Network first, then the kept copy. A body that isn't JSON is reported and treated as missing. */
async function readJson(url: string): Promise<unknown> {
  try {
    return await fetchAndKeep(url);
  } catch (error) {
    if (!(error instanceof Unreachable)) {
      console.error(`Could not read ${url}:`, error);
      return MISSING;
    }
  }
  try {
    const kept = await (await openCache())?.match(url);
    return kept ? ((await kept.json()) as unknown) : MISSING;
  } catch {
    return MISSING;
  }
}

/** The slugs of the Subject's Chapters that have notes. */
export async function loadNotesIndex(subjectId: string): Promise<Set<string>> {
  const json = await readJson(indexUrl(subjectId));
  return json === MISSING ? new Set() : readNotesIndex(json, subjectId);
}

/** The Chapter's notes, or null for Coming Soon. A file that fails the schema is logged. */
export async function loadChapterNotes(subjectId: string, chapter: string): Promise<ChapterNotes | null> {
  const json = await readJson(chapterUrl(subjectId, chapter));
  if (json === MISSING) return null;
  const read = readChapterNotes(json, subjectId, chapter);
  if (read.problem) console.error(read.problem);
  return read.notes ?? null;
}

/** The Chapters, in syllabus order, that have notes in the index. */
export function chaptersWithNotes(chapters: readonly string[], slugs: Set<string>): string[] {
  return chapters.filter((c) => slugs.has(chapterSlug(c)));
}

/** Whether every Chapter with notes is already kept on the device. */
export async function isSubjectSaved(subjectId: string, chapters: readonly string[], slugs: Set<string>): Promise<boolean> {
  const cache = await openCache();
  if (!cache || slugs.size === 0) return false;
  const withNotes = chaptersWithNotes(chapters, slugs);
  const kept = await Promise.all(withNotes.map((c) => cache.match(chapterUrl(subjectId, c))));
  return kept.every(Boolean);
}

/** Save for Offline: fetches and keeps the index and every Chapter with notes. Throws when offline. */
export async function saveSubjectForOffline(subjectId: string, chapters: readonly string[]): Promise<number> {
  if (!(await openCache())) throw new Error("This browser can't keep notes for offline use.");
  const index = await fetchAndKeep(indexUrl(subjectId));
  const slugs = index === MISSING ? new Set<string>() : readNotesIndex(index, subjectId);
  const withNotes = chaptersWithNotes(chapters, slugs);
  await Promise.all(withNotes.map((c) => fetchAndKeep(chapterUrl(subjectId, c))));
  return withNotes.length;
}
