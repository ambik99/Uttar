// The Subject catalogue and chapter lists (CONTEXT.md: Subject, Chapter), checked
// by Zod when the module loads so bad data fails the build and the tests, not a Student.

import { z } from "zod";
import { chapterData } from "./chapters.ts";
import { subjectData } from "./subjects.ts";

export const ClassLevel = z.enum(["10", "12"]);
export type ClassLevel = z.infer<typeof ClassLevel>;

export const Stream = z.enum(["Core", "Science", "Commerce", "Humanities", "Language", "Skill"]);
export type Stream = z.infer<typeof Stream>;

/** The language a Language Subject is written in. */
export const Language = z.enum(["english", "hindi", "sanskrit", "bengali"]);
export type Language = z.infer<typeof Language>;

export const Subject = z.strictObject({
  /** Stable id, for example "10-science". Saved data and notes folders use it. */
  id: z.string().regex(/^(10|12)-[a-z0-9-]+$/),
  classLevel: ClassLevel,
  name: z.string().min(1),
  /** The CBSE subject code, for example "086". */
  code: z.string().regex(/^\d{3}$/),
  stream: Stream,
  /** The most Questions a Practice Paper for this Subject may have. */
  maxQuestions: z.int().positive(),
  totalMarks: z.int().positive(),
  durationMinutes: z.int().positive(),
  /** Set only for a Language Subject. */
  language: Language.optional(),
  /** The Subject's Section Pattern, as CBSE writes it. */
  sectionPattern: z.string().min(1),
});
export type Subject = z.infer<typeof Subject>;

export const ChapterList = z.strictObject({
  subjectId: z.string().min(1),
  chapters: z.array(z.string().min(1)).min(1),
});
export type ChapterList = z.infer<typeof ChapterList>;

export const subjects: readonly Subject[] = z.array(Subject).parse(subjectData);

export const chapterLists: readonly ChapterList[] = Object.entries(chapterData).map(([subjectId, chapters]) =>
  ChapterList.parse({ subjectId, chapters }),
);

export function subjectsFor(classLevel: ClassLevel): Subject[] {
  return subjects.filter((s) => s.classLevel === classLevel);
}

/** The Chapters of a Subject, in syllabus order; empty for an unknown Subject. */
export function chaptersFor(subjectId: string): readonly string[] {
  return chapterLists.find((list) => list.subjectId === subjectId)?.chapters ?? [];
}
