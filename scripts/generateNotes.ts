// Writes Chapter Notes with Gemini on a developer's machine (docs/adr/0003).
// scripts/generate-notes.mjs is the command line around this; the tests
// (generateNotes.test.ts) replace Gemini with a stand-in.
//
// The model writes only the summary and Topics. The script sets the version,
// Subject, Chapter and language itself, and checks the
// result against the ChapterNotes schema before it writes a file.

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  CHAPTER_NOTES_VERSION,
  ChapterNotes,
  LANGUAGE_WORDS,
  chapterSlug,
  chaptersFor,
  subjects,
  type Subject,
} from "@uttar/content";
import { z } from "zod";
import type { CallModel, ModelSettings } from "../worker/src/gemini.ts";

/**
 * The model the notes are written with. Notes are written once and checked by
 * hand, so a stronger model than the Worker's flash-lite is worth its price: it
 * saves the checker's time. In the trial on Science Chapter 1 (2026-12-07),
 * flash-lite wrote one Topic and a factual error ($0.006); this model covered
 * every section correctly ($0.05); gemini-4-carbon timed out twice at 10 minutes.
 * Prices in US dollars per million tokens, from
 * https://aistudio.google.com/docs/pricing on 2026-12-07; they double on 2027-01-01.
 */
export const NOTES_MODEL: ModelSettings = {
  model: "gemini-3.8-flash",
  price: { input: 0.75, output: 3.75 },
  thinkingLevel: "high",
  maxOutputTokens: 65_536,
  timeoutMs: 600_000,
};

/** Each Chapter gets this many calls to the model: the first and one retry. */
const MAX_CALLS = 2;
/** Every Chapter has at least this many Topics, one per main section. */
const MIN_TOPICS = 3;

export interface GenerateOptions {
  subjectId: string;
  /** One Chapter only, by its slug (chapterSlug); every Chapter of the Subject when left out. */
  chapterSlug?: string;
  /** Overwrite a notes file that already exists. */
  force: boolean;
  callModel: CallModel;
  /** content/notes, or a stand-in folder in the tests. */
  notesDir: string;
  log: (line: string) => void;
}

export interface GenerateResult {
  written: string[];
  /** Chapters that already had a file and were left alone. */
  skipped: string[];
  failed: { chapter: string; problem: string }[];
  /** What every call cost together, failed ones included, in US dollars. */
  cost: number;
  /** The Markdown checklist to paste into the pull request, one line per written Chapter. */
  checklist: string;
}

export async function generateNotes(options: GenerateOptions): Promise<GenerateResult> {
  const { subject, chapters } = chaptersToWrite(options.subjectId, options.chapterSlug);
  const result: GenerateResult = { written: [], skipped: [], failed: [], cost: 0, checklist: "" };

  for (const chapter of chapters) {
    const file = join(options.notesDir, subject.id, `${chapterSlug(chapter)}.json`);
    if (existsSync(file) && !options.force) {
      options.log(`Skipped ${chapter}: it already has notes (use --force to write them again).`);
      result.skipped.push(chapter);
      continue;
    }

    let problem = "";
    let chapterCost = 0;
    let notes: ChapterNotes | undefined;
    for (let call = 1; call <= MAX_CALLS && !notes; call++) {
      try {
        const answer = await options.callModel(buildNotesPrompt(subject, chapter), notesResponseSchema());
        chapterCost += answer.cost;
        result.cost += answer.cost;
        const read = readNotes(answer.text, answer.finishReason, subject, chapter);
        if (read.ok) notes = read.notes;
        else problem = read.problem;
      } catch (error) {
        problem = error instanceof Error ? error.message : String(error);
      }
      if (!notes) options.log(`${chapter}: call ${call} failed: ${problem}`);
    }

    if (!notes) {
      result.failed.push({ chapter, problem });
      continue;
    }
    await mkdir(join(options.notesDir, subject.id), { recursive: true });
    await writeFile(file, `${JSON.stringify(notes, null, 2)}\n`);
    options.log(`Wrote ${chapter} ($${chapterCost.toFixed(4)}, total $${result.cost.toFixed(4)}).`);
    result.written.push(chapter);
  }

  result.checklist = result.written
    .map((chapter) => `- [ ] ${chapter}: formulas checked, examples checked`)
    .join("\n");
  return result;
}

function chaptersToWrite(subjectId: string, slug: string | undefined): { subject: Subject; chapters: readonly string[] } {
  const subject = subjects.find((s) => s.id === subjectId);
  if (!subject) throw new Error(`Unknown Subject "${subjectId}". Subjects: ${subjects.map((s) => s.id).join(", ")}`);
  const all = chaptersFor(subject.id);
  if (slug === undefined) return { subject, chapters: all };
  const chapter = all.find((c) => chapterSlug(c) === slug);
  if (!chapter) {
    throw new Error(`No Chapter "${slug}" in ${subject.id}. Chapters: ${all.map(chapterSlug).join(", ")}`);
  }
  return { subject, chapters: [chapter] };
}

