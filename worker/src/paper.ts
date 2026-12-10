// What the AI is asked for and how its answer becomes a Practice Paper
// (docs/adr/0002): the plan (how many Questions of each Question Format, in
// which Section), the prompt, the JSON shape Gemini must answer in, and the
// checks that turn the answer into a PracticePaper.
//
// Uttar decides the marks, Sections, ids and the Assertion–Reason options
// itself; the model writes only the Questions and their Marking Scheme.

import {
  CircuitSpec,
  HeightsSpec,
  SIGHT_ANGLES,
  TangentsSpec,
  TriangleSpec,
  type DiagramKind,
  LANGUAGE_WORDS,
  MAX_OBJECT_FOCAL_LENGTHS,
  MAX_WIDE,
  MIN_OBJECT_FOCAL_LENGTHS,
  PRACTICE_PAPER_VERSION,
  PracticePaper,
  RayElement,
  RaySpec,
  Show,
  chaptersFor,
  isMirror,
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
import { labelsStated, pointsNamed } from "./stated.ts";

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
  /** Its lines in the prompt. */
  prompt: readonly string[];
  /** Its field in the response schema. */
  schema: object;
  /**
   * The model's flat shape turned into a checked Diagram Spec, none if it
   * can't be shown without giving the answer away, or what is wrong with it.
   * `question` is the Question's own words (and passage).
   */
  read: (raw: unknown, question: string) => DiagramSpec | undefined | string;
}

/** Reads the model's flat shape and checks the Diagram Spec it makes. */
function reader<T>(name: string, shape: z.ZodType<T>, spec: z.ZodType<DiagramSpec>) {
  return (raw: unknown): DiagramSpec | string => {
    const read = shape.safeParse(raw);
    if (!read.success) return `the ${name} is not in the asked-for shape: ${z.prettifyError(read.error)}`;
    const checked = spec.safeParse(read.data);
    return checked.success ? checked.data : `the ${name} can't be drawn: ${z.prettifyError(checked.error)}`;
  };
}

/** A Gemini response-schema object with every property required, in order. */
const object = (properties: Record<string, object>) => {
  const order = Object.keys(properties);
  return { type: "OBJECT", properties, required: order, propertyOrdering: order };
};

/** A circuit's value the student must find is -1 in the model's answer, and null in a Diagram Spec. */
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

const CIRCUIT: DiagramAsk = {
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
  read: reader("circuit", ModelCircuit, CircuitSpec),
};

/** Which distance a ray-diagram Question asks the student to find; the drawing shows it as "?". */
const RAY_FIND = ["none", "focalLength", "objectDistance", "imageDistance"] as const;

const ModelRay = z
  .object({
    find: z.enum(RAY_FIND),
    element: z.string().trim(),
    focalLength: z.number(),
    objectDistance: z.number(),
    imageDistance: z.number().transform((v) => (v === 0 ? null : v)),
    objectHeight: z.number().transform((h) => (h === 0 ? null : h)),
    showImage: z.boolean(),
  })
  .transform((r) => ({ kind: "ray" as const, ...r }));

