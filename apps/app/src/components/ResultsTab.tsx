import { useState } from "react";
import type { Friend, Result } from "../practice/deviceData.ts";
import { FRIEND_CODE_EXAMPLE, codeNameFor, parseFriendCode, subjectByCode, subjectOf } from "../practice/friendCode.ts";
import { clock, dateTime } from "../practice/format.ts";
import { scoreOf } from "../practice/scoring.ts";
import { ConfirmDialog } from "./Dialog.tsx";

// Results (CONTEXT.md): every submitted Attempt on this device, newest first,
// and Compare, where friends' Friend Codes sit beside the Student's latest
// score.

interface Props {
  results: Result[];
  friends: Friend[];
  studentName: string;
  onOpen: (id: string) => void;
  onShare: (result: Result) => void;
  onDelete: (id: string) => void;
  onStudentName: (name: string) => void;
  onAddFriend: (friend: Friend) => void;
  onRemoveFriend: (id: string) => void;
  onStartPractice: () => void;
}

export function ResultsTab(props: Props) {
  const { results, friends } = props;
  const [deleting, setDeleting] = useState<Result | null>(null);
  const [removing, setRemoving] = useState<Friend | null>(null);

  return (
    <div className="results">
      <section className="panel" aria-labelledby="results-title">
        <h2 id="results-title" className="panel-title">
          Results
        </h2>
        {results.length === 0 ? (
          <div className="empty-state">
            <p>No Results yet. Submit a Practice Paper and its Scorecard is kept here, on this device.</p>
            <button type="button" className="button-primary" onClick={props.onStartPractice}>
              Start a Practice Paper
            </button>
          </div>
        ) : (
          <ul className="result-list">
            {results.map((result) => {
              const subject = subjectOf(result);
              const score = scoreOf(result);
              return (
                <li key={result.id} className="result-row">
                  <div>
                    <p className="result-name">
                      Class {subject.schoolClass} • {subject.name} ({subject.code})
                    </p>
                    <p className="muted">
                      {dateTime(result.submittedAt)} • Score {score.score} / {score.maximum} • Accuracy{" "}
                      {score.accuracy === null ? "—" : `${score.accuracy}%`} • {clock(result.secondsElapsed)}
                    </p>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="button-quiet" onClick={() => props.onOpen(result.id)}>
                      Open Scorecard
                    </button>
                    <button type="button" className="button-quiet" onClick={() => props.onShare(result)}>
                      Share
                    </button>
                    <button type="button" className="button-quiet" onClick={() => setDeleting(result)}>
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Compare {...props} onRemove={setRemoving} />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this Result?"
        message={deleting && <p>Its Scorecard and answers will be removed from this device.</p>}
        confirmLabel="Delete Result"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) props.onDelete(deleting.id);
          setDeleting(null);
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Remove this friend?"
        message={removing && <p>{removing.name}'s score will be removed from Compare.</p>}
        confirmLabel="Remove"
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) props.onRemoveFriend(removing.id);
          setRemoving(null);
        }}
      />
    </div>
  );
}

function Compare(props: Props & { onRemove: (friend: Friend) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const latest = props.results[0];

  const add = () => {
    const parsed = parseFriendCode(code);
    if (!parsed.ok) {
      setError(code.trim() ? parsed.message : `Paste a friend's Friend Code, like ${FRIEND_CODE_EXAMPLE}.`);
      return;
    }
    const { name, schoolClass, subjectCode, score, maximum } = parsed.friend;
    props.onAddFriend({
      version: 1,
      id: `friend-${Date.now()}`,
      name,
      schoolClass,
      subjectCode,
      score,
      maximum,
      addedAt: new Date().toISOString(),
    });
    setCode("");
    setError("");
  };

  const rows = [
    ...(latest
      ? [
          {
            id: "you",
            name: `You (${codeNameFor(props.studentName)})`,
            subject: subjectOf(latest),
            score: scoreOf(latest).score,
            maximum: scoreOf(latest).maximum,
            friend: null,
          },
        ]
      : []),
    ...props.friends.map((friend) => ({
      id: friend.id,
      name: friend.name,
      subject: subjectByCode(friend.schoolClass, friend.subjectCode) ?? {
        schoolClass: friend.schoolClass,
        name: `CBSE code ${friend.subjectCode}`,
      },
      score: friend.score,
      maximum: friend.maximum,
      friend,
    })),
  ];

  return (
    <section className="panel" aria-labelledby="compare-title">
      <h2 id="compare-title" className="panel-title">
        Compare with friends
      </h2>
      <label className="field">
        <span className="field-label">Your name for Friend Codes</span>
        <input
          className="input"
          value={props.studentName}
          maxLength={40}
          autoComplete="given-name"
          onChange={(e) => props.onStudentName(e.target.value)}
        />
        <span className="hint">Its first 6 letters go in your Friend Code: {codeNameFor(props.studentName)}</span>
      </label>
      <div className="field">
        <label className="field-label" htmlFor="friend-code">
          Friend Code
        </label>
        <div className="input-row">
          <input
            id="friend-code"
            className="input"
            value={code}
            placeholder={FRIEND_CODE_EXAMPLE}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "friend-code-error" : undefined}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <button type="button" className="button-primary" onClick={add}>
            Add Friend Score
          </button>
        </div>
        {error && (
          <p id="friend-code-error" className="error">
            {error}
          </p>
        )}
      </div>
      {rows.length > 0 && (
        <ul className="compare-list" aria-label="Scores">
          {rows.map((row) => {
            const percent = Math.round((row.score / row.maximum) * 100);
            return (
              <li key={row.id} className="compare-row">
                <div className="compare-head">
                  <span className="result-name">{row.name}</span>
                  <span>
                    {row.score} / {row.maximum} ({percent}%)
                  </span>
                </div>
                <p className="muted">
                  Class {row.subject.schoolClass} • {row.subject.name}
                </p>
                <div className="bar" aria-hidden="true">
                  <span style={{ width: `${percent}%` }} />
                </div>
                {row.friend && (
                  <button type="button" className="button-quiet" onClick={() => props.onRemove(row.friend)}>
                    Remove {row.friend.name}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
