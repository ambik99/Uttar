// The Practice Paper schema (CONTEXT.md: Practice Paper, Question, Question Format).
// A placeholder: the Questions are filled in when the app is ported (#5) and
// AI Practice Papers arrive (#9).

import { z } from "zod";
import { ClassLevel } from "./catalogue.ts";

export const QuestionFormat = z.enum(["mcq", "assertion-reason", "competency-case", "short-answer", "long-answer"]);
export type QuestionFormat = z.infer<typeof QuestionFormat>;

export const PRACTICE_PAPER_VERSION = 1;

export const PracticePaper = z.object({
  version: z.literal(PRACTICE_PAPER_VERSION),
  classLevel: ClassLevel,
  subjectId: z.string().min(1),
  // To be defined in #5: Questions with their format, marks, Section, Topic and Marking Scheme.
  questions: z.array(z.unknown()),
});
export type PracticePaper = z.infer<typeof PracticePaper>;