export function buildNotesPrompt(subject: Subject, chapter: string): string {
  const language = LANGUAGE_WORDS[subject.language ?? "english"];
  const kind = subject.language
    ? "These are language notes: a summary of the chapter, its themes, characters or ideas, the grammar rules and writing formats it covers, and marking tips. Leave \"formulas\" empty."
    : "Give the formulas and worked examples wherever the topic has them.";
  return [
    `You are a senior CBSE teacher. Write Chapter Notes for Class ${subject.schoolClass} ${subject.name} (CBSE code ${subject.code}), chapter "${chapter}", for a student preparing for the board exam.`,
    "Follow the NCERT textbook and the CBSE syllabus for 2026-27. Be exact: every fact, formula and worked example will be checked by a teacher before students see it.",
    "Write explanations and worked examples in your own original words with fresh numbers and scenarios, never copying textbook wording or exercises verbatim.",
    `Write everything ${language}.`,
    'Write formulas, chemical formulas and equations everywhere with Unicode subscripts, superscripts and arrows (H₂O, x², →), never "H2O", "x^2" or "->".',
    kind,
    "",
    "Answer with one JSON object:",
    '- "summary": two or three sentences on what the chapter covers.',
    `- "topics": one topic for each main section of the NCERT chapter, in textbook order: at least ${MIN_TOPICS}, usually 4 to 8. Together they must cover everything in the chapter that the syllabus includes; leave nothing out. Each topic has every field; use "" or [] for a field it doesn't use:`,
    `  - "title": an NCERT-style section heading at Class ${subject.schoolClass} level (never university jargon), and "explanation": a clear explanation in a short paragraph or two.`,
    '  - "definitions": the key terms, each with "term" and "meaning".',
    '  - "formulas": each formula as plain text with Unicode symbols (for example "V = I × R"), or [].',
    '  - "workedExamples": board-style questions, each with "question" and a step-by-step "solution", or [].',
    '  - "markingTips": what earns and loses marks in the board exam on this topic, at least one.',
    '  - "elaborate": the deeper section a student opens with Elaborate: "explanation" (fuller than the one above), "steps" (how to solve or answer, step by step), "workedExamples" (harder ones), "commonMistakes", and "quickRevision" (short points to revise from, at least one).',
  ].join("\n");
}

/** The JSON shape Gemini must answer in (its OpenAPI-style responseSchema). Every field required; "" or [] for none. */
export function notesResponseSchema() {
  const text = { type: "STRING" };
  const texts = { type: "ARRAY", items: text };
  // The lists ChapterNotes needs at least one of.
  const someTexts = { ...texts, minItems: 1 };
  const object = (properties: Record<string, object>) => {
    const order = Object.keys(properties);
    return { type: "OBJECT", properties, required: order, propertyOrdering: order };
  };
  const examples = { type: "ARRAY", items: object({ question: text, solution: text }) };
  const topic = object({
    title: text,
    explanation: text,
    definitions: { type: "ARRAY", items: object({ term: text, meaning: text }) },
    formulas: texts,
    workedExamples: examples,
    markingTips: someTexts,
    elaborate: object({ explanation: text, steps: texts, workedExamples: examples, commonMistakes: texts, quickRevision: someTexts }),
  });
  // Asked only in words, the model wrote a whole chapter as one Topic.
  return object({ summary: text, topics: { type: "ARRAY", items: topic, minItems: MIN_TOPICS } });
}

export type ReadNotesResult = { ok: true; notes: ChapterNotes } | { ok: false; problem: string };

/** The model's answer as ChapterNotes, with empty fields dropped, or why it can't be used. */
export function readNotes(
  text: string,
  finishReason: string,
  subject: Subject,
  chapter: string,
): ReadNotesResult {
  if (finishReason !== "STOP") return { ok: false, problem: `The model stopped early (${finishReason || "no reason given"})` };
  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    return { ok: false, problem: "The answer is not JSON" };
  }
  const raw = (answer ?? {}) as { summary?: unknown; topics?: unknown };
  const parsed = ChapterNotes.safeParse({
    version: CHAPTER_NOTES_VERSION,
    subjectId: subject.id,
    chapter,
    language: subject.language ?? "english",
    ...(isNonBlank(raw.summary) ? { summary: raw.summary } : {}),
    topics: Array.isArray(raw.topics) ? raw.topics.map(tidyTopic) : raw.topics,
  });
  return parsed.success ? { ok: true, notes: parsed.data } : { ok: false, problem: z.prettifyError(parsed.error) };
}

const isNonBlank = (value: unknown) => typeof value === "string" && value.trim() !== "";
const withoutBlanks = (value: unknown) => (Array.isArray(value) ? value.filter(isNonBlank) : value);
/** A list of pairs (term and meaning, question and solution) without the pairs that have a blank half. */
const completePairs = (value: unknown, first: string, second: string) =>
  Array.isArray(value)
    ? value.filter((pair: Record<string, unknown> | null) => isNonBlank(pair?.[first]) && isNonBlank(pair?.[second]))
    : value;
const completeExamples = (value: unknown) => completePairs(value, "question", "solution");

/** One Topic from the model's flat shape into the schema's, with blanks dropped. */
function tidyTopic(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  const { formulas, workedExamples, definitions, markingTips, elaborate, ...rest } =
    value as Record<string, unknown>;
  const topic: Record<string, unknown> = {
    ...rest,
    definitions: completePairs(definitions, "term", "meaning"),
    markingTips: withoutBlanks(markingTips),
  };
  const keptFormulas = withoutBlanks(formulas);
  if (!Array.isArray(keptFormulas) || keptFormulas.length > 0) topic.formulas = keptFormulas;
  const keptExamples = completeExamples(workedExamples);
  if (!Array.isArray(keptExamples) || keptExamples.length > 0) topic.workedExamples = keptExamples;
  if (typeof elaborate === "object" && elaborate !== null) {
    const e = elaborate as Record<string, unknown>;
    topic.elaborate = {
      ...e,
      steps: withoutBlanks(e.steps),
      workedExamples: completeExamples(e.workedExamples),
      commonMistakes: withoutBlanks(e.commonMistakes),
      quickRevision: withoutBlanks(e.quickRevision),
    };
  } else {
    topic.elaborate = elaborate;
  }
  return topic;
}
