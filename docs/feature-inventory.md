# Feature inventory (the old `index.html`)

Every feature of Uttar as it stood before the rebuild (the single-file `index.html`, replaced in #12 by a page pointing to the new address and kept in git history; read it with `git show 9e21d3d:index.html`), written in the glossary's vocabulary (see `CONTEXT.md`), with what the rebuild does with it. It expands the "Feature inventory" in the design (`docs/superpowers/specs/2026-12-04-uttar-rebuild-design.md`). The browser tests written with the rebuild (#5 onwards) check the kept features through the interface, the way a Student uses Uttar.

**Plan column:**

- **Keep**: works the same way after the rebuild (wording and look may change).
- **Change**: kept, but behaves differently on purpose; the note says how.
- **Remove**: gone after the rebuild.
- **Ask**: the design doesn't decide; the builder's proposal is in the note, for the maker to confirm.

**How to confirm:** read each item, tick it if the plan is right, and note anything missing or wrong at the bottom. Items marked *(quirk)* describe today's behaviour that may be surprising.

## Layout and navigation

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | Five tabs: Practice Paper, AI Chapter Notes, Solutions, Saved, Compare. On a phone they are a bottom bar; on a wide screen, a bar in the header. On a wide screen the Solutions and Saved tabs show the number of Results as a badge. | Change | Three bottom tabs: Practice · Notes · Results. Solutions and Saved merge into Results; Compare moves into Results (#4, #5). |
| [ ] | The tabs are hidden during an Attempt; the header shows the Timer, Exit, the Question Palette button and Submit instead. | Keep | |
| [ ] | Class 10 / Class 12 switch in the header. Switching resets the Stream filter and, if needed, picks the Class's first Subject. | Keep | |
| [ ] | Short messages ("toasts") at the bottom of the screen for 4 seconds after copying, adding a Friend Code, discarding, and AI errors. | Keep | |
| [ ] | Tailwind and React load from a CDN and the page compiles in the browser with Babel; nothing works without internet. | Change | Built with Vite; self-hosted fonts; no CDN at run time; installable and offline (#3, #4, #10). |

## Subjects

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | 29 Subjects: 11 for Class 10, 18 for Class 12. Each card shows the CBSE code, "Max N Qs • M marks", the name and the Section Pattern. | Keep | The list and patterns move to `packages/content`; chapter lists are checked against the 2026–27 syllabus (#7). |
| [ ] | Stream filter for Class 12 (All, Science, Commerce, Humanities, Language, Skill). Class 10 has no filter. | Keep | |
| [ ] | Subject search. | Ask | The design lists "Search and stream filter", but today's app has **no subject search**. Proposal: add a search box only if the list feels long on a phone; otherwise leave it out. |
| [ ] | Tapping a Subject selects it; on a phone it opens the Practice Setup as a sheet. "Configure →" / "Selected ✓" on the card. | Keep | |
| [ ] | A notes button on each Subject card opens that Subject's Chapter Notes. | Keep | |
| [ ] | Every Subject has a chapter list (about 300 Chapters in all). A Subject without one would get five made-up "Unit" names. | Change | No made-up Chapter names; every Subject keeps a real, checked list (#7). |

## Practice Setup

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | The panel shows the Subject name and code, "CBSE Official Question Limit: Max N Questions (M Marks)" and the Section Pattern. | Keep | Proposal: reword so it doesn't look official. |
| [ ] | Question Formats: MCQ (1M), Assertion–Reason (1M), Competency/Case (4M), Short Answer (3M), Long Answer (5M), each with a one-line description. "Select Full CBSE Mix" ticks all five. All five are ticked to start. | Keep | |
| [ ] | At least one Question Format stays ticked: unticking the last one does nothing. *(quirk: no message says why)* | Keep | Proposal: say why. |
| [ ] | Question Count: a slider from 1 to the Subject's maximum, with presets Quick (5), Half (half the maximum) and Full Board (the maximum). Starts at 5. Capped when the Subject changes. | Keep | |
| [ ] | Passage Mode for Language Subjects: Unseen Passage, Seen Extract, or Seen + Unseen (the default). | Keep | Today it only affects AI Practice Papers; the Offline Question Bank has no Language Subject Questions. |
| [ ] | Chapter Focus. | Change | Not in today's app's interface (only in the design). Added as an optional choice of Chapters (#5, #9). |
| [ ] | The start button reads "Generate Live AI Paper (N Qs)" with a key, "Start CBSE Practice Paper (N Qs)" without, and shows progress while the paper is written. | Change | One button; it asks the Worker for an AI Practice Paper when online, else offers the Offline Question Bank and says why (#9). |

## AI and keys

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | "Set Universal AI Key" / "AI Active (Gemini)" button opens a key bar: provider (OpenRouter or Gemini Direct), password field for the key, model picker (about 16 named models plus a custom model ID). The provider switches by itself from the key's prefix. The key is stored in the browser. | Remove | Students never need or see a key (`docs/adr/0002`). |
| [ ] | "Test key" button. | Remove | |
| [ ] | AI Practice Papers are written in batches of 10 Questions straight from the browser to Gemini or OpenRouter, checked and cleaned (unknown Question Formats become MCQ; a missing correct option becomes the first). | Change | Written by the Worker with Gemini, checked against the Practice Paper schema, one retry (#9). |
| [ ] | If AI fails, the paper is filled from the Offline Question Bank with a warning. | Keep | Offline Question Bank only, with a reason shown (#9). |
| [ ] | A badge on each Question shows where the paper came from ("Built-in CBSE Bank" or "Gemini (model)"). | Ask | Proposal: keep a small "AI Practice Paper" / "Offline Question Bank" label, without model names. |

## Offline Question Bank

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | 15 real Questions: 5 each (one of each Question Format) for Class 10 Mathematics (Standard), Class 10 Science and Class 12 Physics. | Keep | Not grown in the rebuild. |
| [ ] | When the bank has fewer Questions than asked for, the paper is padded with made-up Questions ("Core NCERT principle…") whose correct option is always the first. Subjects with no bank Questions get only made-up ones. | Remove | An offline paper uses only real bank Questions. A Subject with none says "Practice papers for this subject need an internet connection". |

## Exam Screen

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | One Question at a time: "Q.n of N", Section, marks and source; passage or case shown above the Question; Assertion (A) and Reason (R) shown separately. | Keep | |
| [ ] | Objective Questions: four lettered options (A–D); tap to choose. | Keep | |
| [ ] | Written Questions: a text box with "Write your Short Answer (50–80 words)" or "Long Answer (100–120 words)" and a live word count. | Keep | |
| [ ] | Previous, Clear Response, and Save & Next (Finish & Evaluate on the last Question). | Keep | |
| [ ] | Mark for Review on each Question. | Keep | |
| [ ] | Question Palette grouped by Section, showing current, answered and marked Questions and "n of N Answered"; tap a number to jump. On a phone it opens as a drawer from the header. | Keep | |
| [ ] | Timer counts up from 00:00. It runs only while the Exam Screen is open and has no time limit or automatic submit. *(quirk)* | Ask | Proposal: keep counting up, show the Subject's duration beside it, never auto-submit. |
| [ ] | The Attempt (Questions, answers, marks for review, current Question, Timer) is saved on the device and survives a reload; the app reopens on the Exam Screen. | Keep | Checked by a versioned schema. |
| [ ] | Exit opens "Exit Practice Exam?" with Resume Exam, Discard Session and Submit & Grade. | Keep | |
| [ ] | Discard clears the Attempt and returns to Practice with "Exam session discarded." | Keep | |
| [ ] | Submit (header) or Finish & Evaluate marks the Attempt at once, without a confirmation, even if Questions are unanswered. *(quirk)* | Ask | Proposal: confirm when some Questions are unanswered. |

## Scorecard and Self-Marking

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | After Submit, the Scorecard ("On-Spot Performance Report") shows Class, Subject, when it was submitted, total score out of the maximum, Accuracy, time taken and the Friend Code. | Keep | |
| [ ] | Objective Questions are marked automatically: Correct, Incorrect (0M) or Skipped (0M), with the correct option and its explanation. | Keep | |
| [ ] | Written Questions show the Student's answer, the Model Answer and buttons from 0M to the Question's marks for Self-Marking. The total score and Friend Code update as marks are given. Unmarked written Questions count as 0. | Keep | |
| [ ] | Accuracy counts objective Questions only; with none it shows 100%. *(quirk)* | Ask | Proposal: show "—" when there are no objective Questions. |
| [ ] | "Share Challenge Code" and "Open Solutions & Concept Links" buttons. | Keep | Renamed: Friend Code; the Solutions view becomes part of Results. |
| [ ] | The Scorecard is not a tab of its own; the Practice tab stays highlighted while it shows. | Keep | Lives under Results. |

## Solutions (today's tab)

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | A picker of all Results ("Class • Subject (score/max) — date"). | Change | Part of Results: open a Result to see its Scorecard and Marking Scheme. |
| [ ] | Filters: All Solutions, Needs Review (objective Questions answered wrongly or skipped), Subjective Marking Scheme (written Questions only), Subject Concept Hub (Topic Links for every Topic in the paper). | Ask | Proposal: keep "All" and "Needs review" (wrong or skipped), and show Topic Links per Question rather than a separate hub. |
| [ ] | Each Question shows its Topic, Section and marks, then the Marking Scheme: the Student's choice with ✓/✗, the correct option and explanation; or the Model Answer and Value Points. | Keep | |
| [ ] | An empty state with "Start a Practice Paper" when there are no Results. | Keep | |

## Results (today's Saved tab)

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | Every submitted Attempt is kept on the device as a Result, newest first, with Class, code, Subject, date, score, Accuracy and time. | Keep | Checked by a versioned schema. |
| [ ] | View Solutions, Share and Delete on each Result. Delete has no confirmation. *(quirk)* | Ask | Proposal: confirm before deleting. |
| [ ] | An empty state with "Generate Your First Paper". | Keep | |

## Topic Links

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | For a Topic, five links: an NCERT search (Google, `site:ncert.nic.in`), a DIKSHA search (Google, `site:diksha.gov.in`), a Khan Academy search, CBSE's 2024–25 sample paper page, and a YouTube search. Three are shown per Question and per note. They are labelled "verified" though they are searches. *(quirk)* | Change | The design names NCERT, DIKSHA and Khan Academy. Proposal: keep those three, labelled as searches; drop YouTube and the out-of-date CBSE 2024–25 link, or confirm keeping them. |

## Friend Codes

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | Each Result has a Friend Code `UTTAR-<class>-<subject code>-<score>OF<max>-<name>`, where the name is the first 6 letters of the Student Name in capitals ("STUDENT" if empty). | Keep | |
| [ ] | Share copies a multi-line message (Class, Subject, score, Accuracy, time and the Friend Code) to the clipboard; if copying fails, the code is shown to copy by hand. | Keep | |
| [ ] | Compare: paste a friend's code and "Add Friend Score". A wrong code shows the expected format. The friend's Subject is found from the code. | Keep | |
| [ ] | Compare shows the Student's latest Result and every added friend as cards with score, percentage and a bar. Friends are kept on the device. | Keep | |
| [ ] | An added friend's time is fixed at 6 minutes (it is not in the code) and their "accuracy" is their percentage. *(quirk; neither is shown)* | Ask | Proposal: don't store values the code doesn't carry. |
| [ ] | A made-up demo friend, "Ananya Verma", appears on first use. | Remove | |
| [ ] | Friends cannot be removed from Compare. *(quirk)* | Ask | Proposal: add Remove, with confirmation. |

## Student Name

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | The Student Name is typed inside the AI key bar, starts as "Aarav Sharma", and is kept on the device. *(quirk)* | Change | The key bar goes, so the Student Name must move. Proposal: ask for it when the Student first shares a Friend Code, and start empty, not with a made-up name. |

## Chapter Notes

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | Notes view: choose a Subject, then a Chapter from the list ("n Chapters"). Chapters with AI notes stored show "AI ✓". | Change | No AI marker; Chapters with checked notes are shown as ready, the rest as coming soon (#6). |
| [ ] | Each Chapter shows a summary and its Topics; tap a Topic to see it ("Topic n of N"). | Keep | |
| [ ] | A Topic shows: definition, key formula, a Diagram with caption, a worked example, a marking tip, and Topic Links. | Keep | Formula and Diagram are optional, especially for Language Subjects (`docs/adr/0003`). |
| [ ] | Diagrams are SVG, cleaned of scripts and unsafe attributes before they are shown. | Keep | Cleaned when generated and again when shown. |
| [ ] | 3 hand-written Chapter Notes: Class 10 Science "Light – Reflection and Refraction" and "Electricity", Class 10 Mathematics (Standard) "Introduction to Trigonometry". | Keep | The first files in `content/notes/` (#6). |
| [ ] | Every other Chapter shows generic made-up notes and Diagrams ("Core Concept & Fundamental Principle of…"), one of which tells the Student to add an API key. | Remove | A Chapter without checked notes says "Notes for this chapter are coming soon." |
| [ ] | "Generate Tailored AI Notes" writes notes for a Chapter with AI from the Student's key; they are stored on the device and marked "✨ Live AI Notes". | Remove | Notes are generated in advance and checked (`docs/adr/0003`). |
| [ ] | Elaborate on a Topic shows a deeper section: explanation, step-by-step rules, graded solved examples, common mistakes and a quick revision list. Re-Elaborate, Show/Hide Elaborated and Collapse. | Change | Elaborate shows the checked deeper section stored with the notes; no AI when pressed, no Re-Elaborate. |
| [ ] | Without a key, Elaborate shows a generic made-up deeper section and a toast asking for a key. | Remove | |
| [ ] | Report a Mistake. | Change | New: a prefilled email naming the Subject and Chapter (#6). |
| [ ] | Save for Offline. | Change | New: a Chapter is kept once opened; "Save this subject for offline" keeps a whole Subject (#6, #10). |

## Languages

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | Section Patterns for Hindi, Sanskrit and Bengali are in that language (Devanagari and Bengali script). | Keep | Self-hosted Noto Sans Devanagari and Noto Sans Bengali (#4). |
| [ ] | Hindi, Sanskrit and Bengali text displays and prints correctly. | Keep | |

## Saved on the device

| | Feature | Plan | Notes |
|---|---|---|---|
| [ ] | Kept in `localStorage`: the Attempt in progress, Results, friends, Student Name, AI notes, elaborations, and the AI key, provider and model. | Change | Kept: the Attempt, Results, friends and Student Name, each with a versioned schema. Removed: the key, provider, model, and Chapter Notes written with AI. Today's data is not brought over (a different address). |

## Notes from the maker

_Add anything missing or wrong here._
