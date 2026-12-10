// Planning an AI Practice Paper, the prompt, and reading the model's answer.

import { describe, expect, it } from "vitest";
import { buildPrompt, formatCounts, planPaper, readModelPaper, responseSchema, sectionFor, type ModelQuestion } from "./paper.ts";
import { modelAnswer, modelQuestion, scienceRequest } from "./testing/papers.ts";

describe("formatCounts", () => {
  it("shares a Question Count across the formats like a board paper, every chosen format at least once", () => {
    expect(formatCounts(20, ["mcq", "ar", "competency", "short", "long"])).toEqual({ mcq: 10, ar: 2, competency: 2, short: 4, long: 2 });
    expect(formatCounts(5, ["mcq", "ar", "competency", "short", "long"])).toEqual({ mcq: 1, ar: 1, competency: 1, short: 1, long: 1 });
    expect(formatCounts(7, ["short"])).toEqual({ short: 7 });
  });

  it("adds up to the Question Count for every count and choice", () => {
    const all = ["mcq", "ar", "competency", "short", "long"] as const;
    for (let count = 1; count <= 39; count++) {
      for (let size = 1; size <= all.length; size++) {
        const counts = formatCounts(count, all.slice(0, size));
        expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(count);
      }
    }
  });

  it("gives the bigger formats first when there are fewer Questions than formats", () => {
    expect(formatCounts(2, ["mcq", "ar", "competency", "short", "long"])).toEqual({ mcq: 1, short: 1 });
  });
});

describe("sectionFor", () => {
  it("follows the Section Pattern's order of Long Answers and Case-Based Questions", () => {
    expect(["mcq", "ar", "short", "long", "competency"].map((f) => sectionFor("10-science", f as never))).toEqual([
      "Section A", "Section A", "Section C", "Section D", "Section E",
    ]);
    expect(sectionFor("12-phy", "competency")).toBe("Section D");
    expect(sectionFor("12-phy", "long")).toBe("Section E");
    // "Passage/Cartoon/Map" in Section D comes before the Long Answers in E.
    expect(sectionFor("12-pol", "competency")).toBe("Section D");
    expect(sectionFor("12-pol", "long")).toBe("Section E");
  });
});

describe("buildPrompt", () => {
  it("asks for the exact count of each format, from the Chapter Focus, at the board standard", () => {
    const prompt = buildPrompt(planPaper(scienceRequest({ count: 20, chapters: ["Ch 11: Electricity"] })));
    expect(prompt).toContain("Class 10 Science (CBSE code 086)");
    expect(prompt).toContain("exactly 20 Questions");
    expect(prompt).toContain("10 MCQ (1 mark each)");
    expect(prompt).toContain("4 Short Answer (3 marks each, 50–80 words)");
    expect(prompt).toContain("Ch 11: Electricity");
    expect(prompt).not.toContain("Ch 1: Chemical Reactions");
    expect(prompt).toContain("Sec A: 20 MCQs/A-R (1M)");
  });

  it("asks for a Language Subject's paper in its own language and Passage Mode", () => {
    const prompt = buildPrompt(planPaper(scienceRequest({ schoolClass: "10", subjectId: "10-hindi-a", chapters: [], passageMode: "unseen", formats: ["competency", "short"], count: 4 })));
    expect(prompt).toContain("in Hindi, in Devanagari script");
    expect(prompt).toContain("Unseen Passage");
  });
});

describe("responseSchema", () => {
  it("lets the model choose only the asked-for formats and the focused Chapters", () => {
    const schema = responseSchema(planPaper(scienceRequest({ formats: ["mcq", "long"], chapters: ["Ch 11: Electricity"] })));
    const item = schema.properties.questions.items.properties;
    expect(item.format.enum).toEqual(["mcq", "long"]);
    expect(item.chapter.enum).toEqual(["Ch 11: Electricity"]);
    expect(item.passageType.enum).toEqual(["None", "Case Study", "Source"]);
  });
});

