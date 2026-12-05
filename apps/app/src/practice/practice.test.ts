import { describe, expect, it } from "vitest";
import { buildOfflinePaper, type PracticePaper } from "@uttar/content";
import { friendCodeFor, parseFriendCode } from "./friendCode.ts";
import { scoreOf, withSelfMark } from "./scoring.ts";
import {
  Attempt,
  Result as ResultSchema,
  loadAttempt,
  newAttempt,
  resultFromAttempt,
  loadFriends,
  loadResults,
  loadStudentName,
  saveAttempt,
  saveResults,
  type Result,
} from "./deviceData.ts";

function sciencePaper(): PracticePaper {
  const built = buildOfflinePaper({
    subjectId: "10-science",
    count: 5,
    formats: ["mcq", "ar", "competency", "short", "long"],
    chapters: [],
    passageMode: "both",
  });
  if (built.kind !== "paper") throw new Error(built.kind);
  return built.paper;
}

// Science's bank, in Section order: MCQ (correct 1), A–R (correct 0), Short (3M), Long (5M), Case (correct 0, 4M).
function result(overrides: Partial<Result> = {}): Result {
  const paper = sciencePaper();
  const [mcq, ar] = paper.questions;
  return {
    version: 1,
    id: "result-1",
    paper,
    answers: { [mcq!.id]: 1, [ar!.id]: 2 },
    selfMarks: {},
    secondsElapsed: 600,
    submittedAt: "2026-12-05T10:00:00.000Z",
    ...overrides,
  };
}

const writtenIds = () => sciencePaper().questions.filter((q) => "modelAnswer" in q).map((q) => q.id);

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe("scoring a Result", () => {
  it("marks objective Questions automatically and counts unmarked written ones as 0", () => {
    // MCQ right (1), A–R wrong, Case skipped.
    expect(scoreOf(result())).toEqual({ score: 1, maximum: 14, objectiveCorrect: 1, objectiveTotal: 3, accuracy: 33 });
  });

  it("adds Self-Marking to the score", () => {
    const [short, long] = writtenIds();
    const marked = withSelfMark(withSelfMark(result(), short!, 2), long!, 5);
    expect(scoreOf(marked).score).toBe(8);
  });

  it("never awards more than a Question's marks or less than 0", () => {
    const [short] = writtenIds();
    expect(withSelfMark(result(), short!, 9).selfMarks[short!]).toBe(3);
    expect(withSelfMark(result(), short!, -2).selfMarks[short!]).toBe(0);
  });

  it("ignores Self-Marking on an objective Question", () => {
    const mcq = sciencePaper().questions[0]!;
    expect(withSelfMark(result(), mcq.id, 1).selfMarks).toEqual({});
  });

  it("has no Accuracy when the paper has no objective Questions", () => {
    const paper = sciencePaper();
    const writtenOnly = { ...paper, questions: paper.questions.filter((q) => "modelAnswer" in q) };
    expect(scoreOf(result({ paper: writtenOnly, answers: {} })).accuracy).toBeNull();
  });
});

describe("Friend Codes", () => {
  it("are made from a Result and parse back to the same Class, Subject, score and maximum", () => {
    const [short] = writtenIds();
    const code = friendCodeFor(withSelfMark(result(), short!, 3), "Aarav Sharma");
    expect(code).toBe("UTTAR-10-086-4OF14-AARAVS");
    expect(parseFriendCode(code)).toEqual({
      ok: true,
      friend: { schoolClass: "10", subjectCode: "086", subjectName: "Science", score: 4, maximum: 14, name: "AARAVS" },
    });
  });

  it("use STUDENT when the Student Name has no Latin letters or is empty", () => {
    expect(friendCodeFor(result(), "आरव")).toBe("UTTAR-10-086-1OF14-STUDENT");
    expect(friendCodeFor(result(), "")).toBe("UTTAR-10-086-1OF14-STUDENT");
  });

  it("are found inside a whole shared message", () => {
    const message = "My Uttar Scorecard\nScience: 4/14\nFriend Code: UTTAR-10-086-4OF14-AARAVS\n";
    expect(parseFriendCode(message).ok).toBe(true);
  });

  it("find the Subject by Class, since a code like 041 is in both Classes", () => {
    const tenth = parseFriendCode("UTTAR-10-041-30OF80-RIYA");
    const twelfth = parseFriendCode("UTTAR-12-041-30OF80-RIYA");
    expect(tenth.ok && tenth.friend.subjectName).toBe("Mathematics (Standard)");
    expect(twelfth.ok && twelfth.friend.subjectName).toBe("Mathematics");
  });

  it("refuse malformed codes with a message", () => {
    for (const bad of ["", "hello", "UTTAR-11-086-4OF18-A", "UTTAR-10-086-19OF18-A", "UTTAR-10-086-0OF0-A", "UTTAR-10-999-4OF18-A"]) {
      const parsed = parseFriendCode(bad);
      expect(parsed.ok, bad).toBe(false);
      if (!parsed.ok) expect(parsed.message.length).toBeGreaterThan(0);
    }
  });
});