const RAY: DiagramAsk = {
  prompt: [
    "Ray diagrams: one spherical mirror or one thin lens, with an object standing on its principal axis. Give a ray diagram to 2 to 4 of the Questions that work out an image's position, nature or size, a magnification or a focal length for one mirror or lens with an object at a given distance, and write the question about \"the mirror (or lens) in the figure\". Never for a glass slab, a prism, the eye, two lenses or mirrors together, or a Question with no object distance or focal length.",
    "The drawing labels only P (the mirror's pole), F and C for a mirror; O (the optical centre), F1, F2, 2F1 and 2F2 for a lens; the object's height; the object's and image's distances from the mirror or lens; and the focal length. Call them \"the object\" and \"the image\": the drawing doesn't letter them, so never write AB, A'B', M or N.",
    '- "ray": only for a Question with a ray diagram; leave it out otherwise. Give the true values of the whole setup, worked out to match the question, answer and options exactly; Uttar hides the one the student must find. Distances are in cm, with signs in the New Cartesian sign convention: measured from P or O, positive in the direction of the incident light, negative against it. The object is on the left, so its distance is negative. If the question gives a power, give the focal length in cm (f = 100/P).',
    `  - "find": first, the distance the question asks the student to work out, which Uttar shows as "?": ${RAY_FIND.map((f) => `"${f}"`).join(", ")}.`,
    `  - "element": ${RayElement.options.map((e) => `"${e}"`).join(", ")}.`,
    '  - "focalLength": negative for a concave mirror or lens (for example -15), positive for a convex mirror or lens (for example 20).',
    `  - "objectDistance": negative, for example -30. Keep the object between ${MIN_OBJECT_FOCAL_LENGTHS} and ${MAX_OBJECT_FOCAL_LENGTHS} focal lengths away.`,
    '  - "imageDistance": for a mirror, negative in front of it (real) and positive behind it (virtual); for a lens, positive on the far side (real) and negative on the object\'s side (virtual). It must agree with 1/v + 1/u = 1/f for a mirror or 1/v - 1/u = 1/f for a lens. 0 only when the object is at F (the image is at infinity).',
    '  - "objectHeight": the object\'s height in cm if the question states it, otherwise 0.',
    '  - "showImage": true to draw the image and the rays that form it when the question gives the image\'s position away; false when the student must find the image or its nature. An image distance the question gives is always drawn.',
  ],
  schema: object({
    find: { type: "STRING", enum: [...RAY_FIND] },
    element: { type: "STRING", enum: [...RayElement.options] },
    focalLength: { type: "NUMBER" },
    objectDistance: { type: "NUMBER" },
    imageDistance: { type: "NUMBER" },
    objectHeight: { type: "NUMBER" },
    showImage: { type: "BOOLEAN" },
  }),
  read: (raw, question) => {
    const read = ModelRay.safeParse(raw);
    if (!read.success) return `the ray diagram is not in the asked-for shape: ${z.prettifyError(read.error)}`;
    const { find, ...setup } = read.data;
    // The model gives the whole setup, so the formulas check every value.
    const whole = RaySpec.safeParse(setup);
    if (!whole.success) return `the ray diagram can't be drawn: ${z.prettifyError(whole.error)}`;
    // Then the drawing shows only what the Question gives: not the distance the
    // model says is asked for, nor any value the Question doesn't state (the
    // #28 trial: the model often named the wrong one). Hiding the image distance
    // hides the image too.
    const spec = whole.data;
    const f = spec.focalLength;
    const hiddenIf = (asked: boolean, value: number | null) => ({ value, show: asked || value === null ? "?" : "value" });
    // A focal length may be stated as a power (100/f D) or, when the Question names one, a mirror's radius (2f):
    // with the object at C, 2f is also the object's distance.
    const focal = { ...hiddenIf(find === "focalLength", f), alternatives: f === null ? [] : [100 / f, ...(isMirror(spec.element) && /radius/i.test(question) ? [2 * f] : [])] };
    const [focalShow, objectShow, imageShow, heightShow] = labelsStated(question, [
      focal,
      hiddenIf(find === "objectDistance", spec.objectDistance),
      hiddenIf(find === "imageDistance", spec.imageDistance),
      hiddenIf(false, spec.objectHeight),
    ]);
    const shown: RaySpec = {
      ...spec,
      focalLength: focalShow === "value" ? f : null,
      objectDistance: objectShow === "value" ? spec.objectDistance : null,
      imageDistance: imageShow === "value" ? spec.imageDistance : null,
      objectHeight: heightShow === "value" ? spec.objectHeight : null,
    };
    if (shown.imageDistance === null && spec.imageDistance !== null) shown.showImage = false;
    // Too little left to draw from: no Diagram, rather than a failed paper.
    const checked = RaySpec.safeParse(shown);
    return checked.success ? checked.data : undefined;
  },
};

// Geometry Diagrams (Class 10 Mathematics). Each length or angle is a Measure:
// its true value, for drawing to scale and checking, and its label.

const GEOMETRY_PROMPT = [
  "Geometry figures: write the question so that every value the student is given is in its own words, never only in the figure, and name points with the figure's capital letters. Never give a figure to a Question that asks the student to draw or construct one.",
  'Each measure in a figure has "value", its true value, worked out even when the student must find it (0 only if the question doesn\'t fix it), and "show": "value" to label it with its number, "?" for what the student must find, the question\'s own short name for it ("x", "2x", "x + 2", "x - 1", "h" or "θ"; at most one letter), or "none" to leave it unlabelled. Never write units or the number itself in "show".',
];

const MEASURE_SCHEMA = object({ value: { type: "NUMBER" }, show: { type: "STRING" } });

