# Uttar

Uttar (उत्तर) is a free web app that helps Class 10 and Class 12 CBSE students prepare for their board exams with Practice Papers, Chapter Notes and Self-Marking. It is the student companion to Prashna. See `CONTEXT.md` for the project's vocabulary and `PRODUCT.md` for who it is for.

## Working on tickets

- One branch per ticket, named `<issue-number>-<short-slug>` (for example `2-record-the-decisions`), branched from `main`. Never work directly on `main`.
- One pull request per ticket, with `Closes #<issue-number>` in the description. The sole developer merges it; there is no review step.
- No AI attribution in commits, pull requests or issues.
- Run `npm test` (build, type check, unit tests and browser tests). It must pass before a ticket is done. The command arrives with the scaffold (#3); until then there is no build and nothing to run.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on ambik99/Uttar, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
