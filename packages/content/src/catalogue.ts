// The Subject catalogue and chapter lists (CONTEXT.md: Subject, Chapter), checked
// by Zod when the module loads so bad data fails the build and the tests, not a Student.

import { z } from "zod";
import { chapterData } from "./chapters.ts";
import { subjectData } from "./subjects.ts";

/** The Class: Class 10 or Class 12 (CONTEXT.md). */
export const SchoolClass = z.enum(["10", "12"]);
export type SchoolClass = z.infer<typeof SchoolClass>;

export const Stream = z.enum(["Core", "Science", "Commerce", "Humanities", "Language", "Skill"]);
export type Stream = z.infer<typeof Stream>;

/** The language a Language Subject is written in. */
export const Language = z.enum(["english", "hindi", "sanskrit", "bengali"]);
export type Language = z.infer<typeof Language>;

/** How a prompt to the AI names each language: for Practice Papers and Chapter Notes. */
export const LANGUAGE_WORDS: Record<Language, string> = {
  english: "in English",
  hindi: "in Hindi, in Devanagari script",
  sanskrit: "in Sanskrit, in Devanagari script",
  bengali: "in Bengali, in Bengali script",
};

/** A Subject's stable id, for example "10-science": its Class, then a slug. Saved data and notes folders use it. */
export const SubjectId = z.string().regex(/^(10|12)-[a-z0-9-]+$/);
export type SubjectId = z.infer<typeof SubjectId>;

export const Subject = z
  .strictObject({
    id: SubjectId,
    schoolClass: SchoolClass,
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
  })
  .refine((s) => s.id.startsWith(`${s.schoolClass}-`), { message: "The id must start with the Subject's Class." });
export type Subject = z.infer<typeof Subject>;

export const ChapterList = z.strictObject({
  subjectId: SubjectId,
  chapters: z.array(z.string().min(1)).min(1),
});
export type ChapterList = z.infer<typeof ChapterList>;

export const subjects: readonly Subject[] = z.array(Subject).parse(subjectData);

export const chapterLists: readonly ChapterList[] = Object.entries(chapterData).map(([subjectId, chapters]) =>
  ChapterList.parse({ subjectId, chapters }),
);

export function subjectsFor(schoolClass: SchoolClass): Subject[] {
  return subjects.filter((s) => s.schoolClass === schoolClass);
}

/** The Chapters of a Subject, in syllabus order; empty for an unknown Subject. */
export function chaptersFor(subjectId: string): readonly string[] {
  return chapterLists.find((list) => list.subjectId === subjectId)?.chapters ?? [];
}