/** A number or surd written as a label, perhaps with its unit or a degree sign: the model's way of saying "value". */
const WRITTEN_NUMBER = /^(?:\d+(?:\.\d+)?|\d*\s*(?:√|root|sqrt)\s*\(?\d+\)?)\s*(?:°|º|m|cm|degrees?)?$/i;

/** The model's label for a Measure, in Uttar's words; a label Uttar can't show is left off. */
function readShow(written: string): Show {
  const show = written.trim().replace(/\btheta\b/gi, "θ");
  if (show === "") return "none";
  if (WRITTEN_NUMBER.test(show)) return "value";
  const tidy = Show.safeParse(show.replace(/\s*[-−]\s*/, " − ").replace(/\s*\+\s*/, " + "));
  return tidy.success ? tidy.data : "none";
}

/** A Measure in the model's answer: 0 is no value. */
const ModelMeasure = z.object({
  value: z.number().transform((v) => (v === 0 ? null : v)),
  show: z.string().transform(readShow),
});
type ModelMeasure = z.output<typeof ModelMeasure>;

/** Labels each Measure as the Question allows (stated.ts). */
function stateMeasures<T extends ModelMeasure>(question: string, measures: { measure: T; angle?: boolean }[]): T[] {
  const shows = labelsStated(question, measures.map(({ measure, angle }) => ({ ...measure, angle })));
  return measures.map(({ measure }, i) => ({ ...measure, show: shows[i]! }));
}

/**
 * A Measure the figure doesn't label, without its value: the model makes up
 * values it isn't asked for, which may not fit (the #29 trial), and the
 * drawing only needs them to pick a shape.
 */
const unlabelled = <T extends ModelMeasure>(m: T): T => (m.show === "none" ? { ...m, value: null } : m);

/** The figure from the model's values, or failing that, from only the values it labels. */
function firstFit<T>(build: (forget: <M extends ModelMeasure>(m: M) => M) => z.ZodSafeParseResult<T>): z.ZodSafeParseResult<T> {
  const whole = build((m) => m);
  return whole.success ? whole : build(unlabelled);
}

const ModelHeights = z.object({
  object: z.string().trim(),
  unit: z.string().trim(),
  top: z.string().trim(),
  foot: z.string().trim(),
  height: ModelMeasure,
  points: z.array(
    z.object({ name: z.string().trim(), side: z.string().trim(), angle: ModelMeasure, distance: ModelMeasure, from: z.string().trim() }),
  ),
});

/**
 * Heights Questions the figure can't show: a slanted rope, ladder or wire
 * isn't drawn, nor anything in the air (the #29 trial drew a circus rope as a
 * pole's ground distance), nor two structures at once.
 */
const NOT_ONE_TOWER = /\b(ropes?|ladders?|wires?|strings?|kites?|balloons?|aeroplanes?|airplanes?|birds?|clouds?|bridges?|flag ?staffs?|flagpoles?)\b/i;
const STRUCTURES = /\b(tower|building|pole|tree|lighthouse|chimney)s?\b/gi;

