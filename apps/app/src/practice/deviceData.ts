// What Uttar keeps on the Student's device, each in a versioned Zod schema
// (CONTEXT.md: Attempt, Result, Friend Code, Student Name). Reading never
// throws: corrupt, unknown-version or wrongly shaped data is ignored, and a
// list keeps its good entries. Today's app's uttar_* keys are not read.

import { z } from "zod";
import { PracticePaper, SchoolClass, isObjective } from "@uttar/content";
import type { ParsedFriend } from "./friendCode.ts";

export const DEVICE_DATA_VERSION = 1;

const KEYS = {
  attempt: "uttar.attempt",
  results: "uttar.results",
  friends: "uttar.friends",
  studentName: "uttar.studentName",
} as const;

/** The Student's answer to a Question: an option index, or written text. */
const Answer = z.union([z.int().min(0).max(3), z.string()]);
const Answers = z.record(z.string(), Answer);

export const Attempt = z
  .strictObject({
    version: z.literal(DEVICE_DATA_VERSION),
    id: z.string().min(1),
    paper: PracticePaper,
    startedAt: z.iso.datetime(),
    currentIndex: z.int().min(0),
    answers: Answers,
    markedForReview: z.array(z.string()),
    secondsElapsed: z.int().min(0),
  })
  .refine((a) => a.currentIndex < a.paper.questions.length, { message: "The current Question must be in the paper." });
export type Attempt = z.infer<typeof Attempt>;

export const Result = z.strictObject({
  version: z.literal(DEVICE_DATA_VERSION),
  id: z.string().min(1),
  paper: PracticePaper,
  answers: Answers,
  /** Marks the Student gave each written Question (Self-Marking). */
  selfMarks: z.record(z.string(), z.number()),
  secondsElapsed: z.int().min(0),
  submittedAt: z.iso.datetime(),
});
export type Result = z.infer<typeof Result>;

/** A friend's score from their Friend Code. Only what the code carries. */
export const Friend = z.strictObject({
  version: z.literal(DEVICE_DATA_VERSION),
  id: z.string().min(1),
  name: z.string().min(1),
  schoolClass: SchoolClass,
  subjectCode: z.string().regex(/^\d{3}$/),
  score: z.int().min(0),
  maximum: z.int().positive(),
  addedAt: z.iso.datetime(),
});
export type Friend = z.infer<typeof Friend>;

/** A new Attempt at a Practice Paper: the first Question, no answers, the Timer at 0. */
export function newAttempt(paper: PracticePaper, now: Date): Attempt {
  return {
    version: DEVICE_DATA_VERSION,
    id: `attempt-${now.getTime()}`,
    paper,
    startedAt: now.toISOString(),
    currentIndex: 0,
    answers: {},
    markedForReview: [],
    secondsElapsed: 0,
  };
}

/** The Result of submitting an Attempt. Written Questions wait for Self-Marking. */
export function resultFromAttempt(attempt: Attempt, now: Date): Result {
  return {
    version: DEVICE_DATA_VERSION,
    id: `result-${now.getTime()}`,
    paper: attempt.paper,
    answers: attempt.answers,
    selfMarks: {},
    secondsElapsed: attempt.secondsElapsed,
    submittedAt: now.toISOString(),
  };
}

/** A friend's score, kept from their Friend Code. */
export function friendFromCode(parsed: ParsedFriend, now: Date): Friend {
  const { name, schoolClass, subjectCode, score, maximum } = parsed;
  return { version: DEVICE_DATA_VERSION, id: `friend-${now.getTime()}`, name, schoolClass, subjectCode, score, maximum, addedAt: now.toISOString() };
}

const StudentName = z.string().max(40);

/** The part of the Web Storage API Uttar uses, so tests can pass their own. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function read(storage: KeyValueStorage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function write(storage: KeyValueStorage, key: string, value: unknown): void {
  try {
    if (value === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app keeps working for this visit.
  }
}

/** Each entry of a saved list on its own, keeping the good ones. */
function readList<T>(storage: KeyValueStorage, key: string, schema: z.ZodType<T>): T[] {
  const raw = read(storage, key);
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    const parsed = schema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

/** Self-Marking kept only for written Questions, within 0 and the Question's marks. */
export function cleanSelfMarks(result: Result): Result {
  const selfMarks: Record<string, number> = {};
  for (const question of result.paper.questions) {
    const given = result.selfMarks[question.id];
    if (given === undefined || isObjective(question) || !Number.isFinite(given)) continue;
    selfMarks[question.id] = Math.min(question.marks, Math.max(0, Math.round(given)));
  }
  return { ...result, selfMarks };
}

export function loadAttempt(storage: KeyValueStorage): Attempt | null {
  const parsed = Attempt.safeParse(read(storage, KEYS.attempt));
  return parsed.success ? parsed.data : null;
}

export function saveAttempt(storage: KeyValueStorage, attempt: Attempt | null): void {
  write(storage, KEYS.attempt, attempt ?? undefined);
}

export function loadResults(storage: KeyValueStorage): Result[] {
  return readList(storage, KEYS.results, Result).map(cleanSelfMarks);
}

export function saveResults(storage: KeyValueStorage, results: readonly Result[]): void {
  write(storage, KEYS.results, results);
}

export function loadFriends(storage: KeyValueStorage): Friend[] {
  return readList(storage, KEYS.friends, Friend);
}

export function saveFriends(storage: KeyValueStorage, friends: readonly Friend[]): void {
  write(storage, KEYS.friends, friends);
}

export function loadStudentName(storage: KeyValueStorage): string {
  const parsed = StudentName.safeParse(read(storage, KEYS.studentName));
  return parsed.success ? parsed.data : "";
}

export function saveStudentName(storage: KeyValueStorage, name: string): void {
  write(storage, KEYS.studentName, name.slice(0, 40));
}

/** The browser's localStorage, or a stand-in for this visit when it is blocked. */
export function deviceStorage(): KeyValueStorage {
  try {
    const storage = window.localStorage;
    storage.getItem(KEYS.attempt);
    return storage;
  } catch {
    const values = new Map<string, string>();
    return {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => void values.set(key, value),
      removeItem: (key) => void values.delete(key),
    };
  }
}