describe("readModelPaper", () => {
  const plan = planPaper(scienceRequest({ count: 5 }));
  const five = (): ModelQuestion[] => ["long", "mcq", "competency", "short", "ar"].map((format) => modelQuestion(format as never));

  it("turns the answer into a Practice Paper in Section order with marks, Sections and ids set by Uttar", () => {
    const read = readModelPaper(modelAnswer(five()), plan);
    if (!read.ok) throw new Error(read.problem);
    const { paper } = read;
    expect(paper).toMatchObject({ version: 1, subjectId: "10-science", source: "ai" });
    expect(paper.questions.map((q) => [q.format, q.section, q.marks])).toEqual([
      ["mcq", "Section A", 1],
      ["ar", "Section A", 1],
      ["short", "Section C", 3],
      ["long", "Section D", 5],
      ["competency", "Section E", 4],
    ]);
    expect(paper.questions.map((q) => q.id)).toEqual(["ai-1", "ai-2", "ai-3", "ai-4", "ai-5"]);
  });

  it("gives Assertion–Reason Questions the four standard CBSE options", () => {
    const read = readModelPaper(modelAnswer(five()), plan);
    if (!read.ok) throw new Error(read.problem);
    const ar = read.paper.questions.find((q) => q.format === "ar");
    expect(ar).toMatchObject({
      assertion: "An assertion",
      reason: "A reason",
      options: expect.arrayContaining(["Assertion (A) is false but Reason (R) is true."]),
    });
  });

  const problems: [string, (qs: ModelQuestion[]) => unknown][] = [
    ["is not JSON", () => "{ not json"],
    ["has a Question too few", (qs) => qs.slice(1)],
    ["has the wrong mix of formats", (qs) => qs.map((q) => ({ ...q, format: "mcq" }))],
    ["has an MCQ without 4 options", (qs) => qs.map((q) => (q.format === "mcq" ? { ...q, options: ["a", "b"] } : q))],
    ["has no correct option", (qs) => qs.map((q) => (q.format === "mcq" ? { ...q, correctIndex: 4 } : q))],
    ["has a written Question without Value Points", (qs) => qs.map((q) => (q.format === "short" ? { ...q, valuePoints: [] } : q))],
    ["has a written Question without a Model Answer", (qs) => qs.map((q) => (q.format === "long" ? { ...q, modelAnswer: " " } : q))],
    ["has a case without its passage", (qs) => qs.map((q) => (q.format === "competency" ? { ...q, passage: "" } : q))],
    ["has an Assertion–Reason without its Reason", (qs) => qs.map((q) => (q.format === "ar" ? { ...q, reason: "" } : q))],
    ["names a Chapter outside the Subject", (qs) => qs.map((q) => ({ ...q, chapter: "Ch 99: Nothing" }))],
  ];
  for (const [name, change] of problems) {
    it(`says what is wrong when the answer ${name}`, () => {
      const changed = change(five());
      const read = readModelPaper(typeof changed === "string" ? changed : modelAnswer(changed as ModelQuestion[]), plan);
      expect(read.ok).toBe(false);
      if (!read.ok) expect(read.problem).not.toBe("");
    });
  }

  it("refuses a Chapter outside the Chapter Focus", () => {
    const focused = planPaper(scienceRequest({ count: 5, chapters: ["Ch 11: Electricity"] }));
    const qs = five().map((q) => ({ ...q, chapter: "Ch 5: Life Processes" }));
    expect(readModelPaper(modelAnswer(qs), focused).ok).toBe(false);
  });

  it("sets each case's passage type from the Passage Mode for a Language Subject", () => {
    const hindi = planPaper(scienceRequest({ subjectId: "10-hindi-a", chapters: [], passageMode: "seen", formats: ["competency"], count: 1 }));
    const q = { ...modelQuestion("competency"), chapter: "क्षितिज पाठ 7: नेताजी का चश्मा", passageType: "Seen Extract" };
    const read = readModelPaper(modelAnswer([q]), hindi);
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).toMatchObject({ passageType: "Seen Extract" });
    expect(readModelPaper(modelAnswer([{ ...q, passageType: "Unseen Passage" }]), hindi).ok).toBe(false);
  });
});