describe("an Attempt and its Result", () => {
  const now = new Date("2026-12-06T09:30:00.000Z");

  it("starts at the first Question with no answers and the Timer at 0", () => {
    const attempt = newAttempt(sciencePaper(), now);
    expect(Attempt.safeParse(attempt).success).toBe(true);
    expect(attempt).toMatchObject({ currentIndex: 0, answers: {}, markedForReview: [], secondsElapsed: 0, startedAt: now.toISOString() });
  });

  it("becomes a Result with its answers and time, and no Self-Marking yet", () => {
    const paper = sciencePaper();
    const attempt = { ...newAttempt(paper, now), answers: { [paper.questions[0]!.id]: 1 }, secondsElapsed: 75 };
    const submitted = resultFromAttempt(attempt, new Date("2026-12-06T09:31:15.000Z"));
    expect(ResultSchema.safeParse(submitted).success).toBe(true);
    expect(submitted).toMatchObject({
      paper,
      answers: attempt.answers,
      selfMarks: {},
      secondsElapsed: 75,
      submittedAt: "2026-12-06T09:31:15.000Z",
    });
    expect(submitted.id).not.toBe(attempt.id);
  });
});

describe("device data", () => {
  it("keeps an Attempt in progress", () => {
    const storage = new MemoryStorage();
    const attempt = {
      version: 1 as const,
      id: "attempt-1",
      paper: sciencePaper(),
      startedAt: "2026-12-05T10:00:00.000Z",
      currentIndex: 2,
      answers: { [sciencePaper().questions[0]!.id]: 1 },
      markedForReview: [sciencePaper().questions[1]!.id],
      secondsElapsed: 42,
    };
    saveAttempt(storage, attempt);
    expect(loadAttempt(storage)).toEqual(attempt);
  });

  it("ignores corrupt, unknown-version and wrongly shaped data", () => {
    const storage = new MemoryStorage();
    storage.setItem("uttar.attempt", "{not json");
    storage.setItem("uttar.friends", JSON.stringify({ version: 99 }));
    storage.setItem("uttar.studentName", "42");
    expect(loadAttempt(storage)).toBeNull();
    expect(loadFriends(storage)).toEqual([]);
    expect(loadStudentName(storage)).toBe("");

    storage.setItem("uttar.attempt", JSON.stringify({ version: 2, id: "x" }));
    expect(loadAttempt(storage)).toBeNull();
  });

  it("keeps the good Results from a list with a bad one", () => {
    const storage = new MemoryStorage();
    storage.setItem("uttar.results", JSON.stringify([result(), { version: 1, id: "broken" }]));
    expect(loadResults(storage).map((r) => r.id)).toEqual(["result-1"]);
  });

  it("clamps saved Self-Marking that is out of range", () => {
    const storage = new MemoryStorage();
    const [short] = writtenIds();
    saveResults(storage, [result({ selfMarks: { [short!]: 99 } })]);
    expect(scoreOf(loadResults(storage)[0]!).score).toBe(4);
  });

  it("never throws when storage itself fails", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadResults(broken)).toEqual([]);
    expect(() => saveResults(broken, [])).not.toThrow();
  });
});
