// The Chapter Notes schema (CONTEXT.md: Chapter Notes, Topic, Elaborate, Diagram).
// One file per Chapter at content/notes/<subject-id>/<chapter-slug>.json, written
// in advance and checked by a person (docs/adr/0003). The app reads them from
// /uttar/notes/, with an index per Subject that scripts/assemble.mjs writes.

import { z } from "zod";
import { Language, SubjectId } from "./catalogue.ts";

export const CHAPTER_NOTES_VERSION = 1;

const text = z.string().trim().min(1);

export const WorkedExample = z.strictObject({ question: text, solution: text });
export type WorkedExample = z.infer<typeof WorkedExample>;

export const Definition = z.strictObject({ term: text, meaning: text });
export type Definition = z.infer<typeof Definition>;

/** A labelled drawing, stored as SVG and sanitised again before it is shown. */
export const Diagram = z.strictObject({ svg: z.string().trim().startsWith("<svg"), caption: text });
export type Diagram = z.infer<typeof Diagram>;

/** The deeper section the Elaborate button shows, written and checked with the notes. */
export const ElaborateSection = z.strictObject({
  explanation: text,
  steps: z.array(text),
  workedExamples: z.array(WorkedExample),
  commonMistakes: z.array(text),
  quickRevision: z.array(text).min(1),
});
export type ElaborateSection = z.infer<typeof ElaborateSection>;

/** Formulas, worked examples and the Diagram are optional, so Language Subjects' notes fit. */
export const NotesTopic = z.strictObject({
  title: text,
  explanation: text,
  definitions: z.array(Definition),
  formulas: z.array(text).min(1).optional(),
  workedExamples: z.array(WorkedExample).min(1).optional(),
  markingTips: z.array(text).min(1),
  diagram: Diagram.optional(),
  elaborate: ElaborateSection,
});
export type NotesTopic = z.infer<typeof NotesTopic>;

export const ChapterNotes = z.strictObject({
  version: z.literal(CHAPTER_NOTES_VERSION),
  subjectId: SubjectId,
  chapter: text,
  /** The language the notes are written in: a Language Subject's own, otherwise English. */
  language: Language,
  summary: text.optional(),
  topics: z.array(NotesTopic).min(1),
});
export type ChapterNotes = z.infer<typeof ChapterNotes>;

/** The Chapters of one Subject that have notes, by slug: /uttar/notes/<subject-id>/index.json. */
export const NotesIndex = z.strictObject({
  version: z.literal(CHAPTER_NOTES_VERSION),
  subjectId: SubjectId,
  slugs: z.array(z.string().min(1)),
});
export type NotesIndex = z.infer<typeof NotesIndex>;

/**
 * A Chapter's slug, for its notes file name: lower case letters, vowel signs
 * and digits, with everything else turned into single hyphens. Devanagari and
 * Bengali Chapters keep their own script.
 */
export function chapterSlug(chapter: string): string {
  return chapter
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

export const notesFileName = (chapter: string) => `${chapterSlug(chapter)}.json`;
