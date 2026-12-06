// The Offline Question Bank (CONTEXT.md): the 15 real Questions moved from
// the old app's index.html, checked by the Question schema when the module loads,
// and the Practice Papers made from them. A paper never contains a made-up
// Question: when the bank has fewer than asked for, the paper is shorter.

import { z } from "zod";
import { SubjectId, subjects } from "./catalogue.ts";
import {
  PRACTICE_PAPER_VERSION,
  Question,
  type PassageMode,
  type PracticePaper,
  type QuestionFormatId,
} from "./practicePaper.ts";
import bankData from "./questionBankData.json" with { type: "json" };

export const questionBank: readonly { subjectId: SubjectId; question: Question }[] = Object.entries(
  z.record(SubjectId, z.array(Question)).parse(bankData),
).flatMap(([subjectId, questions]) => questions.map((question) => ({ subjectId, question })));

export function bankQuestionsFor(subjectId: string): Question[] {
  return questionBank.filter((entry) => entry.subjectId === subjectId).map((entry) => entry.question);
}

export interface PracticeChoices {
  subjectId: SubjectId;
  /** The Question Count asked for. */
  count: number;
  formats: readonly QuestionFormatId[];
  /** The Chapter Focus; empty for the whole Subject. */
  chapters: readonly string[];
  passageMode: PassageMode;
}

export type OfflinePaperOutcome =
  /** The paper may have fewer Questions than asked for, when the bank has fewer that match. */
  | { kind: "paper"; paper: PracticePaper }
  /** The Subject has bank Questions, but none match the choices. */
  | { kind: "no-match" }
  /** The Subject has no bank Questions at all. */
  | { kind: "needs-internet" };

/** Whether a Question's passage suits the Passage Mode of a Language Subject. */
export function passageAllowed(question: Question, mode: PassageMode): boolean {
  if (mode === "unseen") return question.passageType !== "Seen Extract";
  if (mode === "seen") return question.passageType !== "Unseen Passage";
  return true;
}

/** The bank Questions that match the choices, up to the Question Count, in Section order. */
export function buildOfflinePaper(choices: PracticeChoices): OfflinePaperOutcome {
  const bank = bankQuestionsFor(choices.subjectId);
  if (bank.length === 0) return { kind: "needs-internet" };

  const isLanguage = subjects.find((s) => s.id === choices.subjectId)?.language !== undefined;
  const matching = bank.filter(
    (q) =>
      choices.formats.includes(q.format) &&
      (choices.chapters.length === 0 || choices.chapters.includes(q.chapter)) &&
      (!isLanguage || passageAllowed(q, choices.passageMode)),
  );
  if (matching.length === 0) return { kind: "no-match" };

  const questions = matching
    .slice(0, Math.max(1, choices.count))
    .map((question, order) => ({ question, order }))
    .sort((a, b) => a.question.section.localeCompare(b.question.section) || a.order - b.order)
    .map(({ question }) => question);

  return {
    kind: "paper",
    paper: { version: PRACTICE_PAPER_VERSION, subjectId: choices.subjectId, source: "offline-bank", questions },
  };
}
