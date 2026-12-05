// The Chapter Notes schema (CONTEXT.md: Chapter Notes, Topic, Elaborate, Diagram).
// A placeholder: the Topics are filled in with the notes viewer (#6) and the
// notes generator (#8). One file per Chapter in content/notes/<subject-id>/.

import { z } from "zod";
import { SubjectId } from "./catalogue.ts";

export const CHAPTER_NOTES_VERSION = 1;

export const ChapterNotes = z.object({
  version: z.literal(CHAPTER_NOTES_VERSION),
  subjectId: SubjectId,
  chapter: z.string().min(1),
  // To be defined in #6: Topics with definition, formula, example, marking tip, Diagram and Elaborate section.
  topics: z.array(z.unknown()),
});
export type ChapterNotes = z.infer<typeof ChapterNotes>;
