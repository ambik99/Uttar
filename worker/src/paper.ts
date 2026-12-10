// What the AI is asked for and how its answer becomes a Practice Paper
// (docs/adr/0002): the plan (how many Questions of each Question Format, in
// which Section), the prompt, the JSON shape Gemini must answer in, and the
// checks that turn the answer into a PracticePaper.
//
// Uttar decides the marks, Sections, ids and the Assertion–Reason options
// itself; the model writes only the Questions and their Marking Scheme.

import {
  CircuitSpec,
  LANGUAGE_WORDS,
  MAX_WIDE,
  PRACTICE_PAPER_VERSION,
  PracticePaper,
  chaptersFor,
  diagramKindsFor,
  questionFormat,
  subjects,
  type DiagramKind,
  type DiagramSpec,
  type PaperRequest,
  type PassageType,
  type Question,
  type QuestionFormatId,
  type Subject,
} from "@uttar/content";
import { z } from "zod";

/** How a board paper shares its Questions among the formats, roughly (Class 10 Science). */
const FORMAT_WEIGHTS: Record<QuestionFormatId, number> = { mcq: 16, short: 7, ar: 4, competency: 3, long: 3 };
/** Biggest share first; also breaks ties. */
const BY_WEIGHT: QuestionFormatId[] = ["mcq", "short", "ar", "competency", "long"];

export type FormatCounts = Partial<Record<QuestionFormatId, number>>;

/**
 * How many Questions of each chosen format make up `count`: shared like a board
 * paper, every chosen format at least once when there are enough Questions.
 */
export function formatCounts(count: number, formats: readonly QuestionFormatId[]): FormatCounts {
  const chosen = BY_WEIGHT.filter((f) => formats.includes(f));
  if (count < chosen.length) return Object.fromEntries(chosen.slice(0, count).map((f) => [f, 1]));

  const total = chosen.reduce((sum, f) => sum + FORMAT_WEIGHTS[f], 0);
  const shares = chosen.map((f) => ({ f, exact: (count * FORMAT_WEIGHTS[f]) / total }));
  const counts = new Map(shares.map(({ f, exact }) => [f, Math.floor(exact)]));
  let left = count - [...counts.values()].reduce((a, b) => a + b, 0);
  for (const { f } of [...shares].sort((a, b) => b.exact - Math.floor(b.exact) - (a.exact - Math.floor(a.exact)))) {
    if (left-- <= 0) break;
    counts.set(f, counts.get(f)! + 1);
  }
  // Every chosen format at least once, taken from the biggest share.
  for (const f of chosen) {
    if (counts.get(f) === 0) {
      const biggest = chosen.reduce((a, b) => (counts.get(b)! > counts.get(a)! ? b : a));
      counts.set(biggest, counts.get(biggest)! - 1);
      counts.set(f, 1);
    }
  }
  return Object.fromEntries(counts);
}

/**
 * The Section a format goes in, as in the Offline Question Bank: objective
 * Questions in A, Short Answers in C, then Long Answers and Case-Based Questions
 * in D and E, in the order the Subject's Section Pattern has them. The letters
 * keep the formats in the pattern's order; they can't match every pattern's
 * own letters, since Uttar's five formats don't include its 2-mark or Map Questions.
 */
export function sectionFor(subjectId: string, format: QuestionFormatId): string {
  if (format === "mcq" || format === "ar") return "Section A";
  if (format === "short") return "Section C";
  const pattern = subjects.find((s) => s.id === subjectId)?.sectionPattern ?? "";
  const caseAt = pattern.search(/Case|Source|Passage/);
  const longAt = pattern.search(/\bLA\b/);
  const caseFirst = caseAt >= 0 && longAt >= 0 && caseAt < longAt;
  if (format === "competency") return caseFirst ? "Section D" : "Section E";
  return caseFirst ? "Section E" : "Section D";
}

export interface PaperPlan {
  subject: Subject;
  counts: FormatCounts;
  /** The Chapters the Questions may come from: the Chapter Focus, or every Chapter. */
  chapters: readonly string[];
  /** The passage types a Competency/Case Question may have. */
  passageTypes: PassageType[];
  /** The kinds of Diagram the model may give a Question: ones the app can draw that fit these Chapters. */
  diagramKinds: DiagramKind[];
}

