# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Class 10 and Class 12 CBSE students in India preparing for their board exams. Most use a phone, often an inexpensive Android phone on a slow or patchy mobile connection, and many share it with family. They study in short sessions: after school, in the evening, on the way to tuition. Almost none of them has an AI API key, and many have no GitHub or other online account.

## Product Purpose

Uttar lets a Student practise the board exam the way it will be set: a Practice Paper for their Class and Subject in CBSE's Question Formats, answered on a timed Exam Screen, then a Scorecard with the Marking Scheme so they can mark their own written answers. Between papers they read checked Chapter Notes with diagrams. Success is a Student who practises often, understands where marks are won and lost, and walks into the board exam knowing its pattern.

## Positioning

The student companion to Prashna (प्रश्न, "question"), the free tool that helps CBSE teachers set question papers. Uttar (उत्तर, "answer") is the other side: it helps students answer them. It knows CBSE conventions (Section Patterns, MCQ, Assertion–Reason and Competency/Case Questions, Value Points in the Marking Scheme). It is free, needs no sign-up and no API key, works offline for notes and the Offline Question Bank, and keeps every answer and score on the Student's device.

Uttar is not affiliated with CBSE or NCERT. It shows no CBSE or NCERT logo and never presents itself as an official product.

## Operating Context

- Used as an installable web app (PWA) on Android, iPhone and desktop. Everything is served under `/uttar/`: the Landing Page at `/uttar/`, the app at `/uttar/app/` (`docs/adr/0004`).
- It replaced the old Uttar, one `index.html` on GitHub Pages that compiled React in the browser and asked each Student for their own Gemini or OpenRouter key (spec #1). That address now only points to the new one (`docs/hosting.md`).
- Hosting is Cloudflare: a Worker on Prashna's Cloudflare account, at `uttar.ambik99.workers.dev` for now. A shared domain serving both apps (`/prashna/` and `/uttar/`) comes later.

## Capabilities and Constraints

- Vocabulary follows `CONTEXT.md` (Practice Paper, Attempt, Scorecard, Self-Marking, Marking Scheme, Friend Code, Chapter Notes, Elaborate, and so on).
- Built like Prashna: Vite + React + TypeScript for the app, Astro + Tailwind for the Landing Page, Playwright and Vitest tests (`docs/adr/0001`). Fonts are self-hosted; no CDN scripts at run time.
- No accounts and no server-side store of Student data. The one server part is a Worker endpoint for AI Practice Papers (`docs/adr/0002`). It receives only the Practice Setup, works only online, and is protected by a bot check, a per-IP limit and a daily spending cap.
- Chapter Notes are written in advance, checked by a person and shipped as static files. No AI runs for notes once Uttar is live (`docs/adr/0003`).
- No made-up content: no placeholder Questions or notes. A Chapter without checked notes says it is coming soon.
- Hindi, Sanskrit and Bengali must display and print correctly.

## Privacy Promise

"Your answers and scores stay on your device. Only the request for a practice paper is sent when you ask for one."

A Friend Code leaves the device only when the Student copies it on purpose.

## Brand Commitments

- Name: Uttar (उत्तर). Icon: the Devanagari उ, in the same style as Prashna's प्र icon but with Uttar's own accent colour, so the two read as siblings. The accent is a deep teal (#0f5a5c); every design value is in `DESIGN.md` and `apps/app/public/tokens.css`.
- The single call to action on the Landing Page is **Get the App**; never "Download".
- Plain, encouraging words for a student, not exam-coaching hype, countdown pressure or rankings.

## Evidence on Hand

- The old app's feature inventory (`docs/feature-inventory.md`); the old `index.html` itself is in git history (replaced in #12 by a page pointing to the new address).
- The 29 Subjects with their Section Patterns and chapter lists, 15 real Questions in the Offline Question Bank (5 each for Class 10 Mathematics (Standard), Class 10 Science and Class 12 Physics), and 3 hand-written Chapter Notes.
- The maker's name, contact email (for Report a Mistake) and any quote are pending: use clearly marked placeholders. No testimonials, user counts or endorsements exist; never invent them.

## Product Principles

1. Practise the real thing: Practice Papers follow CBSE's Section Patterns and Marking Scheme.
2. Honest content: every Question and every note shown is real and checked; when there is none, say so.
3. Their work stays theirs: answers and scores stay on the device and survive a reload.
4. Works for every Student: no key, no account, a cheap phone, a weak connection.

## Accessibility & Inclusion

Works on low-end Android phones and slow connections. Text must be comfortable to read on a phone, in English, Hindi, Sanskrit and Bengali. Respect reduced motion and the device's light or dark mode.
