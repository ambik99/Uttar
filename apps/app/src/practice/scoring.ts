// Marking a Result (CONTEXT.md: Scorecard, Accuracy, Self-Marking). Scores are
// worked out from the answers each time, never stored, so they can't drift.

import { isObjective, type Question } from "@uttar/content";
import type { Result } from "./deviceData.ts";

export interface Score {
  score: number;
  maximum: number;
  objectiveCorrect: number;
  objectiveTotal: number;
  /** Percentage of objective Questions answered correctly; null when there are none. */
  accuracy: number | null;
}

/** The marks a Question earned: automatic for objective ones, Self-Marking (0 until given) for written. */
export function marksFor(result: Result, question: Question): number {
  if (isObjective(question)) return result.answers[question.id] === question.correctIndex ? question.marks : 0;
  return result.selfMarks[question.id] ?? 0;
}

export function scoreOf(result: Result): Score {
  const objective = result.paper.questions.filter(isObjective);
  const objectiveCorrect = objective.filter((q) => result.answers[q.id] === q.correctIndex).length;
  return {
    score: result.paper.questions.reduce((sum, q) => sum + marksFor(result, q), 0),
    maximum: result.paper.questions.reduce((sum, q) => sum + q.marks, 0),
    objectiveCorrect,
    objectiveTotal: objective.length,
    accuracy: objective.length > 0 ? Math.round((objectiveCorrect / objective.length) * 100) : null,
  };
}

/** The Result with Self-Marking given to one written Question, kept within 0 and its marks. */
export function withSelfMark(result: Result, questionId: string, marks: number): Result {
  const question = result.paper.questions.find((q) => q.id === questionId);
  if (!question || isObjective(question)) return result;
  const clamped = Math.min(question.marks, Math.max(0, Math.round(marks)));
  return { ...result, selfMarks: { ...result.selfMarks, [questionId]: clamped } };
}

/** Accuracy as shown to the Student: "—" when the paper has no objective Questions. */
export function accuracyText(score: Score): string {
  return score.accuracy === null ? "—" : `${score.accuracy}%`;
}
