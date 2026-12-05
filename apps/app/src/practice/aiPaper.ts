// Asking the Worker for an AI Practice Paper (POST /uttar/api/paper,
// docs/adr/0002), and the Turnstile bot check that goes with every request.
// Only the Practice Setup and the bot-check token leave the device. Adapted
// from Prashna's apps/app/src/aiPaper.ts.

import { AI_PAPERS_PER_HOUR, PaperError, PracticePaper, type PaperRequest } from "@uttar/content";

/** The app is at /uttar/app/; the API is beside it at /uttar/api/. */
export const PAPER_URL = `${(import.meta.env?.BASE_URL ?? "/uttar/app/").replace(/app\/$/, "")}api/paper`;

/**
 * Uttar's Turnstile widget (public), set when the widget is made (docs/hosting.md).
 * VITE_TURNSTILE_SITE_KEY replaces it, for example with Cloudflare's
 * always-passing test key 1x00000000000000000000AA for local development.
 * Empty until then: the bot check can't load and the app offers the Offline Question Bank.
 */
export const TURNSTILE_SITE_KEY: string = import.meta.env?.VITE_TURNSTILE_SITE_KEY || "";
/** Checked by the Worker (worker/src/turnstile.ts), so a token from another form can't be used here. */
export const TURNSTILE_ACTION = "paper";

// The one script Uttar loads from another site, and only when a Student asks
// for an AI Practice Paper (DESIGN.md, docs/adr/0002).
const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/** Writing a paper takes a while; give up after this long. */
const TIMEOUT_MS = 120_000;

export type AiPaperError = PaperError | "offline" | "bot-check-unavailable";

/** What the Student is told when an AI Practice Paper can't be had. Never silent. */
export const ERROR_MESSAGES: Record<AiPaperError, string> = {
  "bad-request": "Uttar could not ask for this AI Practice Paper. Please choose the Subject again.",
  "bot-check": "The bot check did not pass. Please try again.",
  "bot-check-unavailable": "The bot check could not load. Check your internet connection and try again.",
  "rate-limit": `You can have ${AI_PAPERS_PER_HOUR} AI Practice Papers an hour. Please try again later.`,
  "daily-limit": "Uttar has written all the AI Practice Papers it can today. Please try again tomorrow.",
  failed: "The AI Practice Paper could not be written. Please try again.",
  offline: "You're offline. AI Practice Papers need the internet.",
};

export type AiPaperFailure = { ok: false; error: AiPaperError; message: string };
export type AiPaperResult = { ok: true; paper: PracticePaper } | AiPaperFailure;

export const failed = (error: AiPaperError): AiPaperFailure => ({ ok: false, error, message: ERROR_MESSAGES[error] });

interface Options {
  fetcher?: typeof fetch;
  online?: () => boolean;
  url?: string;
}

export async function requestPaper(request: PaperRequest, options: Options = {}): Promise<AiPaperResult> {
  const { fetcher = fetch, online = () => navigator.onLine, url = PAPER_URL } = options;
  let response: Response;
  try {
    response = await fetcher(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return failed(online() ? "failed" : "offline");
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return failed("failed");
  }
  const answer = body as { ok?: unknown; paper?: unknown; error?: unknown };
  if (answer.ok === true) {
    // A saved Attempt is read back through this schema, so check the paper now.
    const paper = PracticePaper.safeParse(answer.paper);
    return paper.success ? { ok: true, paper: paper.data } : failed("failed");
  }
  const error = PaperError.safeParse(answer.error);
  return failed(error.success ? error.data : "failed");
}

// Turnstile ------------------------------------------------------------------

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile missing")));
    script.onerror = () => reject(new Error("Turnstile did not load"));
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * One bot-check token, from a widget placed in `container`. The widget stays
 * invisible unless Turnstile needs the Student to tick a box, and is removed
 * afterwards. Throws when there is no site key or the check can't load or fails.
 */
export async function botCheckToken(container: HTMLElement): Promise<string> {
  if (!TURNSTILE_SITE_KEY) throw new Error("No Turnstile site key");
  const turnstile = await loadTurnstile();
  let id = "";
  try {
    return await new Promise<string>((resolve, reject) => {
      id = turnstile.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        action: TURNSTILE_ACTION,
        execution: "execute",
        appearance: "interaction-only",
        callback: (token: string) => resolve(token),
        "error-callback": () => reject(new Error("bot-check")),
      });
      turnstile.execute(id);
    });
  } finally {
    if (id) turnstile.remove(id);
  }
}