const HEIGHTS: DiagramAsk = {
  prompt: [
    "Heights and distances: one tower, building, pole or tree on level ground, with its top seen from one or two points on the ground at angles of elevation (from the point) or depression (from the top) of 30°, 45° or 60°. Set \"diagramKind\" to \"heights\" and give the figure for 2 to 4 of the Questions, those that find a height or a distance this way, and write the question about \"the figure\". Never for an observer's own height, two towers or buildings, a flagstaff or tank on a building, a rope, ladder or wire, a balloon, aeroplane, bird or kite, an observer on a bridge or building looking at something else, or any other angle. The figure labels only the top, the foot and the points by their letters, the height, the distances along the ground and the angles.",
    ...GEOMETRY_PROMPT,
    '- "heights": only for a Question with a heights figure; leave it out otherwise.',
    '  - "object": "tower", "building", "pole" or "tree". "unit": "m" or "cm". "top" and "foot": the capital letters of its top and foot.',
    '  - "height": a measure, the height of the top above the foot.',
    '  - "points": one or two, nearest the foot first on each side: "name" (a capital letter), "side" ("left", or "right" only for a point on the other side of the tower from the first), "angle" (a measure: 30, 45 or 60), "distance" (a measure: from the foot for the first point on its side, from the nearer point for the second), and "from": "ground" for an angle of elevation or "top" for an angle of depression.',
  ],
  schema: object({
    object: { type: "STRING", enum: ["tower", "building", "pole", "tree"] },
    unit: { type: "STRING", enum: ["m", "cm"] },
    top: { type: "STRING" },
    foot: { type: "STRING" },
    height: MEASURE_SCHEMA,
    points: {
      type: "ARRAY",
      items: object({
        name: { type: "STRING" },
        side: { type: "STRING", enum: ["left", "right"] },
        angle: MEASURE_SCHEMA,
        distance: MEASURE_SCHEMA,
        from: { type: "STRING", enum: ["ground", "top"] },
      }),
    },
  }),
  read: (raw, question) => {
    const read = ModelHeights.safeParse(raw);
    if (!read.success) return `the heights figure is not in the asked-for shape: ${z.prettifyError(read.error)}`;
    const h = read.data;
    if (NOT_ONE_TOWER.test(question) || new Set([...question.matchAll(STRUCTURES)].map((m) => m[1]!.toLowerCase())).size > 1) return undefined;
    // The model gives an angle the student must find as 0 (the #29 trial), so it is worked out from the height and distance.
    const points = withSightAngles(h);
    if (!points) return undefined;
    // Angles are always 30°, 45° or 60°, so only lengths are forgotten.
    const spec = firstFit((forget) => {
      const [height, ...rest] = stateMeasures(question, [
        { measure: forget(h.height) },
        ...points.flatMap((p) => [{ measure: forget(p.distance) }, { measure: p.angle, angle: true }]),
      ]);
      return HeightsSpec.safeParse({
        ...h,
        kind: "heights",
        height,
        points: points.map((p, i) => ({ ...p, distance: rest[2 * i], angle: rest[2 * i + 1] })),
      });
    });
    // A figure that can't be drawn, or whose numbers disagree, is left off rather than failing the paper: in the
    // #29 trial a disagreeing figure was a ladder Question drawn as a tower, with the Question itself right.
    if (!spec.success || !namesOnly(question, [spec.data.top, spec.data.foot, ...spec.data.points.map((p) => p.name)])) return undefined;
    return spec.data;
  },
};

/** Whether the Question names only points the figure letters (the #29 trial: "pole T" drawn as AB). */
function namesOnly(question: string, figure: string[]): boolean {
  return [...pointsNamed(question)].every((name) => figure.includes(name));
}

/** Each point with its angle, worked out from the height and its distance from the foot if the model left it out; none if that can't be done. */
function withSightAngles(h: z.output<typeof ModelHeights>): z.output<typeof ModelHeights>["points"] | undefined {
  const fromFoot: (number | null)[] = [];
  const points = h.points.map((p, i) => {
    const before = h.points.slice(0, i).findIndex((other) => other.side === p.side);
    const nearer = before === -1 ? 0 : fromFoot[before]!;
    fromFoot.push(p.distance.value === null || nearer === null ? null : nearer + p.distance.value);
    if (p.angle.value !== null) return p;
    const distance = fromFoot[i]!;
    if (h.height.value === null || distance === null) return undefined;
    const degrees = (Math.atan(h.height.value / distance) * 180) / Math.PI;
    const angle = SIGHT_ANGLES.find((a) => Math.abs(a - degrees) < 1);
    return angle === undefined ? undefined : { ...p, angle: { ...p.angle, value: angle } };
  });
  return points.every((p) => p !== undefined) ? points : undefined;
}

const ModelTriangle = z.object({
  vertices: z.array(z.string().trim()).length(3),
  unit: z.string().trim(),
  sides: z.array(ModelMeasure).length(3),
  angles: z.array(ModelMeasure).length(3),
  parallel: z.object({ d: z.string().trim(), e: z.string().trim(), ad: ModelMeasure, db: ModelMeasure, ae: ModelMeasure, ec: ModelMeasure, de: ModelMeasure }),
});