describe("circuit Diagrams", () => {
  const circuitPlan = (changes = {}) =>
    planPaper(scienceRequest({ count: 1, formats: ["short"], chapters: ["Ch 11: Electricity"], diagramKinds: ["circuit"], ...changes }));

  /** R₁ in series with R₂ ∥ R₃, in the model's flat shape: -1 and "" for unknown and none. */
  const modelCircuit = {
    batteryVolts: 12,
    resistors: [
      { name: "R1", ohms: 4 },
      { name: "R2", ohms: 6 },
      { name: "R3", ohms: -1 },
    ],
    blocks: [{ branches: [{ resistors: ["R1"] }] }, { branches: [{ resistors: ["R2"] }, { resistors: ["R3"] }] }],
    ammeter: true,
    voltmeterAcross: "",
    key: true,
  };
  const withCircuit = (circuit: object = modelCircuit) => ({ ...modelQuestion("short"), diagramKind: "circuit", circuit });

  it("offers circuits only when the app can draw them and the paper covers a circuit Chapter", () => {
    expect(circuitPlan().diagramKinds).toEqual(["circuit"]);
    expect(circuitPlan({ chapters: [] }).diagramKinds).toEqual(["circuit"]);
    expect(circuitPlan({ chapters: ["Ch 5: Life Processes"] }).diagramKinds).toEqual([]);
    expect(circuitPlan({ diagramKinds: undefined }).diagramKinds).toEqual([]);
    expect(planPaper(scienceRequest({ subjectId: "12-phy", schoolClass: "12", chapters: ["Ch 3: Current Electricity"], diagramKinds: ["circuit"] })).diagramKinds).toEqual(["circuit"]);
    expect(planPaper(scienceRequest({ subjectId: "10-hindi-a", chapters: [], diagramKinds: ["circuit"] })).diagramKinds).toEqual([]);
  });

  it("asks for circuits in the prompt and response schema only when the plan offers them", () => {
    const prompt = buildPrompt(circuitPlan());
    expect(prompt).toContain('"diagramKind": "circuit"');
    // From the trial (#26): a Question that asks for a drawing gave its own answer away.
    expect(prompt).toContain("asks the student to draw");
    const item = responseSchema(circuitPlan()).properties.questions.items;
    expect(item.properties).toHaveProperty("circuit");
    // A Question without a circuit leaves it out, rather than paying for an empty one.
    expect(item.required).not.toContain("circuit");
    const plain = circuitPlan({ diagramKinds: [] });
    expect(buildPrompt(plain)).not.toMatch(/diagramKind|circuit/i);
    expect(responseSchema(plain).properties.questions.items.properties).not.toHaveProperty("circuit");
  });

  it("gives a Question its circuit, with -1 and \"\" read as unknown and none", () => {
    const read = readModelPaper(modelAnswer([withCircuit() as ModelQuestion]), circuitPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]!.diagram).toEqual({
      kind: "circuit",
      batteryVolts: 12,
      resistors: [
        { name: "R1", ohms: 4 },
        { name: "R2", ohms: 6 },
        { name: "R3", ohms: null },
      ],
      blocks: [{ branches: [["R1"]] }, { branches: [["R2"], ["R3"]] }],
      ammeter: true,
      voltmeterAcross: null,
      key: true,
    });
  });

  it("leaves a Question without a Diagram when the model says none", () => {
    const read = readModelPaper(modelAnswer([{ ...withCircuit(), diagramKind: "none" } as ModelQuestion]), circuitPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).not.toHaveProperty("diagram");
  });

  it("refuses a circuit that can't be drawn as asked", () => {
    const broken = { ...modelCircuit, blocks: [{ branches: [{ resistors: ["R1"] }] }] };
    const read = readModelPaper(modelAnswer([withCircuit(broken) as ModelQuestion]), circuitPlan());
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.problem).toContain("R2 is not in the circuit.");
  });

  it("never gives a Diagram to an app that didn't ask for one", () => {
    const read = readModelPaper(modelAnswer([withCircuit() as ModelQuestion]), circuitPlan({ diagramKinds: [] }));
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).not.toHaveProperty("diagram");
  });
});