export function planPaper(request: Omit<PaperRequest, "turnstileToken">): PaperPlan {
  const subject = subjects.find((s) => s.id === request.subjectId);
  if (!subject) throw new Error(`Unknown Subject ${request.subjectId}`);
  const passageTypes: PassageType[] = !subject.language
    ? ["Case Study", "Source"]
    : request.passageMode === "unseen"
      ? ["Unseen Passage"]
      : request.passageMode === "seen"
        ? ["Seen Extract"]
        : ["Unseen Passage", "Seen Extract"];
  const chapters = request.chapters.length > 0 ? request.chapters : chaptersFor(subject.id);
  const fitting = diagramKindsFor(subject.id, chapters);
  return {
    subject,
    counts: formatCounts(request.count, request.formats),
    chapters,
    passageTypes,
    diagramKinds: (request.diagramKinds ?? []).filter((kind) => fitting.includes(kind)),
  };
}

/** The standard CBSE options for every Assertion–Reason Question. */
export const AR_OPTIONS = [
  "Both Assertion (A) and Reason (R) are true and R is the correct explanation of A.",
  "Both A and R are true but R is NOT the correct explanation of A.",
  "Assertion (A) is true but Reason (R) is false.",
  "Assertion (A) is false but Reason (R) is true.",
];
const AR_QUESTION = "Choose the correct option for the Assertion (A) and Reason (R) below.";

const total = (counts: FormatCounts) => Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

export function buildPrompt(plan: PaperPlan): string {
  const { subject, counts } = plan;
  const language = LANGUAGE_WORDS[subject.language ?? "english"];
  const mix = Object.entries(counts).map(([f, n]) => {
    const format = questionFormat(f as QuestionFormatId);
    const words = format.words ? `, ${format.words} words` : "";
    return `- ${n} ${format.name} (${format.marks} ${format.marks === 1 ? "mark" : "marks"} each${words})`;
  });
  return [
    `You are a senior CBSE board examiner. Write a Practice Paper for Class ${subject.schoolClass} ${subject.name} (CBSE code ${subject.code}), for a student preparing for the board exam.`,
    `Match the standard, style and competency focus of the CBSE board paper. For context, its Section Pattern is: ${subject.sectionPattern}.`,
    `Write everything ${language}.`,
    "",
    `Write exactly ${total(counts)} Questions:`,
    ...mix,
    "",
    "Take the Questions only from these Chapters, spread across them, and give each Question's chapter exactly as written here:",
    ...plan.chapters.map((c) => `- ${c}`),
    "",
    "Answer with one JSON object with \"questions\", a list. Each Question has every field; use \"\", [] or -1 for a field its format doesn't use:",
    '- "format": "mcq" (four options, one correct), "ar" (Assertion–Reason), "competency" (a case or passage with an objective question on it), "short" or "long" (written answers, of the length given above).',
    '- "chapter" and "topic": the Chapter it comes from and a short name for its Topic.',
    '- "question": the question. For "ar", write "" (Uttar adds the standard instruction).',
    `- "passage" and "passageType": for "competency" only, the case or passage the question is about, and its type: ${plan.passageTypes.map((t) => `"${t}"`).join(" or ")}. Otherwise "" and "None".`,
    '- "assertion" and "reason": for "ar" only, the two statements.',
    '- "options": for "mcq" and "competency", exactly 4 options without labels. For "ar", [] (Uttar adds the four standard CBSE options: A and R true and R explains A; both true but R does not explain A; A true but R false; A false but R true).',
    '- "correctIndex": for "mcq", "ar" and "competency", the number (0 to 3) of the correct option; for "ar" in the order just given.',
    '- "explanation": for "mcq", "ar" and "competency", why the correct option is right.',
    '- "modelAnswer" and "valuePoints": for "short" and "long", the answer that earns full marks, and the separate points that each earn part of the marks, as in a CBSE marking scheme.',
    ...(plan.diagramKinds.includes("circuit") ? CIRCUIT_PROMPT : []),
  ].join("\n");
}

/** The JSON shape Gemini must answer in (its OpenAPI-style responseSchema). One flat shape for every format. */
export function responseSchema(plan: PaperPlan) {
  const text = { type: "STRING" };
  const fields = {
    format: { type: "STRING", enum: Object.keys(plan.counts) },
    chapter: { type: "STRING", enum: [...plan.chapters] },
    topic: text,
    question: text,
    passageType: { type: "STRING", enum: ["None", ...plan.passageTypes] },
    passage: text,
    assertion: text,
    reason: text,
    options: { type: "ARRAY", items: text },
    correctIndex: { type: "INTEGER" },
    explanation: text,
    modelAnswer: text,
    valuePoints: { type: "ARRAY", items: text },
    ...(plan.diagramKinds.length > 0 ? { diagramKind: { type: "STRING", enum: ["none", ...plan.diagramKinds] } } : {}),
    ...(plan.diagramKinds.includes("circuit") ? { circuit: CIRCUIT_SCHEMA } : {}),
  };
  const order = Object.keys(fields);
  // Every field is required except a Diagram Spec, which only a Question with a Diagram writes.
  const required = order.filter((field) => field !== "circuit");
  return {
    type: "OBJECT",
    properties: {
      questions: { type: "ARRAY", items: { type: "OBJECT", properties: fields, required, propertyOrdering: order } },
    },
    required: ["questions"],
  };
}