const TRIANGLE: DiagramAsk = {
  prompt: [
    "Triangles: one triangle, perhaps with a line DE parallel to one side as in the Basic Proportionality Theorem. Set \"diagramKind\" to \"triangle\" and give the figure for 2 to 4 of the Questions that work with one triangle's sides and angles, or with a line parallel to one side, and write the question about \"the figure\". Never for two separate triangles, a quadrilateral or trapezium, a Question about areas, or a proof with no lengths or angles. The figure labels only the vertices and D and E by their letters, the sides, the angles, and the parts of the sides and DE that the parallel line makes.",
    ...GEOMETRY_PROMPT,
    '- "triangle": only for a Question with a triangle figure; leave it out otherwise.',
    '  - "vertices": the three capital letters in order. The side from the second to the third is the base, drawn along the bottom, and the side a parallel line is parallel to. "unit": "cm" or "m".',
    '  - "sides": three measures: from the first vertex to the second, from the second to the third, and from the third to the first.',
    '  - "angles": three measures in degrees, at the first, second and third vertices. A right angle is 90.',
    '  - "parallel": the line DE parallel to the base: "d", the capital letter of the point on the side from the first vertex to the second, and "e", on the side from the first to the third; and the measures "ad" (from the first vertex to D), "db" (from D to the second vertex), "ae", "ec" and "de". With no parallel line, "d" and "e" are "" and every measure is 0 with "none".',
  ],
  schema: object({
    vertices: { type: "ARRAY", items: { type: "STRING" } },
    unit: { type: "STRING", enum: ["cm", "m"] },
    sides: { type: "ARRAY", items: MEASURE_SCHEMA },
    angles: { type: "ARRAY", items: MEASURE_SCHEMA },
    parallel: object({ d: { type: "STRING" }, e: { type: "STRING" }, ad: MEASURE_SCHEMA, db: MEASURE_SCHEMA, ae: MEASURE_SCHEMA, ec: MEASURE_SCHEMA, de: MEASURE_SCHEMA }),
  }),
  read: (raw, question) => {
    const read = ModelTriangle.safeParse(raw);
    if (!read.success) return `the triangle figure is not in the asked-for shape: ${z.prettifyError(read.error)}`;
    const t = read.data;
    const p = t.parallel.d === "" ? null : t.parallel;
    const parallelParts = p ? [p.ad, p.db, p.ae, p.ec, p.de] : [];
    // A right angle is kept even unlabelled, as the drawing marks it with its square, but only where the
    // Question has one: the #29 trial's model put one into a BPT triangle.
    const rightAngled = /\bright[- ]?angled?\b|\bright angle|90\s*(?:°|º|degrees?)|\bperpendicular/i.test(question);
    const unright = (m: ModelMeasure) => (m.value === 90 && m.show === "none" && !rightAngled ? { ...m, value: null } : m);
    const angles = t.angles.map(unright);
    const spec = firstFit((forget) => {
      const shown = stateMeasures(question, [
        ...t.sides.map((measure) => ({ measure: forget(measure) })),
        ...angles.map((measure) => ({ measure: measure.value === 90 ? measure : forget(measure), angle: true })),
        ...parallelParts.map((measure) => ({ measure: forget(measure) })),
      ]);
      const [ad, db, ae, ec, de] = shown.slice(6);
      return TriangleSpec.safeParse({
        kind: "triangle",
        unit: t.unit,
        vertices: t.vertices,
        sides: shown.slice(0, 3),
        angles: shown.slice(3, 6),
        parallel: p ? { d: p.d, e: p.e, ad, db, ae, ec, de } : null,
      });
    });
    // As with heights, a figure that can't be drawn, disagrees, or names other points is left off.
    const names = spec.success ? [...spec.data.vertices, ...(spec.data.parallel ? [spec.data.parallel.d, spec.data.parallel.e] : [])] : [];
    return spec.success && namesOnly(question, names) ? spec.data : undefined;
  },
};

const ModelTangents = z.object({
  centre: z.string().trim(),
  point: z.string().trim(),
  touches: z.array(z.string().trim()),
  unit: z.string().trim(),
  radius: ModelMeasure,
  distance: ModelMeasure,
  length: ModelMeasure,
  angleAtPoint: ModelMeasure,
  angleAtCentre: ModelMeasure,
});

/** Circle Questions the tangents figure doesn't show (the #29 trial drew tangents at a diameter's ends as tangents from P). */
const NOT_TWO_TANGENTS = /\b(diameter|parallel|chords?|concentric)\b/i;