describe("ray Diagrams", () => {
  const LIGHT = "Ch 9: Light – Reflection and Refraction";
  const rayPlan = (changes = {}) =>
    planPaper(scienceRequest({ count: 1, formats: ["short"], chapters: [LIGHT], diagramKinds: ["circuit", "ray"], ...changes }));

  /** A concave mirror, f = -15 cm, object 4 cm tall at 30 cm: the model gives the whole setup and says the image distance is asked for. */
  const modelRay = { element: "concave-mirror", focalLength: -15, objectDistance: -30, imageDistance: -30, objectHeight: 4, find: "imageDistance", showImage: true };
  const ASKS_V = "An object 4 cm tall stands 30 cm in front of the concave mirror in the figure, of focal length 15 cm. Where is the image?";
  const withRay = (ray: object = modelRay, question = ASKS_V) => ({ ...modelQuestion("short"), chapter: LIGHT, question, diagramKind: "ray", ray });

  it("offers ray diagrams only for the light Chapters, and only to an app that can draw them", () => {
    expect(rayPlan().diagramKinds).toEqual(["ray"]);
    expect(rayPlan({ chapters: [LIGHT, "Ch 11: Electricity"] }).diagramKinds).toEqual(["circuit", "ray"]);
    expect(rayPlan({ diagramKinds: ["circuit"] }).diagramKinds).toEqual([]);
    expect(rayPlan({ chapters: ["Ch 10: The Human Eye and the Colourful World"] }).diagramKinds).toEqual([]);
    expect(planPaper(scienceRequest({ subjectId: "12-phy", schoolClass: "12", chapters: ["Ch 9: Ray Optics and Optical Instruments"], diagramKinds: ["ray"] })).diagramKinds).toEqual(["ray"]);
  });

  it("asks for ray diagrams in the prompt and an optional field of the response schema", () => {
    const prompt = buildPrompt(rayPlan());
    expect(prompt).toContain('"diagramKind": "ray"');
    expect(prompt).toContain("New Cartesian sign convention");
    expect(prompt).toContain("asks the student to draw");
    expect(prompt).not.toMatch(/"circuit"/);
    const item = responseSchema(rayPlan()).properties.questions.items;
    expect(item.properties).toHaveProperty("ray");
    expect(item.properties).not.toHaveProperty("circuit");
    expect(item.properties.diagramKind).toEqual({ type: "STRING", enum: ["none", "ray"] });
    expect(item.required).not.toContain("ray");
    // Both kinds in one paper: each spec optional, both asked for.
    const both = responseSchema(rayPlan({ chapters: [LIGHT, "Ch 11: Electricity"] })).properties.questions.items;
    expect(both.required).not.toContain("ray");
    expect(both.required).not.toContain("circuit");
    expect(buildPrompt(rayPlan({ chapters: [LIGHT, "Ch 11: Electricity"] }))).toContain('"diagramKind": "circuit"');
  });

  it("gives a Question its ray diagram, hiding the distance the student must find, and the image with it", () => {
    const read = readModelPaper(modelAnswer([withRay() as ModelQuestion]), rayPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]!.diagram).toEqual({
      kind: "ray",
      element: "concave-mirror",
      focalLength: -15,
      objectDistance: -30,
      objectHeight: 4,
      imageDistance: null,
      showImage: false,
    });
  });

  it("hides a focal length to find, and reads a height of 0 as not given", () => {
    const asksF = "The concave mirror in the figure forms an image of an object 30 cm in front of it, also 30 cm in front. Find its focal length.";
    const read = readModelPaper(modelAnswer([withRay({ ...modelRay, find: "focalLength", objectHeight: 0 }, asksF) as ModelQuestion]), rayPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]!.diagram).toMatchObject({ focalLength: null, imageDistance: -30, objectHeight: null, showImage: true });
  });

  it("hides any value the Question doesn't state, whatever the model says is asked for", () => {
    // From the trial: "find" said none, but the Question asks for the focal length.
    const asksF = "An object 30 cm in front of the concave mirror in the figure forms a real image 30 cm in front of it. Find the focal length.";
    const read = readModelPaper(modelAnswer([withRay({ ...modelRay, find: "none" }, asksF) as ModelQuestion]), rayPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]!.diagram).toMatchObject({ focalLength: null, objectDistance: -30, imageDistance: -30, objectHeight: null });
    // A power states the focal length: -4 D is 25 cm.
    const power = "A concave lens of power -4 D, in the figure, has an object 50 cm in front. Find the image.";
    const lens = { element: "concave-lens", focalLength: -25, objectDistance: -50, imageDistance: -16.67, objectHeight: 0, find: "imageDistance", showImage: false };
    const byPower = readModelPaper(modelAnswer([withRay(lens, power) as ModelQuestion]), rayPlan());
    if (!byPower.ok) throw new Error(byPower.problem);
    expect(byPower.paper.questions[0]!.diagram).toMatchObject({ focalLength: -25, objectDistance: -50, imageDistance: null });
    // So does a mirror's radius of curvature: R = 30 cm is f = 15 cm.
    const radius = "The concave mirror in the figure has a radius of curvature of 30 cm. An object 4 cm tall stands 20 cm in front. Find the image.";
    const mirror = { ...modelRay, objectDistance: -20, imageDistance: -60 };
    const byRadius = readModelPaper(modelAnswer([withRay(mirror, radius) as ModelQuestion]), rayPlan());
    if (!byRadius.ok) throw new Error(byRadius.problem);
    expect(byRadius.paper.questions[0]!.diagram).toMatchObject({ focalLength: -15, objectDistance: -20, imageDistance: null });
  });

  it("shows only one value for a number the Question states once", () => {
    // From the trial: the object at C, "30 cm" stated once, and the image distance asked for.
    const atC = "The object is 30 cm in front of the concave mirror of focal length 15 cm in the figure. Where is the image?";
    const read = readModelPaper(modelAnswer([withRay({ ...modelRay, find: "none" }, atC) as ModelQuestion]), rayPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).not.toHaveProperty("diagram");
    const twice = "The object is 30 cm in front of the concave mirror of focal length 15 cm in the figure, and its image 30 cm in front. Find the magnification.";
    const both = readModelPaper(modelAnswer([withRay({ ...modelRay, find: "none" }, twice) as ModelQuestion]), rayPlan());
    if (!both.ok) throw new Error(both.problem);
    expect(both.paper.questions[0]!.diagram).toMatchObject({ objectDistance: -30, imageDistance: -30, focalLength: -15 });
  });

  it("gives no Diagram, rather than failing the paper, when the Question states too little to draw", () => {
    const vague = "A concave mirror forms a real image of the same size. Where is the object?";
    const read = readModelPaper(modelAnswer([withRay(modelRay, vague) as ModelQuestion]), rayPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).not.toHaveProperty("diagram");
  });

  it("checks the whole setup against the formula before hiding a value", () => {
    // The image distance is hidden, but a wrong one still fails the paper.
    const read = readModelPaper(modelAnswer([withRay({ ...modelRay, imageDistance: -20 }) as ModelQuestion]), rayPlan());
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.problem).toContain("disagrees with the mirror formula");
  });

  it("drops the Diagram of a Question that asks the student to draw", () => {
    for (const question of [
      "(a) Draw a ray diagram for an object at C. (b) Find the image distance.",
      "With the help of a ray diagram, find where the image of an object 30 cm from a concave mirror of focal length 15 cm forms.",
    ]) {
      const read = readModelPaper(modelAnswer([withRay(modelRay, question) as ModelQuestion]), rayPlan());
      if (!read.ok) throw new Error(read.problem);
      expect(read.paper.questions[0]).not.toHaveProperty("diagram");
    }
  });

  it("leaves a Question without a ray diagram when the model says none", () => {
    const read = readModelPaper(modelAnswer([{ ...withRay(), diagramKind: "none" } as ModelQuestion]), rayPlan());
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).not.toHaveProperty("diagram");
  });

  it("refuses a ray diagram that breaks the mirror formula or the sign convention", () => {
    const wrong = readModelPaper(modelAnswer([withRay({ ...modelRay, imageDistance: -20, find: "none" }) as ModelQuestion]), rayPlan());
    expect(wrong.ok).toBe(false);
    if (!wrong.ok) expect(wrong.problem).toContain("disagrees with the mirror formula");
    const sign = readModelPaper(modelAnswer([withRay({ ...modelRay, focalLength: 15 }) as ModelQuestion]), rayPlan());
    expect(sign.ok).toBe(false);
  });

  it("drops a ray diagram the plan didn't offer", () => {
    const read = readModelPaper(modelAnswer([withRay() as ModelQuestion]), rayPlan({ diagramKinds: ["circuit"] }));
    if (!read.ok) throw new Error(read.problem);
    expect(read.paper.questions[0]).not.toHaveProperty("diagram");
  });
});

