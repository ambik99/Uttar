// The Practice Paper schema (CONTEXT.md: Practice Paper, Question, Question Format).
// A placeholder: the Questions (with their Question Format) are filled in when the app is ported (#5) and
// AI Practice Papers arrive (#9).

import { z } from "zod";
import { SubjectId } from "./catalogue.ts";

export const PRACTICE_PAPER_VERSION = 1;

export const PracticePaper = z.object({
  version: z.literal(PRACTICE_PAPER_VERSION),
  subjectId: SubjectId,
  // To be defined in #5: Questions with their format, marks, Section, Topic and Marking Scheme.
  questions: z.array(z.unknown()),
});
export type PracticePaper = z.infer<typeof PracticePaper>;
