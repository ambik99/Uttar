// POST /uttar/api/paper with Gemini and Turnstile replaced by stand-ins, and
// the real cost controls (limits.ts) over an in-memory store.

import type { PaperResponse } from "@uttar/content";
import { beforeEach, describe, expect, it } from "vitest";
import { ModelError, type ModelAnswer } from "./gemini.ts";
import { admit, canSpend, spend, type LimitsStore } from "./limits.ts";
import { formatCounts } from "./paper.ts";
import { handlePaper, type PaperDeps } from "./paperRoute.ts";
import { answerFor, scienceRequest } from "./testing/papers.ts";

// 27 November 2026, 10:00 in India.
const NOW = Date.parse("2026-11-27T04:30:00Z");
const HOUR = 60 * 60 * 1000;
const ALL = ["mcq", "ar", "competency", "short", "long"] as const;

class MemoryStore implements LimitsStore {
  data = new Map<string, unknown>();
  async get<T>(key: string) {
    return structuredClone(this.data.get(key)) as T | undefined;
  }
  async put<T>(key: string, value: T) {
    this.data.set(key, structuredClone(value));
  }
}

let store: MemoryStore;
let botCheckPasses: boolean;
let answers: (ModelAnswer | Error)[];
let prompts: string[];
let logs: { message: string; details: Record<string, unknown> }[];

beforeEach(() => {
  store = new MemoryStore();
  botCheckPasses = true;
  answers = [];
  prompts = [];
  logs = [];
});

const answer = (text: string, cost = 0.01, finishReason = "STOP"): ModelAnswer => ({ text, cost, finishReason });
/** A good answer for a Class 10 Science paper of `count` Questions in every format. */
const good = (count = 20, cost = 0.01) => answer(answerFor(formatCounts(count, ALL)), cost);

function deps(now = NOW): PaperDeps {
  return {
    verifyBotCheck: async (token) => botCheckPasses && token === "token-from-turnstile",
    limits: {
      admit: (ipHash, at) => admit(store, ipHash, at),
      canSpend: (at) => canSpend(store, at),
      spend: (at, dollars) => spend(store, at, dollars),
    },
    callModel: async (prompt) => {
      prompts.push(prompt);
      const next = answers.shift();
      if (!next) throw new Error("The model was called more often than the test expected");
      if (next instanceof Error) throw next;
      return next;
    },
    hashIp: async (ip) => `hash-of-${ip}`,
    now: () => now,
    log: (message, details) => logs.push({ message, details }),
  };
}

const REQUEST = scienceRequest({ count: 20 });

async function ask(body: unknown = REQUEST, { ip = "203.0.113.7", now = NOW, method = "POST" } = {}) {
  const request = new Request("https://uttar.example/uttar/api/paper", {
    method,
    headers: { "content-type": "application/json", "cf-connecting-ip": ip },
    body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : null,
  });
  const response = await handlePaper(request, deps(now));
  return { status: response.status, body: (await response.json()) as PaperResponse, response };
}

describe("POST /uttar/api/paper", () => {
  it("answers with a Class 10 Science AI Practice Paper of 20 Questions", async () => {
    answers = [good()];
    const { status, body, response } = await ask();
    expect(status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    if (!body.ok) throw new Error(body.message);
    expect(body.paper).toMatchObject({ subjectId: "10-science", source: "ai" });
    expect(body.paper.questions).toHaveLength(20);
    expect(prompts[0]).toContain("exactly 20 Questions");
  });

  it("refuses a request that fails the bot check, without asking the model", async () => {
    botCheckPasses = false;
    const { status, body } = await ask();
    expect(status).toBe(403);
    expect(body).toMatchObject({ ok: false, error: "bot-check" });
    expect(prompts).toHaveLength(0);
  });

  it("refuses a request it can't read, or one with more than the Practice Setup", async () => {
    for (const bad of ["{ not json", { ...REQUEST, count: 99 }, { ...REQUEST, studentName: "Asha" }]) {
      const { status, body } = await ask(bad);
      expect(status).toBe(400);
      expect(body).toMatchObject({ ok: false, error: "bad-request" });
    }
    expect((await ask(REQUEST, { method: "GET" })).status).toBe(405);
    expect(prompts).toHaveLength(0);
  });

  it("allows 5 AI Practice Papers an hour from one address, then refuses until the hour has passed", async () => {
    answers = Array.from({ length: 7 }, () => good());
    for (let i = 0; i < 5; i++) expect((await ask()).status).toBe(200);

    const sixth = await ask(REQUEST, { now: NOW + 30 * 60 * 1000 });
    expect(sixth.status).toBe(429);
    expect(sixth.body).toMatchObject({ ok: false, error: "rate-limit" });

    expect((await ask(REQUEST, { ip: "198.51.100.2" })).status).toBe(200);
    expect((await ask(REQUEST, { now: NOW + HOUR })).status).toBe(200);
  });

  it("refuses everyone once $3 has been spent today, and opens again the next day in India", async () => {
    await spend(store, NOW, 3);
    const refused = await ask();
    expect(refused.status).toBe(429);
    expect(refused.body).toMatchObject({ ok: false, error: "daily-limit", message: expect.stringContaining("tomorrow") });
    expect(prompts).toHaveLength(0);

    answers = [good()];
    expect((await ask(REQUEST, { now: Date.parse("2026-11-27T18:30:00Z") })).status).toBe(200);
  });

  it("asks again once when the answer fails the Practice Paper schema, and counts both calls", async () => {
    answers = [answer(answerFor({ mcq: 20 }), 0.02), good(20, 0.03)];
    const { body } = await ask();
    expect(body.ok).toBe(true);
    expect(prompts).toHaveLength(2);
    expect(store.data.get("budget")).toEqual({ day: "2026-11-27", spent: 0.05 });
  });

  it("fails clearly when the retry fails too", async () => {
    answers = [answer("not json"), answer(answerFor({ mcq: 3 }))];
    const { status, body } = await ask();
    expect(status).toBe(502);
    expect(body).toMatchObject({ ok: false, error: "failed" });
    expect(prompts).toHaveLength(2);
  });

  it("treats an answer cut off at the output limit as a bad answer, and asks again", async () => {
    answers = [answer('{"questions": [', 0.05, "MAX_TOKENS"), good()];
    const { body } = await ask();
    expect(body.ok).toBe(true);
    expect(logs[0]?.details).toMatchObject({ call: 1, finishReason: "MAX_TOKENS" });
  });

  it("asks again once when an error stops the model, or Gemini can't be reached", async () => {
    answers = [new ModelError("Gemini answered 503"), good(), new ModelError("Gemini could not be reached"), good()];
    expect((await ask()).status).toBe(200);
    expect((await ask()).status).toBe(200);
    expect(prompts).toHaveLength(4);
  });

  it("does not retry when today's budget is spent", async () => {
    await spend(store, NOW, 2.99);
    answers = [answer("not json", 0.05)];
    const { body } = await ask();
    expect(body).toMatchObject({ ok: false, error: "failed" });
    expect(prompts).toHaveLength(1);
  });

  it("logs each call to the model with its cost, but no paper text and no IP address", async () => {
    answers = [answer("not json", 0.02), good(20, 0.03)];
    await ask();
    expect(logs.map((l) => l.details)).toEqual([
      expect.objectContaining({ call: 1, cost: 0.02, subjectId: "10-science", count: 20, problem: expect.any(String) }),
      expect.objectContaining({ call: 2, cost: 0.03, problem: null }),
    ]);
    const logged = JSON.stringify(logs);
    expect(logged).not.toContain("203.0.113.7");
    expect(logged).not.toContain("resistance");
  });
});