describe("heights Diagrams", () => {
  const TRIG = "Ch 9: Some Applications of Trigonometry";
  const heightsPlan = (changes = {}) =>
    planPaper(scienceRequest({ subjectId: "10-math-std", count: 1, formats: ["short"], chapters: [TRIG], diagramKinds: ["circuit", "ray", "heights"], ...changes }));

  /** From the #29 trial: a 50 m tower seen at 30° from C, the distance to find. */
  const ASKS_BC = "A tower AB is 50 m high. Find the distance of point C on the ground from foot B if the angle of elevation of top A from C is 30° as shown in the figure.";
  const point = { name: "C", side: "left", angle: { value: 30, show: "30°" }, distance: { value: 0, show: "x" }, from: "ground" };
  const modelHeights = { object: "tower", unit: "m", top: "A", foot: "B", height: { value: 50, show: "50" }, points: [point] };
  const withHeights = (heights: object = modelHeights, question = ASKS_BC) => ({ ...modelQuestion("short"), chapter: TRIG, question, diagramKind: "heights", heights });
  const read = (q: object, plan = heightsPlan()) => {
    const answer = readModelPaper(modelAnswer([q as ModelQuestion]), plan);
    if (!answer.ok) throw new Error(answer.problem);
    return answer.paper.questions[0]!;
  };

  it("offers heights figures for the trigonometry Chapter of either Mathematics, only to an app that can draw them", () => {
    expect(heightsPlan().diagramKinds).toEqual(["heights"]);
    expect(heightsPlan({ subjectId: "10-math-basic" }).diagramKinds).toEqual(["heights"]);
    expect(heightsPlan({ diagramKinds: ["circuit", "ray"] }).diagramKinds).toEqual([]);
    expect(heightsPlan({ chapters: ["Ch 8: Introduction to Trigonometry"] }).diagramKinds).toEqual([]);
  });

  it("asks for heights figures in the prompt and an optional field of the response schema", () => {
    const prompt = buildPrompt(heightsPlan());
    expect(prompt).toContain('"diagramKind": "heights"');
    expect(prompt).toContain("angles of elevation");
    expect(prompt).toContain("never only in the figure");
    const item = responseSchema(heightsPlan()).properties.questions.items;
    expect(item.properties).toHaveProperty("heights");
    expect(item.required).not.toContain("heights");
  });

  it("gives a Question its heights figure, labelling what it states and what the student must find", () => {
    expect(read(withHeights()).diagram).toEqual({
      kind: "heights",
      object: "tower",
      unit: "m",
      top: "A",
      foot: "B",
      height: { value: 50, show: "value" },
      // The model called the distance x, but the Question doesn't.
      points: [{ name: "C", side: "left", angle: { value: 30, show: "value" }, distance: { value: null, show: "?" }, from: "ground" }],
    });
    expect(read(withHeights(modelHeights, ASKS_BC.replace("the distance", "the distance x"))).diagram).toMatchObject({ points: [{ distance: { show: "x" } }] });
  });

  it("reads the model's labels: theta, surds, and a label Uttar can't show is left off", () => {
    // From the trial: a 6 m pole, a 2√3 m shadow, the sun's elevation to find.
    const shadow = "A vertical pole 6 m high casts a shadow 2√3 m long on the ground, as in the figure. Find the sun's elevation θ.";
    const pole = { object: "pole", unit: "m", top: "P", foot: "Q", height: { value: 6, show: "6 m" }, points: [{ ...point, name: "R", angle: { value: 60, show: "theta" }, distance: { value: 3.46, show: "2 root 3" } }] };
    expect(read(withHeights(pole, shadow)).diagram).toMatchObject({
      height: { show: "value" },
      points: [{ angle: { value: 60, show: "θ" }, distance: { value: 3.46, show: "value" } }],
    });
    const odd = { ...modelHeights, height: { value: 50, show: "height of tower" } };
    expect(read(withHeights(odd)).diagram).toMatchObject({ height: { value: 50, show: "none" } });
  });

  it("hides a value the Question doesn't state", () => {
    // The model labels the height, but the Question never gives 50 m.
    const unstated = "Find the distance of point C on the ground from the foot B of the tower AB if the angle of elevation of its top A from C is 30°.";
    expect(read(withHeights(modelHeights, unstated)).diagram).toMatchObject({ height: { value: 50, show: "?" } });
  });

  it("leaves off a figure whose numbers disagree, or whose points the Question names differently, and keeps the paper", () => {
    // From the trial: a 20 m ladder at 30° drawn as a tower with C 20 m from its foot.
    const wrong = { ...modelHeights, points: [{ ...point, distance: { value: 20, show: "value" } }] };
    expect(read(withHeights(wrong, `${ASKS_BC} C is 20 m away.`))).not.toHaveProperty("diagram");
    // From the trial: "a pole T" and "point P" drawn as A, B and C.
    expect(read(withHeights(modelHeights, "A pole T is 50 m high. Find the distance of point P from its foot, if the angle of elevation of T from P is 30°."))).not.toHaveProperty("diagram");
  });

  it("works out an angle the student must find, which the model gives as 0", () => {
    // From the trial: "find the sun's elevation" for a 6 m pole and a 2√3 m shadow.
    const shadow = "A vertical pole 6 m high casts a shadow 2√3 m long on the ground, as in the figure. Find the sun's elevation.";
    const pole = { ...modelHeights, height: { value: 6, show: "value" }, points: [{ ...point, angle: { value: 0, show: "?" }, distance: { value: 3.46, show: "value" } }] };
    expect(read(withHeights(pole, shadow)).diagram).toMatchObject({ points: [{ angle: { value: 60, show: "?" } }] });
    // With nothing to work it out from, or not 30°, 45° or 60°, there is no figure, but the paper stands.
    const unfixed = { ...pole, height: { value: 0, show: "h" } };
    expect(read(withHeights(unfixed, shadow))).not.toHaveProperty("diagram");
    const steep = { ...pole, points: [{ ...pole.points[0], distance: { value: 2, show: "value" } }] };
    expect(read(withHeights(steep, shadow.replace("2√3", "2")))).not.toHaveProperty("diagram");
  });

  it("drops a figure it can't draw, rather than failing the paper", () => {
    const odd = { ...modelHeights, points: [{ ...point, angle: { value: 50, show: "value" } }] };
    expect(read(withHeights(odd, ASKS_BC.replace("30°", "50°")))).not.toHaveProperty("diagram");
    const sameName = { ...modelHeights, points: [{ ...point, name: "A" }] };
    expect(read(withHeights(sameName))).not.toHaveProperty("diagram");
  });

  it("leaves off the figure of a slanted rope or ladder, or of two buildings, which it can't show", () => {
    // From the trial: a circus rope drawn as a pole's ground distance, and a building and a tower drawn as one tower.
    const rope = "A circus artist climbs a 20 m long rope tied from the top of a vertical pole to the ground, making an angle of 30° with the ground. Find the height of the pole.";
    const pole = { ...modelHeights, object: "pole", height: { value: 10, show: "?" }, points: [{ ...point, distance: { value: 17.32, show: "none" } }] };
    expect(read(withHeights(pole, rope))).not.toHaveProperty("diagram");
    const two = "The angle of elevation of the top of a building from the foot of the tower is 30° and of the top of the tower from the foot of the building is 60°. If the tower is 50 m high, find the height of the building.";
    const tower = { ...modelHeights, height: { value: 50, show: "value" }, points: [{ ...point, angle: { value: 60, show: "value" }, distance: { value: 28.87, show: "none" } }] };
    expect(read(withHeights(tower, two))).not.toHaveProperty("diagram");
  });

  it("drops the figure of a Question that asks the student to draw, or one the plan didn't offer", () => {
    expect(read(withHeights(modelHeights, `Draw a figure and find the distance. ${ASKS_BC}`))).not.toHaveProperty("diagram");
    expect(read(withHeights(), heightsPlan({ diagramKinds: ["ray"] }))).not.toHaveProperty("diagram");
  });
});

