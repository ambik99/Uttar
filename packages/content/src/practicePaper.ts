// The Practice Paper schema (CONTEXT.md: Practice Paper, Question, Question Format,
// Section, Marking Scheme). The app checks Offline Question Bank papers with it,
// and the Worker checks AI Practice Papers with it (worker/src/paper.ts).

import { z } from "zod";
import { SubjectId } from "./catalogue.ts";
import { DiagramSpec } from "./diagrams.ts";

export const PRACTICE_PAPER_VERSION = 1;

/** The five Question Formats, in the order the Practice Setup lists them. */
export const QuestionFormatId = z.enum(["mcq", "ar", "competency", "short", "long"]);
export type QuestionFormatId = z.infer<typeof QuestionFormatId>;

export interface QuestionFormatInfo {
  id: QuestionFormatId;
  name: string;
  marks: number;
  description: string;
  /** Objective Questions are marked automatically; written ones by Self-Marking. */
  objective: boolean;
  /** For written Questions: how long the answer should be. */
  words?: string;
}

export const QUESTION_FORMATS: readonly QuestionFormatInfo[] = [
  { id: "mcq", name: "MCQ", marks: 1, description: "Four options, one correct", objective: true },
  { id: "ar", name: "Assertion–Reason", marks: 1, description: "Judge an Assertion and its Reason", objective: true },
  { id: "competency", name: "Competency/Case", marks: 4, description: "A case or source with a question on it", objective: true },
  { id: "short", name: "Short Answer", marks: 3, description: "A written answer of 50–80 words", objective: false, words: "50–80" },
  { id: "long", name: "Long Answer", marks: 5, description: "A written answer of 100–120 words", objective: false, words: "100–120" },
];

export function questionFormat(id: QuestionFormatId): QuestionFormatInfo {
  const format = QUESTION_FORMATS.find((f) => f.id === id);
  if (!format) throw new Error(`Unknown Question Format ${id}`);
  return format;
}

/** For a Language Subject: which passages a paper uses (CONTEXT.md: Passage Mode). */
export const PassageMode = z.enum(["unseen", "seen", "both"]);
export type PassageMode = z.infer<typeof PassageMode>;

export const PassageType = z.enum(["Case Study", "Source", "Unseen Passage", "Seen Extract"]);
export type PassageType = z.infer<typeof PassageType>;

/** "Section A", "Section B" ... */
export const SectionName = z.string().regex(/^Section [A-F]$/);

const questionBase = {
  id: z.string().min(1),
  marks: z.int().positive(),
  section: SectionName,
  topic: z.string().min(1),
  /** The Chapter it comes from, exactly as in the Subject's chapter list. */
  chapter: z.string().min(1),
  question: z.string().min(1),
  passageType: PassageType.optional(),
  passage: z.string().min(1).optional(),
  /** What Uttar draws with the Question, if it has a Diagram. */
  diagram: DiagramSpec.optional(),
};

const objective = {
  ...questionBase,
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.int().min(0).max(3),
  explanation: z.string().min(1),
};

const written = {
  ...questionBase,
  modelAnswer: z.string().min(1),
  valuePoints: z.array(z.string().min(1)).min(1),
};

export const McqQuestion = z.strictObject({ format: z.literal("mcq"), ...objective });
export const AssertionReasonQuestion = z.strictObject({
  format: z.literal("ar"),
  ...objective,
  assertion: z.string().min(1),
  reason: z.string().min(1),
});
export const CompetencyQuestion = z.strictObject({
  format: z.literal("competency"),
  ...objective,
  passage: z.string().min(1),
});
export const ShortAnswerQuestion = z.strictObject({ format: z.literal("short"), ...written });
export const LongAnswerQuestion = z.strictObject({ format: z.literal("long"), ...written });

export const Question = z
  .discriminatedUnion("format", [McqQuestion, AssertionReasonQuestion, CompetencyQuestion, ShortAnswerQuestion, LongAnswerQuestion])
  .refine((q) => q.marks === questionFormat(q.format).marks, {
    message: "A Question's marks must match its Question Format.",
  });
export type Question = z.infer<typeof Question>;
export type ObjectiveQuestion = Extract<Question, { correctIndex: number }>;
export type WrittenQuestion = Extract<Question, { modelAnswer: string }>;

export function isObjective(question: Question): question is ObjectiveQuestion {
  return questionFormat(question.format).objective;
}

/** Where a paper's Questions came from. */
export const PaperSource = z.enum(["offline-bank", "ai"]);
export type PaperSource = z.infer<typeof PaperSource>;

export const PracticePaper = z
  .strictObject({
    version: z.literal(PRACTICE_PAPER_VERSION),
    subjectId: SubjectId,
    source: PaperSource,
    questions: z.array(Question).min(1),
  })
  .refine((p) => new Set(p.questions.map((q) => q.id)).size === p.questions.length, {
    message: "Every Question in a paper needs its own id.",
  });
export type PracticePaper = z.infer<typeof PracticePaper>;

/** The Sections of a paper in order, each with its Questions and their positions in the paper. */
export function sectionsOf(paper: PracticePaper): { section: string; questions: { question: Question; index: number }[] }[] {
  const sections = new Map<string, { question: Question; index: number }[]>();
  paper.questions.forEach((question, index) => {
    const list = sections.get(question.section) ?? [];
    list.push({ question, index });
    sections.set(question.section, list);
  });
  return [...sections].map(([section, questions]) => ({ section, questions }));
}
