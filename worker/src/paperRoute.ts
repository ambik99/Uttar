// POST /uttar/api/paper: an AI Practice Paper (docs/adr/0002, issue #9).
//
//   bot check → limits → ask the model → check the answer → (retry once) → paper
//
// The model is asked again once when its answer is not a Practice Paper for
// the Practice Setup; the retry counts towards the daily budget. Adapted from
// Prashna's worker/src/generate.ts.

import { PaperRequest, type PaperError, type PaperResponse } from "@uttar/content";
import { ModelError, type CallModel } from "./gemini.ts";
import { PAPERS_PER_HOUR, type Admission } from "./limits.ts";
import { buildPrompt, planPaper, readModelPaper, responseSchema, type ReadResult } from "./paper.ts";
import type { VerifyBotCheck } from "./turnstile.ts";

export interface Limits {
  admit(ipHash: string, now: number): Promise<Admission>;
  canSpend(now: number): Promise<boolean>;
  spend(now: number, dollars: number): Promise<void>;
}

export interface PaperDeps {
  verifyBotCheck: VerifyBotCheck;
  limits: Limits;
  callModel: CallModel;
  hashIp: (ip: string) => Promise<string>;
  now: () => number;
  log?: (message: string, details: Record<string, unknown>) => void;
}

const MESSAGES: Record<PaperError, string> = {
  "bad-request": "This request for an AI Practice Paper could not be understood.",
  "bot-check": "The bot check did not pass. Please try again.",
  "rate-limit": `You can have ${PAPERS_PER_HOUR} AI Practice Papers an hour. Please try again later.`,
  "daily-limit": "Uttar has written all the AI Practice Papers it can today. Please try again tomorrow.",
  failed: "The AI Practice Paper could not be written. Please try again.",
};
const STATUS: Record<PaperError, number> = {
  "bad-request": 400,
  "bot-check": 403,
  "rate-limit": 429,
  "daily-limit": 429,
  failed: 502,
};

const MAX_ATTEMPTS = 2;

export async function handlePaper(request: Request, deps: PaperDeps): Promise<Response> {
  if (request.method !== "POST") return reply({ ok: false, error: "bad-request", message: "Use POST." }, 405);
  const log = deps.log ?? (() => {});

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return failure("bad-request");
  }
  const parsed = PaperRequest.safeParse(body);
  if (!parsed.success) return failure("bad-request");
  const { turnstileToken, ...setup } = parsed.data;

  const ip = request.headers.get("cf-connecting-ip") ?? "";
  if (!(await deps.verifyBotCheck(turnstileToken, ip))) return failure("bot-check");

  const admission = await deps.limits.admit(await deps.hashIp(ip), deps.now());
  if (admission !== "ok") return failure(admission);

  const plan = planPaper(setup);
  const prompt = buildPrompt(plan);
  const schema = responseSchema(plan);

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // A retry needs room in the budget too; the first try was checked by admit.
    if (attempt > 1 && !(await deps.limits.canSpend(deps.now()))) break;
    const details = { attempt, subjectId: setup.subjectId, count: setup.count };
    let read: ReadResult;
    try {
      const answer = await deps.callModel(prompt, schema);
      await deps.limits.spend(deps.now(), answer.cost);
      read = readModelPaper(answer.text, plan);
      log("paper attempt", { ...details, cost: answer.cost, finishReason: answer.finishReason, problem: read.ok ? null : read.problem });
    } catch (error) {
      if (!(error instanceof ModelError)) throw error;
      log("paper attempt", { ...details, error: error.message });
      continue;
    }
    if (read.ok) return reply({ ok: true, paper: read.paper });
  }
  return failure("failed");
}

function failure(error: PaperError): Response {
  return reply({ ok: false, error, message: MESSAGES[error] }, STATUS[error]);
}

function reply(body: PaperResponse, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