const TANGENTS: DiagramAsk = {
  prompt: [
    "Circles and tangents: one circle with its centre, and one or two tangents to it from a point outside. Set \"diagramKind\" to \"tangents\" and give the figure for 2 to 4 of the Questions that find a tangent's length, the radius, the distance of the point from the centre, or the angle between two tangents this way, and write the question about \"the figure\". Never for a chord, two circles, a quadrilateral or triangle drawn round a circle, a tangent with no point outside the circle named, or a Question about areas. The figure labels only the centre, the point outside and the points where the tangents touch by their letters, the radius, the distance from the centre to the point outside, the tangents' length, and the two angles between the tangents and between the radii.",
    ...GEOMETRY_PROMPT,
    '- "tangents": only for a Question with a tangents figure; leave it out otherwise.',
    '  - "centre" and "point": the capital letters of the centre (usually O) and the point outside (usually P). "touches": the capital letters of the one or two points where the tangents touch the circle. "unit": "cm" or "m".',
    '  - "radius", "distance" (from the centre to the point outside) and "length" (of each tangent, from the point outside to where it touches): measures. The radius and the tangent meet at a right angle, so distance x distance = radius x radius + length x length.',
    '  - "angleAtPoint" and "angleAtCentre": with two tangents touching at A and B, the angles APB and AOB in degrees, which add up to 180. With one tangent, both are 0 with "none".',
  ],
  schema: object({
    centre: { type: "STRING" },
    point: { type: "STRING" },
    touches: { type: "ARRAY", items: { type: "STRING" } },
    unit: { type: "STRING", enum: ["cm", "m"] },
    radius: MEASURE_SCHEMA,
    distance: MEASURE_SCHEMA,
    length: MEASURE_SCHEMA,
    angleAtPoint: MEASURE_SCHEMA,
    angleAtCentre: MEASURE_SCHEMA,
  }),
  read: (raw, question) => {
    const read = ModelTangents.safeParse(raw);
    if (!read.success) return `the tangents figure is not in the asked-for shape: ${z.prettifyError(read.error)}`;
    const t = read.data;
    if (NOT_TWO_TANGENTS.test(question)) return undefined;
    const spec = firstFit((forget) => {
      const [radius, distance, length, angleAtPoint, angleAtCentre] = stateMeasures(question, [
        { measure: forget(t.radius) },
        { measure: forget(t.distance) },
        { measure: forget(t.length) },
        { measure: forget(t.angleAtPoint), angle: true },
        { measure: forget(t.angleAtCentre), angle: true },
      ]);
      return TangentsSpec.safeParse({ ...t, kind: "tangents", radius, distance, length, angleAtPoint, angleAtCentre });
    });
    return spec.success && namesOnly(question, [spec.data.centre, spec.data.point, ...spec.data.touches]) ? spec.data : undefined;
  },
};

/** Every kind of Diagram the Worker can ask for. A new kind is one entry here, with its Diagram Spec in @uttar/content. */
const DIAGRAMS: Record<DiagramKind, DiagramAsk> = { circuit: CIRCUIT, ray: RAY, triangle: TRIANGLE, heights: HEIGHTS, tangents: TANGENTS };

/** The prompt's Diagram section, for the kinds the plan offers; nothing when it offers none. */
function diagramPrompt(kinds: readonly DiagramKind[]): string[] {
  if (kinds.length === 0) return [];
  return [
    "",
    "Diagrams: Uttar can draw a Diagram for a Question, as in the NCERT textbook, from the values you give. Write 2 to 4 Questions with each kind of Diagram offered, as the lines for each kind below say; every other Question has none.",
    "Never give a Diagram to a Question that asks the student to draw one: the drawing would give the answer away. The question may name only what the drawing labels, as listed below.",
    `- "diagramKind": ${kinds.map((kind) => `"${kind}"`).join(" or ")} for a Question with that Diagram, otherwise "none".`,
    // Lines the geometry kinds share appear once.
    ...new Set(kinds.flatMap((kind) => DIAGRAMS[kind].prompt)),
  ];
}

/** A Question that asks for a drawing; its Diagram would give the answer away (the #26 and #28 trials). */
const ASKS_FOR_A_DRAWING = /\b(draw|sketch|construct)\b|\bhelp of a ray diagram\b/i;

/**
 * A Question's Diagram Spec, none, or what is wrong with it. A Diagram the
 * plan didn't offer is dropped, so an app that can't draw it never gets one,
 * and so is one on a Question that asks the student to draw.
 */
function readDiagram(q: z.output<typeof ModelQuestion>, plan: PaperPlan): DiagramSpec | undefined | string {
  const kind = plan.diagramKinds.find((offered) => offered === q.diagramKind);
  if (!kind || ASKS_FOR_A_DRAWING.test(q.question)) return undefined;
  return DIAGRAMS[kind].read(q[kind], `${q.question} ${q.passage}`);
}
