// What the AI is asked for and how its answer becomes a Practice Paper
// (docs/adr/0002): the plan (how many Questions of each Question Format, in
// which Section), the prompt, the JSON shape Gemini must answer in, and the
// checks that turn the answer into a PracticePaper.
//
// Uttar decides the marks, Sections, ids and the Assertion–Reason options
// itself; the model writes only the Questions and their Marking Scheme.

import {
  CircuitSpec,
  type DiagramKind,
  LANGUAGE_WORDS,
  MAX_WIDE,
  PRACTICE_PAPER_VERSION,
  PracticePaper,
  RayElement,
  RaySpec,
  chaptersFor,
  diagramKindsFor,
  questionFormat,
  subjects,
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
    ...diagramPrompt(plan.diagramKinds),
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
    ...Object.fromEntries(plan.diagramKinds.map((kind) => [kind, DIAGRAMS[kind].schema])),
  };
  const order = Object.keys(fields);
  // Every field is required except a Diagram Spec, which only a Question with a Diagram writes.
  const required = order.filter((field) => !(plan.diagramKinds as string[]).includes(field));
  return {
    type: "OBJECT",
    properties: {
      questions: { type: "ARRAY", items: { type: "OBJECT", properties: fields, required, propertyOrdering: order } },
    },
    required: ["questions"],
  };
}

