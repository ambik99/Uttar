import { useState } from "react";
import { isObjective, questionFormat, type ObjectiveQuestion, type Question, type WrittenQuestion } from "@uttar/content";
import type { Result } from "../practice/deviceData.ts";
import { friendCodeFor, subjectOf } from "../practice/friendCode.ts";
import { OPTION_LETTERS, clock, dateTime, langOf, plural, topicLinks } from "../practice/display.ts";
import { accuracyText, marksFor, scoreOf } from "../practice/scoring.ts";
import { QuestionDiagram } from "./QuestionDiagram.tsx";

// The Scorecard (CONTEXT.md) for one Result: score, Accuracy, time, the
// Friend Code, and every Question with its Marking Scheme. Written Questions
// are marked here by the Student (Self-Marking).

interface Props {
  result: Result;
  studentName: string;
  onSelfMark: (questionId: string, marks: number) => void;
  onShare: () => void;
  onBack: () => void;
}

/** Objective Questions answered wrongly or skipped. */
const needsReview = (result: Result, question: Question) =>
  isObjective(question) && result.answers[question.id] !== question.correctIndex;

export function Scorecard({ result, studentName, onSelfMark, onShare, onBack }: Props) {
  const [filter, setFilter] = useState<"all" | "review">("all");
  const subject = subjectOf(result);
  const score = scoreOf(result);
  const lang = langOf(subject);
  const shown = result.paper.questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => filter === "all" || needsReview(result, question));

  return (
    <div className="scorecard">
      <button type="button" className="back-button" onClick={onBack}>
        ← All Results
      </button>
      <section className="panel" aria-labelledby="scorecard-title">
        <h2 id="scorecard-title" className="panel-title">
          Scorecard
        </h2>
        <p className="scorecard-subject">
          Class {subject.schoolClass} • {subject.name} ({subject.code}) • Submitted {dateTime(result.submittedAt)}
        </p>
        <dl className="stats">
          <div>
            <dt>Score</dt>
            <dd>
              {score.score} / {score.maximum}
            </dd>
          </div>
          <div>
            <dt>Accuracy</dt>
            <dd>{accuracyText(score)}</dd>
          </div>
          <div>
            <dt>Time taken</dt>
            <dd>{clock(result.secondsElapsed)}</dd>
          </div>
        </dl>
        <div className="friend-code-row">
          <p>
            Friend Code: <code className="friend-code">{friendCodeFor(result, studentName)}</code>
          </p>
          <button type="button" className="button-primary" onClick={onShare}>
            Share Friend Code
          </button>
        </div>
        {result.paper.questions.some((q) => !isObjective(q)) && (
          <p className="note">Mark your written answers below against the Model Answer. Unmarked answers count as 0.</p>
        )}
      </section>

      <fieldset className="segmented">
        <legend className="visually-hidden">Show</legend>
        <label className="segment">
          <input type="radio" name="scorecard-filter" checked={filter === "all"} onChange={() => setFilter("all")} />
          <span>All Questions</span>
        </label>
        <label className="segment">
          <input type="radio" name="scorecard-filter" checked={filter === "review"} onChange={() => setFilter("review")} />
          <span>Needs review</span>
        </label>
      </fieldset>

      {shown.length === 0 && <p className="empty">Every objective Question is correct.</p>}
      <ol className="marking-list">
        {shown.map(({ question, index }) => (
          <li key={question.id}>
            <article className="panel marking" aria-labelledby={`marking-${question.id}`}>
              <h3 id={`marking-${question.id}`} className="marking-title">
                Question {index + 1}
              </h3>
              <p className="question-tags">
                <span>{question.section}</span>
                <span>{plural(question.marks, "mark")}</span>
                <span>{questionFormat(question.format).name}</span>
                <span>{question.topic}</span>
              </p>
              {question.format === "ar" && (
                <p className="muted">
                  A: <span lang={lang}>{question.assertion}</span> R: <span lang={lang}>{question.reason}</span>
                </p>
              )}
              {question.diagram && <QuestionDiagram diagram={question.diagram} />}
              <p lang={lang} className="question-text">
                {question.question}
              </p>
              {isObjective(question) ? (
                <ObjectiveMarking result={result} question={question} lang={lang} />
              ) : (
                <WrittenMarking result={result} question={question} onSelfMark={onSelfMark} index={index} lang={lang} />
              )}
              <p className="topic-links">
                <span className="field-label">Topic Links</span>
                {topicLinks(subject, question.topic).map((link) => (
                  <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer">
                    {link.name}
                  </a>
                ))}
              </p>
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ObjectiveMarking({ result, question, lang }: { result: Result; question: ObjectiveQuestion; lang: string | undefined }) {
  const chosen = result.answers[question.id];
  const status =
    typeof chosen !== "number" ? "Skipped (0 marks)" : chosen === question.correctIndex ? `Correct (${plural(question.marks, "mark")})` : "Incorrect (0 marks)";
  return (
    <>
      <p className="marking-status" data-status={typeof chosen !== "number" ? "skipped" : chosen === question.correctIndex ? "correct" : "incorrect"}>
        {status}
      </p>
      <ul className="marked-options">
        {question.options.map((option, i) => (
          <li key={i} data-correct={i === question.correctIndex} data-chosen={i === chosen}>
            <span className="option-letter" aria-hidden="true">
              {OPTION_LETTERS[i]}
            </span>
            <span>
              <span lang={lang}>{option}</span>
              {i === question.correctIndex && <strong> — correct answer</strong>}
              {i === chosen && i !== question.correctIndex && <strong> — your answer</strong>}
              {i === chosen && i === question.correctIndex && <strong> (your answer)</strong>}
            </span>
          </li>
        ))}
      </ul>
      <p className="explanation">
        <span className="field-label">Explanation</span> <span lang={lang}>{question.explanation}</span>
      </p>
    </>
  );
}

function WrittenMarking({
  result,
  question,
  onSelfMark,
  index,
  lang,
}: {
  result: Result;
  question: WrittenQuestion;
  onSelfMark: (questionId: string, marks: number) => void;
  index: number;
  lang: string | undefined;
}) {
  const answer = result.answers[question.id];
  const given = result.selfMarks[question.id];
  return (
    <>
      <div className="written-block">
        <p className="field-label">Your answer</p>
        {typeof answer === "string" && answer.trim() ? (
          <p lang={lang} className="pre-wrap">
            {answer}
          </p>
        ) : (
          <p>Not answered.</p>
        )}
      </div>
      <div className="written-block">
        <p className="field-label">Model Answer</p>
        <p lang={lang} className="pre-wrap">
          {question.modelAnswer}
        </p>
      </div>
      <div className="written-block">
        <p className="field-label">Value Points</p>
        <ul lang={lang} className="value-points">
          {question.valuePoints.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
      <fieldset className="self-marking">
        <legend className="field-label">
          Your marks for Question {index + 1} {given === undefined ? "(not marked yet)" : `(${marksFor(result, question)} of ${question.marks})`}
        </legend>
        <div className="mark-buttons">
          {Array.from({ length: question.marks + 1 }, (_, marks) => (
            <label key={marks} className="mark-choice">
              <input type="radio" name={`self-mark-${question.id}`} checked={given === marks} onChange={() => onSelfMark(question.id, marks)} />
              <span>{marks}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
