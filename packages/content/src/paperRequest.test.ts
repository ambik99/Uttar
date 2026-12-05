import { describe, expect, it } from "vitest";
import { PaperRequest } from "./index.ts";

const REQUEST = {
  schoolClass: "10",
  subjectId: "10-science",
  count: 20,
  formats: ["mcq", "ar", "competency", "short", "long"],
  chapters: ["Ch 11: Electricity"],
  passageMode: "both",
  turnstileToken: "token-from-turnstile",
};

const ok = (changes: Record<string, unknown>) => PaperRequest.safeParse({ ...REQUEST, ...changes }).success;

describe("the PaperRequest schema", () => {
  it("accepts a Practice Setup and its bot-check token", () => {
    expect(ok({})).toBe(true);
    expect(ok({ chapters: [] })).toBe(true);
  });

  it("accepts nothing else from the device", () => {
    expect(ok({ studentName: "Asha" })).toBe(false);
  });

  it("needs a known Subject in the Class asked for", () => {
    expect(ok({ subjectId: "10-astrology" })).toBe(false);
    expect(ok({ schoolClass: "12" })).toBe(false);
  });

  it("keeps the Question Count between 1 and the Subject's maximum", () => {
    expect(ok({ count: 39 })).toBe(true);
    expect(ok({ count: 40 })).toBe(false);
    expect(ok({ count: 0 })).toBe(false);
    expect(ok({ count: 2.5 })).toBe(false);
  });

  it("needs at least one Question Format, each once", () => {
    expect(ok({ formats: [] })).toBe(false);
    expect(ok({ formats: ["mcq", "mcq"] })).toBe(false);
    expect(ok({ formats: ["essay"] })).toBe(false);
  });

  it("allows only the Subject's own Chapters in the Chapter Focus", () => {
    expect(ok({ chapters: ["Ch 8: Introduction to Trigonometry"] })).toBe(false);
    expect(ok({ chapters: ["Ch 11: Electricity", "Ch 11: Electricity"] })).toBe(false);
  });

  it("needs a bot-check token", () => {
    expect(ok({ turnstileToken: "" })).toBe(false);
    expect(ok({ turnstileToken: undefined })).toBe(false);
  });
});