// Loose, so each kind of Diagram's spec stays under its own field (DIAGRAMS).
const ModelQuestion = z.looseObject({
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

// Diagrams (docs/adr/0005). The model writes a Question's Diagram Spec in a
// flat shape under a field named after its kind, with placeholders for
// unknown and none; each kind's reader turns that into a Diagram Spec, which
// is checked by its schema in @uttar/content and drawn by the app.

/** What the Worker needs to ask for one kind of Diagram and read it back. */
interface DiagramAsk {
  /** What the drawing is called in a problem, such as "the circuit". */
  name: string;
  /** Its lines in the prompt. */
  prompt: readonly string[];
  /** Its field in the response schema. */
  schema: object;
  /** The model's flat shape, turned into a Diagram Spec (not yet checked). */
  shape: z.ZodType<unknown>;
  /** The Diagram Spec's checks. */
  spec: z.ZodType<DiagramSpec>;
}

/** A Gemini response-schema object with every property required, in order. */
const object = (properties: Record<string, object>) => {
  const order = Object.keys(properties);
  return { type: "OBJECT", properties, required: order, propertyOrdering: order };
};

/** A value the student must find is -1 (circuits) or 0 (ray diagrams) in the model's answer, and null in a Diagram Spec. */
const placeholderAsNull = (placeholder: number) => z.number().transform((value) => (value === placeholder ? null : value));

const CIRCUIT: DiagramAsk = {
  name: "circuit",
  prompt: [
    "Circuits: give one where a board paper would show a circuit, such as finding a current, a potential difference or an equivalent resistance, and write the question about \"the circuit shown\". The drawing labels only the resistors (R1, R2, ...), the battery, the plug key (K), the ammeter (A) and the voltmeter (V), so the question may name only those; never refer to points such as A and B or terminals the drawing doesn't show, or to parts it can't draw, such as bulbs or rheostats.",
    '- "circuit": only for a Question with a circuit; leave it out otherwise. It must match the question, answer and options exactly.',
    '  - "batteryVolts": the battery\'s voltage in volts, or -1 if the student must find it.',
    '  - "resistors": each resistor with "name" (R1, R2, ...) and "ohms", or -1 if the student must find it. At most 8.',
    `  - "blocks": the network from one end to the other, as blocks in series. Each block has "branches" in parallel, and each branch lists the "resistors" in series on it, by name. Use every resistor exactly once. A single resistor in series is a block with one branch. The network is at most ${MAX_WIDE} resistors from one end to the other.`,
    '  - "ammeter": true for an ammeter in the main line. "voltmeterAcross": the name of the resistor a voltmeter is across, or "". "key": true for a plug key in the main line.',
  ],
  schema: object({
    batteryVolts: { type: "NUMBER" },
    resistors: { type: "ARRAY", items: object({ name: { type: "STRING" }, ohms: { type: "NUMBER" } }) },
    blocks: { type: "ARRAY", items: object({ branches: { type: "ARRAY", items: object({ resistors: { type: "ARRAY", items: { type: "STRING" } } }) } }) },
    ammeter: { type: "BOOLEAN" },
    voltmeterAcross: { type: "STRING" },
    key: { type: "BOOLEAN" },
  }),
  shape: z
    .object({
      batteryVolts: placeholderAsNull(-1),
      resistors: z.array(z.object({ name: z.string().trim(), ohms: placeholderAsNull(-1) })),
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
    })),
  spec: CircuitSpec,
};

const RAY: DiagramAsk = {
  name: "ray diagram",
  prompt: [
    "Ray diagrams: one spherical mirror or one thin lens, with an object standing on its principal axis. Give one where a board paper would show the setup, such as finding the position, nature or size of an image, or a focal length, and write the question about \"the figure\". Never for a glass slab, a prism, the eye, or two lenses or mirrors together.",
    "The drawing labels only P (the mirror's pole), F and C for a mirror; O (the optical centre), F1, F2, 2F1 and 2F2 for a lens; the object's height; the object's and image's distances from the mirror or lens; and the focal length. Call them \"the object\" and \"the image\": the drawing doesn't letter them, so never write AB, A'B', M or N.",
    '- "ray": only for a Question with a ray diagram; leave it out otherwise. It must match the question, answer and options exactly. Distances are in cm, with signs in the New Cartesian sign convention: measured from P or O, positive in the direction of the incident light, negative against it. The object is on the left, so its distance is negative. Write 0 for any value the question doesn\'t give. If the question gives a power, give the focal length in cm (f = 100/P).',
    `  - "element": ${RayElement.options.map((e) => `"${e}"`).join(", ")}.`,
    '  - "focalLength": negative for a concave mirror or lens (for example -15), positive for a convex mirror or lens (for example 20).',
    '  - "objectDistance": negative, for example -30. Keep the object between 0.2 and 6 focal lengths away.',
    '  - "objectHeight": the object\'s height in cm.',
    '  - "imageDistance": for a mirror, negative in front of it (real) and positive behind it (virtual); for a lens, positive on the far side (real) and negative on the object\'s side (virtual). It must agree with 1/v + 1/u = 1/f for a mirror or 1/v - 1/u = 1/f for a lens. 0 when the object is at F (the image is at infinity).',
    '  - "showImage": true to draw the image and the rays that form it, only when the question gives the image away (its distance or its position); false when the student must find the image.',
    "  Give at least two of focalLength, objectDistance and imageDistance.",
  ],
  schema: object({
    element: { type: "STRING", enum: [...RayElement.options] },
    focalLength: { type: "NUMBER" },
    objectDistance: { type: "NUMBER" },
    objectHeight: { type: "NUMBER" },
    imageDistance: { type: "NUMBER" },
    showImage: { type: "BOOLEAN" },
  }),
  shape: z
    .object({
      element: z.string().trim(),
      focalLength: placeholderAsNull(0),
      objectDistance: placeholderAsNull(0),
      objectHeight: placeholderAsNull(0),
      imageDistance: placeholderAsNull(0),
      showImage: z.boolean(),
    })
    .transform((r) => ({ kind: "ray" as const, ...r })),
  spec: RaySpec,
};

/** Every kind of Diagram the Worker can ask for. A new kind is one entry here, with its Diagram Spec in @uttar/content. */
const DIAGRAMS: Record<DiagramKind, DiagramAsk> = { circuit: CIRCUIT, ray: RAY };

/** The prompt's Diagram section, for the kinds the plan offers; nothing when it offers none. */
function diagramPrompt(kinds: readonly DiagramKind[]): string[] {
  if (kinds.length === 0) return [];
  return [
    "",
    "Diagrams: Uttar can draw a Diagram for a Question, as in the NCERT textbook, from the values you give. Give one only where a board paper would show one; most Questions have none.",
    "Never give a Diagram to a Question that asks the student to draw one: the drawing would give the answer away. The question may name only what the drawing labels, as listed below.",
    `- "diagramKind": ${kinds.map((kind) => `"${kind}"`).join(" or ")} for a Question with that Diagram, otherwise "none".`,
    ...kinds.flatMap((kind) => DIAGRAMS[kind].prompt),
  ];
}

/**
 * A Question's Diagram Spec, none, or what is wrong with it. A Diagram the
 * plan didn't offer is dropped, so an app that can't draw it never gets one.
 */
function readDiagram(q: z.output<typeof ModelQuestion>, plan: PaperPlan): DiagramSpec | undefined | string {
  const kind = plan.diagramKinds.find((offered) => offered === q.diagramKind);
  if (!kind) return undefined;
  const ask = DIAGRAMS[kind];
  const raw = ask.shape.safeParse(q[kind]);
  if (!raw.success) return `the ${ask.name} is not in the asked-for shape: ${z.prettifyError(raw.error)}`;
  const spec = ask.spec.safeParse(raw.data);
  return spec.success ? spec.data : `the ${ask.name} can't be drawn: ${z.prettifyError(spec.error)}`;
}
