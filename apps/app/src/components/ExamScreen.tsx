import { isObjective, questionFormat, sectionsOf, subjects, type Question } from "@uttar/content";
import type { Attempt } from "../practice/deviceData.ts";
import { OPTION_LETTERS, langOf, plural, wordCount } from "../practice/display.ts";
import { Dialog } from "./Dialog.tsx";
import { QuestionDiagram } from "./QuestionDiagram.tsx";

// The Exam Screen (CONTEXT.md): one Question at a time, Mark for Review, and
// the Question Palette beside it (in a drawer on phones). The Timer, Exit and
// Submit sit in the top bar.

export const isAnswered = (attempt: Attempt, question: Question) => {
  const answer = attempt.answers[question.id];
  return typeof answer === "number" || (typeof answer === "string" && answer.trim() !== "");
};

interface Props {
  attempt: Attempt;
  onChange: (attempt: Attempt) => void;
  onSubmit: () => void;
  paletteOpen: boolean;
  onPaletteClose: () => void;
}

export function ExamScreen({ attempt, onChange, onSubmit, paletteOpen, onPaletteClose }: Props) {
  const { paper, currentIndex } = attempt;
  const question = paper.questions[currentIndex]!;
  const subject = subjects.find((s) => s.id === paper.subjectId);
  const lang = subject ? langOf(subject) : undefined;
  const last = currentIndex === paper.questions.length - 1;
  const marked = attempt.markedForReview.includes(question.id);
  const answer = attempt.answers[question.id];

  const goTo = (index: number) => {
    onChange({ ...attempt, currentIndex: index });
    window.scrollTo(0, 0);
  };
  const setAnswer = (value: number | string | undefined) => {
    const answers = { ...attempt.answers };
    if (value === undefined) delete answers[question.id];
    else answers[question.id] = value;
    onChange({ ...attempt, answers });
  };
  const toggleMark = () =>
    onChange({
      ...attempt,
      markedForReview: marked
        ? attempt.markedForReview.filter((id) => id !== question.id)
        : [...attempt.markedForReview, question.id],
    });

  const format = questionFormat(question.format);

  return (
    <div className="exam">
      <section className="panel exam-question" aria-labelledby="question-heading">
        <div className="question-meta">
          <h2 id="question-heading" className="question-number">
            Question {currentIndex + 1} of {paper.questions.length}
          </h2>
          <p className="question-tags">
            <span>{question.section}</span>
            <span>{plural(question.marks, "mark")}</span>
            <span>{format.name}</span>
            <span>{paper.source === "offline-bank" ? "Offline Question Bank" : "AI Practice Paper"}</span>
          </p>
        </div>

        <div className="question-content">
          {question.passage && (
            <div className="passage">
              {question.passageType && <p className="passage-type">{question.passageType}</p>}
              <p lang={lang}>{question.passage}</p>
            </div>
          )}
          {question.format === "ar" && (
            <dl className="assertion-reason">
              <div>
                <dt>Assertion (A)</dt>
                <dd lang={lang}>{question.assertion}</dd>
              </div>
              <div>
                <dt>Reason (R)</dt>
                <dd lang={lang}>{question.reason}</dd>
              </div>
            </dl>
          )}
          {question.diagram && <QuestionDiagram diagram={question.diagram} />}
          <p lang={lang} className="question-text">
            {question.question}
          </p>

          {isObjective(question) ? (
            <fieldset className="options">
              <legend className="visually-hidden">Your answer</legend>
              {question.options.map((option, i) => (
                <label key={i} className="option">
                  <input
                    type="radio"
                    name={`answer-${question.id}`}
                    checked={answer === i}
                    onChange={() => setAnswer(i)}
                  />
                  <span className="option-letter" aria-hidden="true">
                    {OPTION_LETTERS[i]}
                  </span>
                  <span lang={lang}>{option}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <label className="field">
              <span className="field-label">
                Write your {format.name} ({format.words} words)
              </span>
              <textarea
                lang={lang}
                className="input answer-box"
                rows={question.marks * 2}
                value={typeof answer === "string" ? answer : ""}
                onChange={(e) => setAnswer(e.target.value)}
              />
              <span className="word-count">{plural(wordCount(typeof answer === "string" ? answer : ""), "word")}</span>
            </label>
          )}
        </div>

        <button type="button" className="button-quiet mark-button" aria-pressed={marked} onClick={toggleMark}>
          {marked ? "Marked for Review" : "Mark for Review"}
        </button>

        <div className="exam-nav">
          <button type="button" className="button-quiet" disabled={currentIndex === 0} onClick={() => goTo(currentIndex - 1)}>
            Previous
          </button>
          <button type="button" className="button-quiet" disabled={answer === undefined} onClick={() => setAnswer(undefined)}>
            Clear Response
          </button>
          {last ? (
            <button type="button" className="button-primary" onClick={onSubmit}>
              Submit
            </button>
          ) : (
            <button type="button" className="button-primary" onClick={() => goTo(currentIndex + 1)}>
              Save &amp; Next
            </button>
          )}
        </div>
      </section>

      <aside className="panel palette-side">
        <QuestionPalette attempt={attempt} onJump={goTo} />
      </aside>

      <Dialog
        open={paletteOpen}
        title="Question Palette"
        onClose={onPaletteClose}
        actions={
          <button type="button" className="button-primary" onClick={onPaletteClose}>
            Close
          </button>
        }
      >
        <QuestionPalette
          attempt={attempt}
          onJump={(index) => {
            goTo(index);
            onPaletteClose();
          }}
        />
      </Dialog>
    </div>
  );
}

function QuestionPalette({ attempt, onJump }: { attempt: Attempt; onJump: (index: number) => void }) {
  const answered = attempt.paper.questions.filter((q) => isAnswered(attempt, q)).length;
  return (
    <nav className="palette" aria-label="Question Palette">
      <p className="palette-count">
        {answered} of {attempt.paper.questions.length} answered
      </p>
      {sectionsOf(attempt.paper).map(({ section, questions }) => (
        <div key={section} className="palette-section">
          <h3 className="palette-heading">{section}</h3>
          <div className="palette-grid">
            {questions.map(({ question, index }) => {
              const states = [
                isAnswered(attempt, question) ? "answered" : "not answered",
                ...(attempt.markedForReview.includes(question.id) ? ["marked for review"] : []),
              ];
              return (
                <button
                  key={question.id}
                  type="button"
                  className="palette-button"
                  data-answered={isAnswered(attempt, question)}
                  data-marked={attempt.markedForReview.includes(question.id)}
                  aria-current={index === attempt.currentIndex ? "step" : undefined}
                  aria-label={`Question ${index + 1}, ${states.join(", ")}`}
                  onClick={() => onJump(index)}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="palette-key">
        <span className="key key-answered" aria-hidden="true" /> Answered
        <span className="key key-marked" aria-hidden="true" /> Marked for Review
      </p>
    </nav>
  );
}