const ModelQuestion = z.object({
  format: z.string(),
  chapter: z.string(),
  topic: z.string().default(""),
  question: z.string().default(""),
  passageType: z.string().default("None"),
  passage: z.string().default(""),
  assertion: z.string().default(""),
  reason: z.string().default(""),
  options: z.array(z.string()).default([]),
  correctIndex: z.number().default(-1),
  explanation: z.string().default(""),
  modelAnswer: z.string().default(""),
  valuePoints: z.array(z.string()).default([]),
  diagramKind: z.string().default("none"),
  circuit: z.unknown().optional(),
});
export type ModelQuestion = z.input<typeof ModelQuestion>;

const ModelPaper = z.object({ questions: z.array(ModelQuestion).min(1) });

export type ReadResult = { ok: true; paper: PracticePaper } | { ok: false; problem: string };

/** Turns Gemini's answer (JSON text) into a Practice Paper for the plan, or says what is wrong with it. */
export function readModelPaper(text: string, plan: PaperPlan): ReadResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, problem: "The answer is not JSON" };
  }
  const parsed = ModelPaper.safeParse(json);
  if (!parsed.success) return { ok: false, problem: z.prettifyError(parsed.error) };

  const found: FormatCounts = {};
  for (const q of parsed.data.questions) found[q.format as QuestionFormatId] = (found[q.format as QuestionFormatId] ?? 0) + 1;
  const wanted = JSON.stringify(Object.entries(plan.counts).sort());
  if (JSON.stringify(Object.entries(found).sort()) !== wanted) {
    return { ok: false, problem: `Asked for ${wanted}, got ${JSON.stringify(Object.entries(found).sort())}` };
  }

  const questions: Question[] = [];
  for (const [index, q] of parsed.data.questions.entries()) {
    const built = buildQuestion(q, plan);
    if (typeof built === "string") return { ok: false, problem: `Question ${index + 1}: ${built}` };
    const diagram = readDiagram(q, plan);
    if (typeof diagram === "string") return { ok: false, problem: `Question ${index + 1}: ${diagram}` };
    questions.push(diagram ? { ...built, diagram } : built);
  }

  const ordered = questions
    .map((question, order) => ({ question, order }))
    .sort((a, b) => a.question.section.localeCompare(b.question.section) || a.order - b.order)
    .map(({ question }, i) => ({ ...question, id: `ai-${i + 1}` }));

  const checked = PracticePaper.safeParse({
    version: PRACTICE_PAPER_VERSION,
    subjectId: plan.subject.id,
    source: "ai",
    questions: ordered,
  });
  return checked.success ? { ok: true, paper: checked.data } : { ok: false, problem: z.prettifyError(checked.error) };
}

