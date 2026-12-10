import { useMemo, useRef, useState } from "react";
import { DRAWABLE_DIAGRAMS } from "./QuestionDiagram.tsx";
import {
  QUESTION_FORMATS,
  buildOfflinePaper,
  chaptersFor,
  subjectsFor,
  type PassageMode,
  type PracticePaper,
  type QuestionFormatId,
  type SchoolClass,
  type Subject,
} from "@uttar/content";
import { botCheckToken, failed, requestPaper, type AiPaperFailure } from "../practice/aiPaper.ts";
import { duration, langOf, plural } from "../practice/display.ts";

// The Practice tab: choose a Class and Subject, then the Practice Setup, then
// start an AI Practice Paper (written by the Worker) or a Practice Paper from
// the Offline Question Bank.

interface Props {
  onStart: (paper: PracticePaper) => void;
}

export function PracticeTab({ onStart }: Props) {
  const [schoolClass, setSchoolClass] = useState<SchoolClass>("10");
  const [stream, setStream] = useState("All");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState<Subject | null>(null);

  if (subject) return <PracticeSetup key={subject.id} subject={subject} onBack={() => setSubject(null)} onStart={onStart} />;

  const classSubjects = subjectsFor(schoolClass);
  const streams = schoolClass === "12" ? ["All", ...new Set(classSubjects.map((s) => s.stream))] : [];
  const query = search.trim().toLowerCase();
  const shown = classSubjects.filter(
    (s) =>
      (stream === "All" || s.stream === stream) &&
      (query === "" || s.name.toLowerCase().includes(query) || s.code.includes(query)),
  );

  return (
    <div className="practice">
      <div className="panel">
        <h2 className="panel-title">Choose a Subject</h2>
        <fieldset className="segmented">
          <legend className="field-label">Class</legend>
          {(["10", "12"] as const).map((c) => (
            <label key={c} className="segment">
              <input
                type="radio"
                name="school-class"
                checked={schoolClass === c}
                onChange={() => {
                  setSchoolClass(c);
                  setStream("All");
                }}
              />
              <span>Class {c}</span>
            </label>
          ))}
        </fieldset>
        {streams.length > 0 && (
          <fieldset className="chips">
            <legend className="field-label">Stream</legend>
            {streams.map((s) => (
              <label key={s} className="chip">
                <input type="radio" name="stream" checked={stream === s} onChange={() => setStream(s)} />
                <span>{s}</span>
              </label>
            ))}
          </fieldset>
        )}
        <label className="field">
          <span className="field-label">Search Subjects</span>
          <input type="search" className="input" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="empty">No Class {schoolClass} Subject matches “{search.trim()}”.</p>
      ) : (
        <ul className="subject-list" aria-label={`Class ${schoolClass} Subjects`}>
          {shown.map((s) => (
            <li key={s.id} className="subject-card">
              <button type="button" className="subject-name" onClick={() => setSubject(s)}>
                {s.name}
              </button>
              <p className="subject-meta">
                Code {s.code} • {plural(s.maxQuestions, "Question")} • {s.totalMarks} marks • {duration(s.durationMinutes)}
              </p>
              <p className="subject-pattern" lang={langOf(s)}>
                {s.sectionPattern}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ALL_FORMATS = QUESTION_FORMATS.map((f) => f.id);

const PASSAGE_MODES: { id: PassageMode; name: string }[] = [
  { id: "unseen", name: "Unseen Passages" },
  { id: "seen", name: "Seen Extracts" },
  { id: "both", name: "Seen and Unseen" },
];

function PracticeSetup({ subject, onBack, onStart }: { subject: Subject; onBack: () => void; onStart: (paper: PracticePaper) => void }) {
  const [formats, setFormats] = useState<QuestionFormatId[]>(ALL_FORMATS);
  const [formatNote, setFormatNote] = useState(false);
  const [count, setCount] = useState(Math.min(5, subject.maxQuestions));
  const [chapters, setChapters] = useState<string[]>([]);
  const [passageMode, setPassageMode] = useState<PassageMode>("both");
  const [ai, setAi] = useState<"idle" | "writing" | AiPaperFailure>("idle");
  const botCheck = useRef<HTMLDivElement>(null);
  const subjectChapters = chaptersFor(subject.id);

  const built = useMemo(
    () => buildOfflinePaper({ subjectId: subject.id, count, formats, chapters, passageMode }),
    [subject.id, count, formats, chapters, passageMode],
  );

  const toggleFormat = (id: QuestionFormatId) => {
    if (formats.includes(id)) {
      if (formats.length === 1) {
        setFormatNote(true);
        return;
      }
      setFormats(formats.filter((f) => f !== id));
    } else {
      setFormats(ALL_FORMATS.filter((f) => f === id || formats.includes(f)));
    }
    setFormatNote(false);
  };

  const toggleChapter = (chapter: string) =>
    setChapters(chapters.includes(chapter) ? chapters.filter((c) => c !== chapter) : subjectChapters.filter((c) => c === chapter || chapters.includes(c)));

  const presets = [
    { name: "Quick", count: Math.min(5, subject.maxQuestions) },
    { name: "Half", count: Math.max(1, Math.floor(subject.maxQuestions / 2)) },
    { name: "Full Board", count: subject.maxQuestions },
  ];

  const paperSize = built.kind === "paper" ? built.paper.questions.length : 0;

  const startAiPaper = async () => {
    if (!navigator.onLine) {
      setAi(failed("offline"));
      return;
    }
    setAi("writing");
    let token: string;
    try {
      token = await botCheckToken(botCheck.current!);
    } catch (error) {
      setAi(failed(error instanceof Error && error.message === "bot-check" ? "bot-check" : "bot-check-unavailable"));
      return;
    }
    const result = await requestPaper({
      schoolClass: subject.schoolClass,
      subjectId: subject.id,
      count,
      formats,
      chapters,
      passageMode,
      diagramKinds: [...DRAWABLE_DIAGRAMS],
      turnstileToken: token,
    });
    if (result.ok) onStart(result.paper);
    else setAi(result);
  };

  return (
    <div className="practice-setup">
      <button type="button" className="back-button" onClick={onBack}>
        ← All Subjects
      </button>
      <section className="panel" aria-labelledby="setup-title">
        <h2 id="setup-title" className="panel-title">
          {subject.name}
        </h2>
        <dl className="facts">
          <div>
            <dt>Class</dt>
            <dd>{subject.schoolClass}</dd>
          </div>
          <div>
            <dt>CBSE code</dt>
            <dd>{subject.code}</dd>
          </div>
          <div>
            <dt>Board paper</dt>
            <dd>
              Up to {plural(subject.maxQuestions, "Question")}, {subject.totalMarks} marks, {duration(subject.durationMinutes)}
            </dd>
          </div>
        </dl>
        <p className="subject-pattern" lang={langOf(subject)}>
          {subject.sectionPattern}
        </p>
      </section>

      <section className="panel" aria-label="Practice Setup">
        <fieldset className="field-group">
          <legend className="field-label">Question Formats</legend>
          <div className="checks">
            {QUESTION_FORMATS.map((f) => (
              <label key={f.id} className="check">
                <input type="checkbox" checked={formats.includes(f.id)} onChange={() => toggleFormat(f.id)} />
                <span>
                  <span className="check-name">
                    {f.name} ({plural(f.marks, "mark")})
                  </span>
                  <span className="check-description">{f.description}</span>
                </span>
              </label>
            ))}
          </div>
          {formatNote && <p className="note">Keep at least one Question Format.</p>}
          <button type="button" className="button-quiet" onClick={() => setFormats(ALL_FORMATS)}>
            Choose the full CBSE mix
          </button>
        </fieldset>

        <div className="field-group">
          <div className="field">
            <span className="field-label">
              <label htmlFor="question-count">Question Count</label>:{" "}
              <output htmlFor="question-count">{count}</output>
            </span>
            <input
              id="question-count"
              type="range"
              min={1}
              max={subject.maxQuestions}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            />
          </div>
          <div className="presets">
            {presets.map((p) => (
              <button key={p.name} type="button" className="button-quiet" aria-pressed={count === p.count} onClick={() => setCount(p.count)}>
                {p.name} ({p.count})
              </button>
            ))}
          </div>
        </div>

        {subject.language && (
          <fieldset className="field-group">
            <legend className="field-label">Passage Mode</legend>
            <div className="chips">
              {PASSAGE_MODES.map((m) => (
                <label key={m.id} className="chip">
                  <input type="radio" name="passage-mode" checked={passageMode === m.id} onChange={() => setPassageMode(m.id)} />
                  <span>{m.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <details className="field-group chapter-focus">
          <summary>
            <span className="field-label">Chapter Focus</span>{" "}
            <span className="summary-value">{chapters.length === 0 ? "All Chapters" : plural(chapters.length, "Chapter")}</span>
          </summary>
          <fieldset className="checks">
            <legend className="visually-hidden">Chapters to focus on</legend>
            {subjectChapters.map((chapter) => (
              <label key={chapter} className="check">
                <input type="checkbox" checked={chapters.includes(chapter)} onChange={() => toggleChapter(chapter)} />
                <span lang={langOf(subject)}>{chapter}</span>
              </label>
            ))}
          </fieldset>
        </details>

        <div className="start">
          <button type="button" className="button-primary" disabled={ai === "writing"} onClick={() => void startAiPaper()}>
            Start AI Practice Paper ({plural(count, "Question")})
          </button>
          <div ref={botCheck} className="bot-check" />
          {ai === "writing" && (
            <p className="notice" role="status">
              Writing your AI Practice Paper… This can take up to a minute.
            </p>
          )}
          {typeof ai === "object" && (
            <p className="note" role="alert">
              {ai.message}
              {built.kind === "paper" && " You can practise from the Offline Question Bank meanwhile."}
            </p>
          )}

          <p className="field-label">Or, without the internet</p>
          {built.kind === "needs-internet" && <p className="muted">Practice papers for this subject need an internet connection.</p>}
          {built.kind === "no-match" && (
            <p className="muted">No Questions in the Offline Question Bank match these choices. Try more Question Formats or Chapters.</p>
          )}
          {built.kind === "paper" && paperSize < count && (
            <p className="muted">
              The Offline Question Bank has only {plural(paperSize, "Question")} that match these choices, so the Practice Paper will
              have {paperSize}.
            </p>
          )}
          {built.kind === "paper" && (
            <button type="button" className="button-quiet" disabled={ai === "writing"} onClick={() => onStart(built.paper)}>
              Start Offline Practice Paper ({plural(paperSize, "Question")})
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
