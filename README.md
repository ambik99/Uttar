# Uttar (उत्तर)

Uttar is a free web app that helps Class 10 and Class 12 CBSE students prepare for their board exams. It is the student companion to [Prashna](https://prashna.ambik99.workers.dev/), the free tool that helps CBSE teachers set question papers.

**Use it:** https://uttar.ambik99.workers.dev/uttar/

- **Practice Papers** for 29 Class 10 and Class 12 Subjects, following CBSE's Section Patterns: written fresh with AI, or made from the Offline Question Bank.
- **The Exam Screen**: a timer, a question palette and mark for review, with the Attempt kept if the page closes.
- **Self-Marking**: objective Questions marked for you; written answers marked by you against the Model Answer and Value Points.
- **Chapter Notes**, written in advance and checked by a person, with Diagrams. They work offline.
- **Results** and **Friend Codes** to compare scores with friends.
- Installs on a phone or computer and works offline. No sign-up, no account and no API key. Everything a Student saves stays on their device.

Uttar is not affiliated with CBSE or NCERT.

## Developing

Uttar is built like Prashna: the app in Vite + React + TypeScript, the Landing Page in Astro + Tailwind, and a Cloudflare Worker that writes AI Practice Papers with Gemini. Everything is served under `/uttar/`.

```
npm install
npm run test:install-browsers   # first time only
npm test                        # build, type check, unit tests and browser tests
npm run serve                   # the built site at http://localhost:4173/uttar/
```

- `docs/development.md`: the project layout and commands.
- `tests/README.md`: the browser tests.
- `docs/hosting.md`: Cloudflare, the Worker's secrets, and the old GitHub Pages address.
- `CONTEXT.md`: the project's vocabulary. `PRODUCT.md`: who Uttar is for. `DESIGN.md`: the design system. `docs/adr/`: the decisions.
- `AGENTS.md`: how tickets are worked (one branch and one pull request per ticket).
