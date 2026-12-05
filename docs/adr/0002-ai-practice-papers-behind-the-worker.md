# AI Practice Papers through Gemini, behind the Worker

Today each Student must paste their own Gemini or OpenRouter API key into Uttar, and the key sits in the browser. Almost no student has one, so most Students only ever get the small Offline Question Bank. We decided that AI Practice Papers come from one Gemini key held by Uttar's Cloudflare Worker, never sent to the browser, protected the way Prashna's AI Generated Papers are (Prashna's `docs/adr/0002`). The bring-your-own-key code, the provider and model pickers and the "Test key" button are removed.

## How it works

- `POST /uttar/api/paper` with the Practice Setup (Class, Subject, Question Count, Question Formats, optional Chapter Focus, Passage Mode) and a Turnstile token.
- The Worker builds the prompt from the Subjects in `packages/content`, calls Gemini with structured output, checks the result against the Practice Paper schema (Question Formats, marks, the correct option, Model Answers and Value Points for written Questions) and retries once on a bad result. It returns a whole paper; if one call can't produce a long paper reliably, the batching that today's app does moves into the Worker.
- AI Practice Papers are written fresh for each Attempt. They are the only AI that counts against a Student's limit; Chapter Notes use no AI at run time (`0003`).

## What leaves the device

Only the Practice Setup and the bot-check token. Answers, scores and the Student Name never leave the device, except in a Friend Code the Student copies on purpose. AI Practice Papers are online-only.

## Cost controls

The endpoint is free and has no accounts, so it is protected by:

- Cloudflare Turnstile on every request (action `paper`), with Uttar's own Turnstile widget;
- a per-IP limit, starting at 5 AI Practice Papers an hour;
- a daily spending cap for Uttar, starting at $3, counted in a `LimitsObject` Durable Object as in Prashna;
- cost logging for each request.

Uttar uses Prashna's Cloudflare account (`uttar.ambik99.workers.dev`) but its own Gemini key (the `GEMINI_API_KEY` secret), its own Turnstile widget and its own cap. Together the two apps can spend at most $6 a day. The starting model is Gemini 3.5 Flash-Lite, as in Prashna. The limit, the cap and the model are starting values and easy to change.

When the Student is offline, has reached the limit, or generation fails, the app offers a Practice Paper from the Offline Question Bank and says why.

## Considered Options

- **Each Student's own API key (today's app)**: rejected, because almost no student has one and the key sits in the browser.
- **Sharing Prashna's Worker and key**: rejected with the single-repo option in `0001`; Uttar keeps its own Worker, key, widget and cap so each app's spending is separate.
