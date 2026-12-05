// Stand-in requests and model answers for the Worker's tests.

import type { PaperRequest, QuestionFormatId } from "@uttar/content";
import type { ModelQuestion } from "../paper.ts";

export function scienceRequest(changes: Partial<PaperRequest> = {}): PaperRequest {
  return {
    schoolClass: "10",
    subjectId: "10-science",
    count: 5,
    formats: ["mcq", "ar", "competency", "short", "long"],
    chapters: [],
    passageMode: "both",
    turnstileToken: "token-from-turnstile",
    ...changes,
  };
}

/** One Question in the flat shape the model answers in. */
export function modelQuestion(format: QuestionFormatId, n = 1): ModelQuestion {
  const objective = format === "mcq" || format === "ar" || format === "competency";
  return {
    format,
    chapter: "Ch 11: Electricity",
    topic: "Ohm's Law",
    question: `Question ${n} about resistance`,
    passageType: format === "competency" ? "Case Study" : "None",
    passage: format === "competency" ? "A student connects three resistors in parallel." : "",
    assertion: format === "ar" ? "An assertion" : "",
    reason: format === "ar" ? "A reason" : "",
    options: format === "mcq" || format === "competency" ? ["1 Ω", "2 Ω", "3 Ω", "6 Ω"] : [],
    correctIndex: objective ? 0 : -1,
    explanation: objective ? "Because 1/R = 1/2 + 1/3 + 1/6." : "",
    modelAnswer: objective ? "" : "Resistance is V / I.",
    valuePoints: objective ? [] : ["Defines resistance", "Gives the unit"],
  };
}

export const modelAnswer = (questions: ModelQuestion[]) => JSON.stringify({ questions });

/** A model answer for a plan: every format the plan asks for, as many times as it asks. */
export function answerFor(counts: Partial<Record<QuestionFormatId, number>>): string {
  let n = 0;
  const questions = Object.entries(counts).flatMap(([format, count]) =>
    Array.from({ length: count ?? 0 }, () => modelQuestion(format as QuestionFormatId, ++n)),
  );
  return modelAnswer(questions);
}
