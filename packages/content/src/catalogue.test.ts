import { describe, expect, it } from "vitest";
import { ChapterList, Subject, chapterLists, chaptersFor, subjects, subjectsFor } from "./index.ts";
import { chapterData } from "./chapters.ts";
import { subjectData } from "./subjects.ts";

describe("the Subject catalogue", () => {
  it("has 29 Subjects: 11 for Class 10 and 18 for Class 12", () => {
    expect(subjects).toHaveLength(29);
    expect(subjectsFor("10")).toHaveLength(11);
    expect(subjectsFor("12")).toHaveLength(18);
  });

  it("parses every Subject with the Subject schema", () => {
    for (const raw of subjectData) {
      expect(Subject.safeParse(raw).success, raw.id).toBe(true);
    }
  });

  it("gives every Subject a different id", () => {
    expect(new Set(subjects.map((s) => s.id)).size).toBe(subjects.length);
  });

  it("marks the Language Subjects with their language", () => {
    const languages = subjects.filter((s) => s.language !== undefined).map((s) => s.id);
    expect(languages).toEqual([
      "10-eng", "10-hindi-a", "10-hindi-b", "10-bengali", "10-sanskrit",
      "12-eng", "12-hindi", "12-bengali",
    ]);
  });
});

describe("the chapter lists", () => {
  it("gives every Subject at least one Chapter", () => {
    for (const subject of subjects) {
      expect(chaptersFor(subject.id).length, subject.id).toBeGreaterThan(0);
    }
  });

  it("has 298 Chapters in all", () => {
    expect(chapterLists.reduce((sum, list) => sum + list.chapters.length, 0)).toBe(298);
  });

  it("has a chapter list only for known Subjects, each parsing with the ChapterList schema", () => {
    const ids = new Set(subjects.map((s) => s.id));
    for (const [subjectId, chapters] of Object.entries(chapterData)) {
      expect(ids.has(subjectId), subjectId).toBe(true);
      expect(ChapterList.safeParse({ subjectId, chapters }).success, subjectId).toBe(true);
    }
  });

  it("has no Chapter twice in one Subject", () => {
    for (const list of chapterLists) {
      expect(new Set(list.chapters).size, list.subjectId).toBe(list.chapters.length);
    }
  });

  it("refuses a chapter list with no Chapters", () => {
    expect(ChapterList.safeParse({ subjectId: "10-science", chapters: [] }).success).toBe(false);
  });

  it("has no chapter list for an unknown Subject", () => {
    expect(chaptersFor("10-unknown")).toEqual([]);
  });
});