/** One Question for the plan, or what is wrong with it. */
function buildQuestion(q: z.output<typeof ModelQuestion>, plan: PaperPlan): Question | string {
  const format = q.format as QuestionFormatId;
  if (!plan.chapters.includes(q.chapter)) return `the Chapter "${q.chapter}" is not one asked for`;
  const base = {
    id: "ai",
    marks: questionFormat(format).marks,
    section: sectionFor(plan.subject.id, format),
    chapter: q.chapter,
    topic: q.topic.trim() || q.chapter,
  };
  const has = (value: string) => value.trim() !== "";
  const objective = () => {
    if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) return "no correct option";
    if (!has(q.explanation)) return "no explanation";
    return null;
  };
  const fourOptions = () => (q.options.length === 4 && q.options.every(has) ? null : "not 4 options");

  switch (format) {
    case "mcq": {
      const problem = fourOptions() ?? objective() ?? (has(q.question) ? null : "no question");
      if (problem) return problem;
      return { ...base, format, question: q.question, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation };
    }
    case "ar": {
      const problem = objective() ?? (has(q.assertion) && has(q.reason) ? null : "no Assertion or Reason");
      if (problem) return problem;
      return {
        ...base,
        format,
        question: AR_QUESTION,
        assertion: q.assertion,
        reason: q.reason,
        options: AR_OPTIONS,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    }
    case "competency": {
      const problem = fourOptions() ?? objective() ?? (has(q.question) && has(q.passage) ? null : "no question or passage");
      if (problem) return problem;
      if (!plan.passageTypes.includes(q.passageType as PassageType)) return `the passage type "${q.passageType}" is not allowed`;
      return {
        ...base,
        format,
        question: q.question,
        passage: q.passage,
        passageType: q.passageType as PassageType,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    }
    case "short":
    case "long": {
      const points = q.valuePoints.filter(has);
      if (!has(q.question)) return "no question";
      if (!has(q.modelAnswer)) return "no Model Answer";
      if (points.length === 0) return "no Value Points";
      return { ...base, format, question: q.question, modelAnswer: q.modelAnswer, valuePoints: points };
    }
    default:
      return `the format "${q.format}" is not one asked for`;
  }
}

// Circuit Diagrams (docs/adr/0005). The model writes a circuit's Diagram Spec
// in a flat shape, with -1 and "" for unknown and none; Uttar checks it with
// CircuitSpec and draws it in the app.

const CIRCUIT_PROMPT = [
  "",
  "Circuit diagrams: Uttar can draw a circuit for a Question, as in the NCERT textbook. Give one only where a board paper would show a circuit, such as finding a current, a potential difference or an equivalent resistance, and write the question about \"the circuit shown\". Every other Question has \"diagramKind\": \"none\".",
  "Never give a circuit to a Question that asks the student to draw a circuit: the drawing would give the answer away. The drawing labels only the resistors (R1, R2, ...), the battery, the plug key (K), the ammeter (A) and the voltmeter (V), so the question may name only those; never refer to points such as A and B or terminals the drawing doesn't show, or to parts it can't draw, such as bulbs or rheostats.",
  '- "diagramKind": "circuit" for a Question with a circuit, otherwise "none".',
  '- "circuit": only for a Question with a circuit; leave it out otherwise. It must match the question, answer and options exactly.',
  '  - "batteryVolts": the battery\'s voltage in volts, or -1 if the student must find it.',
  '  - "resistors": each resistor with "name" (R1, R2, ...) and "ohms", or -1 if the student must find it. At most 8.',
  `  - "blocks": the network from one end to the other, as blocks in series. Each block has "branches" in parallel, and each branch lists the "resistors" in series on it, by name. Use every resistor exactly once. A single resistor in series is a block with one branch. The network is at most ${MAX_WIDE} resistors from one end to the other.`,
  '  - "ammeter": true for an ammeter in the main line. "voltmeterAcross": the name of the resistor a voltmeter is across, or "". "key": true for a plug key in the main line.',
];

const CIRCUIT_SCHEMA = (() => {
  const object = (properties: Record<string, object>) => {
    const order = Object.keys(properties);
    return { type: "OBJECT", properties, required: order, propertyOrdering: order };
  };
  const names = { type: "ARRAY", items: { type: "STRING" } };
  return object({
    batteryVolts: { type: "NUMBER" },
    resistors: { type: "ARRAY", items: object({ name: { type: "STRING" }, ohms: { type: "NUMBER" } }) },
    blocks: { type: "ARRAY", items: object({ branches: { type: "ARRAY", items: object({ resistors: names }) } }) },
    ammeter: { type: "BOOLEAN" },
    voltmeterAcross: { type: "STRING" },
    key: { type: "BOOLEAN" },
  });
})();

/** A value the student must find is -1 in the model's answer and null in a Diagram Spec. */
const unknownAsNull = z.number().transform((value) => (value === -1 ? null : value));

const ModelCircuit = z
  .object({
    batteryVolts: unknownAsNull,
    resistors: z.array(z.object({ name: z.string().trim(), ohms: unknownAsNull })),
    blocks: z.array(z.object({ branches: z.array(z.object({ resistors: z.array(z.string().trim()) })) })),
    ammeter: z.boolean(),
    voltmeterAcross: z.string().trim(),
    key: z.boolean(),
  })
  .transform((c) => ({
    kind: "circuit" as const,
    batteryVolts: c.batteryVolts,
    resistors: c.resistors,
    blocks: c.blocks.map((block) => ({ branches: block.branches.map((branch) => branch.resistors) })),
    ammeter: c.ammeter,
    voltmeterAcross: c.voltmeterAcross === "" ? null : c.voltmeterAcross,
    key: c.key,
  }));

/**
 * A Question's Diagram Spec, none, or what is wrong with it. A Diagram the
 * plan didn't offer is dropped, so an app that can't draw it never gets one.
 */
function readDiagram(q: z.output<typeof ModelQuestion>, plan: PaperPlan): DiagramSpec | undefined | string {
  if (q.diagramKind !== "circuit" || !plan.diagramKinds.includes("circuit")) return undefined;
  const raw = ModelCircuit.safeParse(q.circuit);
  if (!raw.success) return `the circuit is not in the asked-for shape: ${z.prettifyError(raw.error)}`;
  const spec = CircuitSpec.safeParse(raw.data);
  return spec.success ? spec.data : `the circuit can't be drawn: ${z.prettifyError(spec.error)}`;
}
