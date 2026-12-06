// Reading Chapter Notes and their index safely, and the Report a Mistake email
// (CONTEXT.md: Chapter Notes, Coming Soon, Report a Mistake). A file that
// fails the schema is a problem to log, never a crash: the Chapter shows Coming Soon.

import { CONTACT_EMAIL, ChapterNotes, NotesIndex, type Subject } from "@uttar/content";
import { z } from "zod";

/** Report a Mistake writes to the maker's contact email, shared with the Landing Page. */
export const REPORT_MISTAKE_EMAIL = CONTACT_EMAIL;

export function readChapterNotes(
  json: unknown,
  subjectId: string,
  chapter: string,
): { notes: ChapterNotes; problem?: undefined } | { notes?: undefined; problem: string } {
  const parsed = ChapterNotes.safeParse(json);
  if (!parsed.success) return { problem: `The notes for ${subjectId} “${chapter}” don't fit the schema:\n${z.prettifyError(parsed.error)}` };
  if (parsed.data.subjectId !== subjectId || parsed.data.chapter !== chapter) {
    return { problem: `The notes file for ${subjectId} “${chapter}” holds ${parsed.data.subjectId} “${parsed.data.chapter}”.` };
  }
  return { notes: parsed.data };
}

/** The slugs of a Subject's Chapters with notes; none for a missing or broken index. */
export function readNotesIndex(json: unknown, subjectId: string): Set<string> {
  const parsed = NotesIndex.safeParse(json);
  if (!parsed.success || parsed.data.subjectId !== subjectId) return new Set();
  return new Set(parsed.data.slugs);
}

/**
 * A mailto: link naming the Class, Subject and Chapter. Encoded with
 * encodeURIComponent, because mail apps show a "+" for a space literally.
 */
export function mistakeMailto(subject: Subject, chapter: string, email = REPORT_MISTAKE_EMAIL): string {
  const title = `Uttar: mistake in Class ${subject.schoolClass} ${subject.name}, ${chapter}`;
  const body = [
    `Class: ${subject.schoolClass}`,
    `Subject: ${subject.name} (${subject.code})`,
    `Chapter: ${chapter}`,
    "",
    "What is wrong, and where in the notes:",
    "",
  ].join("\r\n");
  return `mailto:${email}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