describe("triangle and tangents Diagrams", () => {
  const TRIANGLES = "Ch 6: Triangles";
  const CIRCLES = "Ch 10: Circles";
  const ALL = ["circuit", "ray", "triangle", "heights", "tangents"] as const;
  const mathsPlan = (changes = {}) =>
    planPaper(scienceRequest({ subjectId: "10-math-std", count: 1, formats: ["short"], chapters: [TRIANGLES], diagramKinds: [...ALL], ...changes }));
  const question = (chapter: string, kind: string, spec: object, text: string) => ({ ...modelQuestion("short"), chapter, question: text, diagramKind: kind, [kind]: spec });
  const read = (q: object, plan = mathsPlan()) => {
    const answer = readModelPaper(modelAnswer([q as ModelQuestion]), plan);
    if (!answer.ok) throw new Error(answer.problem);
    return answer.paper.questions[0]!;
  };
  const m = (value: number, show = "value") => ({ value, show });
  const none = { value: 0, show: "none" };

  /** The NCERT-style BPT Question: DE ∥ BC, AD = x, DB = x − 2, AE = x + 2, EC = x − 1, so x = 4. */
  const BPT = "In the figure, DE ∥ BC in triangle ABC. If AD = x, DB = x - 2, AE = x + 2 and EC = x - 1, find the value of x.";
  const modelTriangle = {
    vertices: ["A", "B", "C"],
    unit: "cm",
    sides: [m(6, "none"), m(7.5, "none"), m(9, "none")],
    angles: [none, none, none],
    parallel: { d: "D", e: "E", ad: m(4, "x"), db: m(2, "x - 2"), ae: m(6, "x + 2"), ec: m(3, "x-1"), de: none },
  };
  /** Tangents from P, 13 cm from O, to a circle of radius 5 cm: the length to find. */
  const LENGTHS = "From a point P, 13 cm from the centre O of a circle of radius 5 cm, the tangents PA and PB are drawn, as in the figure. Find the length of PA.";
  const modelTangents = { centre: "O", point: "P", touches: ["A", "B"], unit: "cm", radius: m(5), distance: m(13), length: m(12), angleAtPoint: none, angleAtCentre: none };

  it("offers triangles for Ch 6 and tangents for Ch 10 of either Mathematics, only to apps that can draw them", () => {
    expect(mathsPlan().diagramKinds).toEqual(["triangle"]);
    expect(mathsPlan({ chapters: [TRIANGLES, "Ch 9: Some Applications of Trigonometry", CIRCLES] }).diagramKinds).toEqual(["triangle", "heights", "tangents"]);
    expect(mathsPlan({ subjectId: "10-math-basic", chapters: [CIRCLES] }).diagramKinds).toEqual(["tangents"]);
    expect(mathsPlan({ diagramKinds: ["heights"] }).diagramKinds).toEqual([]);
    expect(mathsPlan({ chapters: ["Ch 7: Coordinate Geometry"] }).diagramKinds).toEqual([]);
  });

  it("asks for each kind once, with the shared geometry lines once, in plain ASCII but for θ and °", () => {
    const prompt = buildPrompt(mathsPlan({ chapters: [TRIANGLES, "Ch 9: Some Applications of Trigonometry", CIRCLES] }));
    for (const kind of ["triangle", "heights", "tangents"]) expect(prompt).toContain(`Set "diagramKind" to "${kind}"`);
    expect(prompt.split("never only in the figure")).toHaveLength(2);
    // The trial's model repeated "−" until it ran out of tokens.
    const diagrams = prompt.slice(prompt.indexOf("Diagrams:"));
    expect(diagrams.replace(/[θ°]/g, "")).toMatch(/^[\x20-\x7e\n]*$/);
    const item = responseSchema(mathsPlan({ chapters: [TRIANGLES, CIRCLES] })).properties.questions.items;
    expect(item.properties).toHaveProperty("triangle");
    expect(item.properties).toHaveProperty("tangents");
    expect(item.required).not.toContain("triangle");
    expect(item.required).not.toContain("tangents");
  });

  it("gives a Question its triangle, labelled with the Question's expressions, and works out the sides from the parallel line", () => {
    expect(read(question(TRIANGLES, "triangle", modelTriangle, BPT)).diagram).toMatchObject({
      kind: "triangle",
      vertices: ["A", "B", "C"],
      parallel: { d: "D", e: "E", ad: { show: "x" }, db: { show: "x − 2" }, ae: { show: "x + 2" }, ec: { show: "x − 1" }, de: { value: null, show: "none" } },
    });
  });

  it("gives a triangle with no parallel line none, and leaves off one whose numbers disagree", () => {
    const right = { ...modelTriangle, sides: [m(6), m(8), m(10, "?")], angles: [none, m(90, "none"), none], parallel: { ...modelTriangle.parallel, d: "", ad: none, db: none, ae: none, ec: none } };
    const text = "In the figure, triangle ABC is right-angled at B, with AB = 6 cm and BC = 8 cm. Find AC.";
    expect(read(question(TRIANGLES, "triangle", right, text)).diagram).toMatchObject({ parallel: null, sides: [{ show: "value" }, { show: "value" }, { show: "?" }] });
    const wrong = { ...right, sides: [m(6), m(8), m(12, "?")] };
    expect(read(question(TRIANGLES, "triangle", wrong, text))).not.toHaveProperty("diagram");
  });

  it("gives a Question its tangents, hiding the length it asks for", () => {
    expect(read(question(CIRCLES, "tangents", modelTangents, LENGTHS), mathsPlan({ chapters: [CIRCLES] })).diagram).toEqual({
      kind: "tangents",
      unit: "cm",
      centre: "O",
      point: "P",
      touches: ["A", "B"],
      radius: { value: 5, show: "value" },
      distance: { value: 13, show: "value" },
      length: { value: 12, show: "?" },
      angleAtPoint: { value: null, show: "none" },
      angleAtCentre: { value: null, show: "none" },
    });
  });

  it("leaves off tangents that break Pythagoras, or whose points the Question names differently", () => {
    const plan = mathsPlan({ chapters: [CIRCLES] });
    expect(read(question(CIRCLES, "tangents", { ...modelTangents, length: m(10) }, LENGTHS), plan)).not.toHaveProperty("diagram");
    expect(read(question(CIRCLES, "tangents", { ...modelTangents, touches: ["Q", "R"] }, LENGTHS), plan)).not.toHaveProperty("diagram");
  });

  it("leaves off tangents for Questions about a diameter, parallel tangents, a chord or two circles", () => {
    // From the trial: "tangents at the ends of a diameter are parallel" drawn as two tangents from P.
    const plan = mathsPlan({ chapters: [CIRCLES] });
    const proof = "Prove that the tangents drawn at the ends of a diameter of a circle are parallel.";
    expect(read(question(CIRCLES, "tangents", { ...modelTangents, radius: none, distance: none, length: none }, proof), plan)).not.toHaveProperty("diagram");
  });

  it("draws from what is labelled when the model's unlabelled values disagree", () => {
    // From the trial: BPT parts that fit, but made-up angles of 60°, 50° and 70° that don't fit the sides.
    const text = "In the figure, DE is parallel to BC. If AD = 1.5 cm, DB = 3 cm, and AE = 1 cm, find EC.";
    const madeUp = {
      ...modelTriangle,
      sides: [m(4.5, "none"), m(6, "none"), m(3, "none")],
      angles: [m(60, "none"), m(50, "none"), m(70, "none")],
      parallel: { d: "D", e: "E", ad: m(1.5), db: m(3), ae: m(1), ec: m(2, "?"), de: none },
    };
    expect(read(question(TRIANGLES, "triangle", madeUp, text)).diagram).toMatchObject({
      angles: [{ value: null }, { value: null }, { value: null }],
      parallel: { ad: { value: 1.5, show: "value" }, ec: { value: 2, show: "?" } },
    });
    // A right angle the Question has stays: the drawing marks it.
    const right = { ...madeUp, angles: [m(90, "none"), m(50, "none"), m(70, "none")] };
    expect(read(question(TRIANGLES, "triangle", right, `${text} The angle at A is a right angle.`)).diagram).toMatchObject({ angles: [{ value: 90 }, { value: null }, { value: null }] });
  });

  it("marks a right angle only where the Question has one", () => {
    // From the trial: a BPT Question with no right angle drawn with one at B.
    const text = "In triangle ABC, DE is parallel to BC, with AD = 2 cm, DB = 3 cm and AE = 4 cm. Find EC.";
    const made = { ...modelTriangle, angles: [none, m(90, "none"), none], parallel: { d: "D", e: "E", ad: m(2), db: m(3), ae: m(4), ec: m(6, "?"), de: none } };
    expect(read(question(TRIANGLES, "triangle", made, text)).diagram).toMatchObject({ angles: [{ value: null }, { value: null }, { value: null }] });
    expect(read(question(TRIANGLES, "triangle", made, `${text} The triangle is right-angled at B.`)).diagram).toMatchObject({ angles: [{}, { value: 90 }, {}] });
  });

  it("asks for Diagrams of each kind it offers", () => {
    const prompt = buildPrompt(mathsPlan({ chapters: [TRIANGLES, "Ch 9: Some Applications of Trigonometry", CIRCLES] }));
    expect(prompt).toContain("2 to 4 Questions with each kind of Diagram offered");
  });

  it("fails the paper only for a figure not in the asked-for shape", () => {
    const answer = readModelPaper(modelAnswer([question(TRIANGLES, "triangle", { ...modelTriangle, sides: [m(6)] }, BPT) as ModelQuestion]), mathsPlan());
    expect(answer.ok).toBe(false);
  });
});
