import { describe, expect, it } from "vitest";
import type { PaperRequest } from "@uttar/content";
import { ERROR_MESSAGES, requestPaper } from "./aiPaper.ts";

const REQUEST: PaperRequest = {
  schoolClass: "10",
  subjectId: "10-science",
  count: 1,
  formats: ["mcq"],
  chapters: [],
  passageMode: "both",
  turnstileToken: "token",
};

const PAPER = {
  version: 1,
  subjectId: "10-science",
  source: "ai",
  questions: [
    {
      id: "ai-1",
      format: "mcq",
      marks: 1,
      section: "Section A",
      chapter: "Ch 11: Electricity",
      topic: "Ohm's Law",
      question: "What is the SI unit of resistance?",
      options: ["ohm", "volt", "ampere", "watt"],
      correctIndex: 0,
      explanation: "R = V / I, measured in ohms.",
    },
  ],
};

function worker(reply: { status?: number; body?: unknown } | "network-error") {
  const sent: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    sent.push({ url, init });
    if (reply === "network-error") throw new TypeError("Failed to fetch");
    return new Response(typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body), { status: reply.status ?? 200 });
  }) as unknown as typeof fetch;
  return { sent, fetcher };
}

describe("requestPaper", () => {
  it("posts the Practice Setup to the Worker and gives back a checked AI Practice Paper", async () => {
    const w = worker({ body: { ok: true, paper: PAPER } });
    const result = await requestPaper(REQUEST, { fetcher: w.fetcher, online: () => true, url: "/uttar/api/paper" });
    expect(result).toMatchObject({ ok: true, paper: { source: "ai", questions: [{ id: "ai-1" }] } });
    expect(w.sent[0]?.url).toBe("/uttar/api/paper");
    expect(JSON.parse(String(w.sent[0]?.init.body))).toEqual(REQUEST);
  });

  it("gives the Worker's reason for each refusal, in Uttar's words", async () => {
    for (const error of ["bot-check", "rate-limit", "daily-limit", "failed"] as const) {
      const w = worker({ status: 429, body: { ok: false, error, message: "from the Worker" } });
      expect(await requestPaper(REQUEST, { fetcher: w.fetcher, online: () => true })).toEqual({
        ok: false,
        error,
        message: ERROR_MESSAGES[error],
      });
    }
  });

  it("says the Student is offline when there is no network", async () => {
    const result = await requestPaper(REQUEST, { fetcher: worker("network-error").fetcher, online: () => false });
    expect(result).toMatchObject({ ok: false, error: "offline" });
  });

  it("fails clearly on a network error while online, an unreadable answer or a paper that fails the schema", async () => {
    const answers = [
      worker("network-error"),
      worker({ status: 502, body: "<html>bad gateway</html>" }),
      worker({ body: { ok: true, paper: { ...PAPER, questions: [] } } }),
      worker({ body: { ok: false, error: "something-new" } }),
    ];
    for (const w of answers) {
      expect(await requestPaper(REQUEST, { fetcher: w.fetcher, online: () => true })).toMatchObject({ ok: false, error: "failed" });
    }
  });

  it("names the limits in its messages", () => {
    expect(ERROR_MESSAGES["rate-limit"]).toContain("5 AI Practice Papers an hour");
    expect(ERROR_MESSAGES["daily-limit"]).toContain("tomorrow");
  });
});
