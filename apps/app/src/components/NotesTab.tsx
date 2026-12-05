import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { chapterSlug, chaptersFor, subjectsFor, type ChapterNotes, type NotesTopic, type SchoolClass, type Subject } from "@uttar/content";
import { sanitizeSvg } from "@uttar/content/sanitizeSvg";
import { mistakeMailto } from "../notes/notes.ts";
import { isSubjectSaved, loadChapterNotes, loadNotesIndex, saveSubjectForOffline } from "../notes/notesStore.ts";
import { langOf, plural, topicLinks } from "../practice/display.ts";

// The Notes tab (CONTEXT.md: Chapter Notes): choose a Class and Subject, then a
// Chapter, then read its checked notes one Topic at a time. A Chapter without
// notes says Coming Soon. Notes come from /uttar/notes/ (notes/notesStore.ts).

const COMING_SOON = "Notes for this chapter are coming soon.";

interface Props {
  onToast: (message: string) => void;
}

export function NotesTab({ onToast }: Props) {
  const [schoolClass, setSchoolClass] = useState<SchoolClass>("10");
  const [subject, setSubject] = useState<Subject | null>(null);
  const classGroup = useId();

  if (subject) return <SubjectNotes key={subject.id} subject={subject} onBack={() => setSubject(null)} onToast={onToast} />;

  return (
    <div className="notes">
      <div className="panel">
        <h2 className="panel-title">Chapter Notes</h2>
        <p className="muted">Checked notes for each Chapter, with Diagrams and an Elaborate section for every Topic.</p>
        <fieldset className="segmented">
          <legend className="field-label">Class</legend>
          {(["10", "12"] as const).map((c) => (
            <label key={c} className="segment">
              <input type="radio" name={classGroup} checked={schoolClass === c} onChange={() => setSchoolClass(c)} />
              <span>Class {c}</span>
            </label>
          ))}
        </fieldset>
        <p className="muted">Notes for Language Subjects are written in their own language:</p>
        <ul className="language-list">
          <li>
            <span lang="en">English</span>
          </li>
          <li>
            <span lang="hi">हिन्दी</span> (Hindi)
          </li>
          <li>
            <span lang="sa">संस्कृतम्</span> (Sanskrit)
          </li>
          <li>
            <span lang="bn">বাংলা</span> (Bengali)
          </li>
        </ul>
      </div>
      <ul className="subject-list" aria-label={`Class ${schoolClass} Subjects for notes`}>
        {subjectsFor(schoolClass).map((s) => (
          <li key={s.id} className="subject-card">
            <button type="button" className="subject-name" onClick={() => setSubject(s)}>
              {s.name}
            </button>
            <p className="subject-meta">
              Code {s.code} • {plural(chaptersFor(s.id).length, "Chapter")}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

type SaveState = "idle" | "saving" | "saved";

function SubjectNotes({ subject, onBack, onToast }: { subject: Subject; onBack: () => void; onToast: (message: string) => void }) {
  const chapters = chaptersFor(subject.id);
  const [slugs, setSlugs] = useState<Set<string> | null>(null);
  const [chapter, setChapter] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>("idle");
  const lang = langOf(subject);

  useEffect(() => {
    let live = true;
    void loadNotesIndex(subject.id).then(async (found) => {
      if (!live) return;
      setSlugs(found);
      if (await isSubjectSaved(subject.id, chapters, found)) setSave((s) => (s === "idle" ? "saved" : s));
    });
    return () => {
      live = false;
    };
  }, [subject.id, chapters]);

  const ready = slugs ? chapters.filter((c) => slugs.has(chapterSlug(c))).length : 0;

  const saveForOffline = async () => {
    setSave("saving");
    try {
      const count = await saveSubjectForOffline(subject.id, chapters);
      setSave("saved");
      onToast(`Saved ${plural(count, "Chapter")} of ${subject.name} for offline.`);
    } catch {
      setSave("idle");
      onToast("Couldn't save the notes. Check your internet connection and try again.");
    }
  };

  if (chapter) {
    return (
      <ChapterView
        key={chapter}
        subject={subject}
        chapter={chapter}
        hasNotes={slugs?.has(chapterSlug(chapter)) ?? false}
        onBack={() => setChapter(null)}
      />
    );
  }

  return (
    <div className="notes">
      <button type="button" className="back-button" onClick={onBack}>
        ← All Subjects
      </button>
      <section className="panel" aria-labelledby="notes-subject-title">
        <h2 id="notes-subject-title" className="panel-title">
          {subject.name}
        </h2>
        <p className="subject-meta">
          Class {subject.schoolClass} • Code {subject.code} • {plural(chapters.length, "Chapter")}
          {slugs && ` • ${ready} with notes`}
        </p>
        {ready > 0 && (
          <div className="save-offline">
            <button
              type="button"
              className="button-quiet"
              disabled={save !== "idle"}
              aria-pressed={save === "saved"}
              onClick={() => void saveForOffline()}
            >
              {save === "saved" ? "Saved for offline ✓" : save === "saving" ? "Saving…" : "Save this subject for offline"}
            </button>
            <span className="muted">Chapters you open are kept on this device too.</span>
          </div>
        )}
      </section>
      {slugs === null ? (
        <p className="empty">Loading Chapters…</p>
      ) : (
        <ul className="chapter-list" aria-label={`${subject.name} Chapters`}>
          {chapters.map((c) => {
            const hasNotes = slugs.has(chapterSlug(c));
            return (
              <li key={c}>
                <button type="button" className="chapter-button" onClick={() => {
                  setChapter(c);
                  window.scrollTo(0, 0);
                }}>
                  <span lang={lang}>{c}</span>
                  <span className={hasNotes ? "chapter-status ready" : "chapter-status"}>{hasNotes ? "Notes" : "Coming soon"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ChapterView({ subject, chapter, hasNotes, onBack }: { subject: Subject; chapter: string; hasNotes: boolean; onBack: () => void }) {
  const [notes, setNotes] = useState<ChapterNotes | null | undefined>(hasNotes ? undefined : null);
  const [topicIndex, setTopicIndex] = useState(0);
  const subjectLang = langOf(subject);

  useEffect(() => {
    if (!hasNotes) return;
    let live = true;
    void loadChapterNotes(subject.id, chapter).then((found) => {
      if (live) setNotes(found);
    });
    return () => {
      live = false;
    };
  }, [subject.id, chapter, hasNotes]);

  const lang = notes ? { english: "en", hindi: "hi", sanskrit: "sa", bengali: "bn" }[notes.language] : subjectLang;
  const topic = notes?.topics[topicIndex];

  return (
    <div className="notes">
      <button type="button" className="back-button" onClick={onBack}>
        ← {subject.name} Chapters
      </button>
      <section className="panel" aria-labelledby="notes-chapter-title">
        <p className="subject-meta">
          Class {subject.schoolClass} • {subject.name}
        </p>
        <h2 id="notes-chapter-title" className="panel-title" lang={subjectLang}>
          {chapter}
        </h2>
        {notes === undefined && <p className="muted">Loading notes…</p>}
        {notes === null && <p className="coming-soon">{COMING_SOON}</p>}
        {notes?.summary && (
          <p lang={lang} className="muted">
            {notes.summary}
          </p>
        )}
        <a className="report-mistake" href={mistakeMailto(subject, chapter)}>
          Report a mistake
        </a>
      </section>

      {notes && topic && (
        <>
          {notes.topics.length > 1 && (
            <nav className="topic-nav" aria-label="Topics">
              <ol>
                {notes.topics.map((t, i) => (
                  <li key={t.title}>
                    <button type="button" aria-current={i === topicIndex ? "true" : undefined} onClick={() => setTopicIndex(i)} lang={lang}>
                      {i + 1}. {t.title}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <TopicView key={topicIndex} subject={subject} topic={topic} lang={lang} position={`Topic ${topicIndex + 1} of ${notes.topics.length}`} />
          {notes.topics.length > 1 && (
            <div className="topic-steps">
              <button type="button" className="button-quiet" disabled={topicIndex === 0} onClick={() => setTopicIndex(topicIndex - 1)}>
                Previous Topic
              </button>
              <button
                type="button"
                className="button-quiet"
                disabled={topicIndex === notes.topics.length - 1}
                onClick={() => setTopicIndex(topicIndex + 1)}
              >
                Next Topic
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function TopicView({ subject, topic, lang, position }: { subject: Subject; topic: NotesTopic; lang: string | undefined; position: string }) {
  const [elaborate, setElaborate] = useState(false);
  const elaborateId = useId();
  const diagram = useMemo(() => (topic.diagram ? sanitizeSvg(topic.diagram.svg) : ""), [topic.diagram]);

  return (
    <article className="panel topic" aria-labelledby={`${elaborateId}-title`} lang={lang}>
      <p className="question-number" lang="en">
        {position}
      </p>
      <h3 id={`${elaborateId}-title`} className="topic-title">
        {topic.title}
      </h3>
      <p>{topic.explanation}</p>

      {topic.definitions.length > 0 && (
        <TopicPart title="Definitions">
          <dl className="definitions">
            {topic.definitions.map((d) => (
              <div key={d.term}>
                <dt>{d.term}</dt>
                <dd>{d.meaning}</dd>
              </div>
            ))}
          </dl>
        </TopicPart>
      )}

      {topic.formulas && (
        <TopicPart title="Key Formulas">
          <ul className="formulas">
            {topic.formulas.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </TopicPart>
      )}

      {diagram && topic.diagram && (
        <figure className="diagram">
          <div className="diagram-drawing" role="img" aria-label={topic.diagram.caption} dangerouslySetInnerHTML={{ __html: diagram }} />
          <figcaption>{topic.diagram.caption}</figcaption>
        </figure>
      )}

      {topic.workedExamples && (
        <TopicPart title="Worked Example">
          <Examples examples={topic.workedExamples} />
        </TopicPart>
      )}

      <TopicPart title="Marking Tips">
        <ul>
          {topic.markingTips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </TopicPart>

      <button
        type="button"
        className="button-primary elaborate-button"
        aria-expanded={elaborate}
        aria-controls={elaborateId}
        onClick={() => setElaborate(!elaborate)}
        lang="en"
      >
        {elaborate ? "Hide Elaborate" : "Elaborate"}
      </button>
      <section id={elaborateId} className="elaborate" hidden={!elaborate} aria-label={`Elaborate: ${topic.title}`}>
        <p>{topic.elaborate.explanation}</p>
        {topic.elaborate.steps.length > 0 && (
          <TopicPart title="Step by Step">
            <ol>
              {topic.elaborate.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </TopicPart>
        )}
        {topic.elaborate.workedExamples.length > 0 && (
          <TopicPart title="Worked Examples, Easy to Hard">
            <Examples examples={topic.elaborate.workedExamples} />
          </TopicPart>
        )}
        {topic.elaborate.commonMistakes.length > 0 && (
          <TopicPart title="Common Mistakes">
            <ul>
              {topic.elaborate.commonMistakes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </TopicPart>
        )}
        <TopicPart title="Quick Revision">
          <ul>
            {topic.elaborate.quickRevision.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </TopicPart>
      </section>

      <p className="topic-links" lang="en">
        <span className="field-label">Topic Links</span>
        {topicLinks(subject, topic.title).map((link) => (
          <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer">
            {link.name}
          </a>
        ))}
      </p>
    </article>
  );
}

function TopicPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="topic-part">
      <h4 className="field-label" lang="en">
        {title}
      </h4>
      {children}
    </div>
  );
}

function Examples({ examples }: { examples: NonNullable<NotesTopic["workedExamples"]> }) {
  return (
    <ol className="examples">
      {examples.map((e) => (
        <li key={e.question}>
          <p className="example-question">{e.question}</p>
          <p className="example-solution">{e.solution}</p>
        </li>
      ))}
    </ol>
  );
}
