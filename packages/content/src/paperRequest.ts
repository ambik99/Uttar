// What the app sends to POST /uttar/api/paper for an AI Practice Paper, and
// what the Worker answers (docs/adr/0002). Only the Practice Setup and the
// bot-check token leave the device: the schema refuses anything else.

import { z } from "zod";
import { SchoolClass, SubjectId, chaptersFor, subjects } from "./catalogue.ts";
import { DiagramKind } from "./diagrams.ts";
import { PassageMode, QuestionFormatId, type PracticePaper } from "./practicePaper.ts";

export const PaperRequest = z
  .strictObject({
    schoolClass: SchoolClass,
    subjectId: SubjectId,
    /** The Question Count. */
    count: z.int().min(1),
    formats: z.array(QuestionFormatId).min(1),
    /** The Chapter Focus; empty for the whole Subject. */
    chapters: z.array(z.string().min(1)),
    passageMode: PassageMode,
    /** The kinds of Diagram this copy of the app can draw. Older copies send none and get text-only papers. */
    diagramKinds: z.array(DiagramKind).max(DiagramKind.options.length).optional(),
    turnstileToken: z.string().min(1).max(2048),
  })
  .superRefine((request, context) => {
    const subject = subjects.find((s) => s.id === request.subjectId);
    if (!subject || subject.schoolClass !== request.schoolClass) {
      context.addIssue({ code: "custom", path: ["subjectId"], message: "No such Subject in this Class." });
      return;
    }
    if (request.count > subject.maxQuestions) {
      context.addIssue({ code: "custom", path: ["count"], message: `At most ${subject.maxQuestions} Questions.` });
    }
    if (new Set(request.formats).size !== request.formats.length) {
      context.addIssue({ code: "custom", path: ["formats"], message: "Each Question Format once." });
    }
    const own = chaptersFor(subject.id);
    if (new Set(request.chapters).size !== request.chapters.length || request.chapters.some((c) => !own.includes(c))) {
      context.addIssue({ code: "custom", path: ["chapters"], message: "Only the Subject's own Chapters, each once." });
    }
  });
export type PaperRequest = z.infer<typeof PaperRequest>;

/** Why the Worker could not give an AI Practice Paper. */
export const PaperError = z.enum(["bad-request", "bot-check", "rate-limit", "daily-limit", "failed"]);
export type PaperError = z.infer<typeof PaperError>;

export type PaperResponse = { ok: true; paper: PracticePaper } | { ok: false; error: PaperError; message: string };

/** The starting limits (docs/adr/0002), shared so the app's messages match the Worker. */
export const AI_PAPERS_PER_HOUR = 5;

/** What a Student is told for each refusal, by the Worker and the app alike. */
export const PAPER_ERROR_MESSAGES: Record<PaperError, string> = {
  "bad-request": "Uttar could not ask for this AI Practice Paper. Please choose the Subject again.",
  "bot-check": "The bot check did not pass. Please try again.",
  "rate-limit": `You can have ${AI_PAPERS_PER_HOUR} AI Practice Papers an hour. Please try again later.`,
  "daily-limit": "Uttar has written all the AI Practice Papers it can today. Please try again tomorrow.",
  failed: "The AI Practice Paper could not be written. Please try again.",
};

/** The Turnstile action the app's widget sends and the Worker checks, so a token from another form can't be used. */
export const TURNSTILE_ACTION = "paper";
