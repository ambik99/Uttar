import { useEffect, useState } from "react";
import { isObjective, subjects, type PracticePaper } from "@uttar/content";
import { AboutDialog } from "./components/AboutDialog.tsx";
import { panelId, tabId, type AppTab } from "./components/AppTabs.tsx";
import { ConfirmDialog, Dialog } from "./components/Dialog.tsx";
import { ExamScreen, isAnswered } from "./components/ExamScreen.tsx";
import { PracticeTab } from "./components/PracticeTab.tsx";
import { ResultsTab } from "./components/ResultsTab.tsx";
import { Scorecard } from "./components/Scorecard.tsx";
import { Toast, useToast } from "./components/Toast.tsx";
import { TopBar } from "./components/TopBar.tsx";
import {
  deviceStorage,
  loadAttempt,
  loadFriends,
  loadResults,
  loadStudentName,
  saveAttempt,
  saveFriends,
  saveResults,
  saveStudentName,
  type Attempt,
  type Friend,
  type Result,
} from "./practice/deviceData.ts";
import { clock, duration, plural } from "./practice/format.ts";
import { friendCodeFor, subjectOf } from "./practice/friendCode.ts";
import { scoreOf, withSelfMark } from "./practice/scoring.ts";

// The app: the Practice, Notes and Results tabs, and the Exam Screen in place
// of the tabs while an Attempt is in progress. Everything the Student does is
// kept on the device (practice/deviceData.ts).

const storage = deviceStorage();

type ExamDialog = null | "palette" | "exit" | "discard" | "submit";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function App() {
  const [attempt, setAttempt] = useState<Attempt | null>(() => loadAttempt(storage));
  const [results, setResults] = useState<Result[]>(() => loadResults(storage));
  const [friends, setFriends] = useState<Friend[]>(() => loadFriends(storage));
  const [studentName, setStudentName] = useState(() => loadStudentName(storage));
  const [tab, setTab] = useState<AppTab>("practice");
  const [openResultId, setOpenResultId] = useState<string | null>(null);
  const [examDialog, setExamDialog] = useState<ExamDialog>(null);
  const [sharing, setSharing] = useState<Result | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const toast = useToast();

  useEffect(() => saveAttempt(storage, attempt), [attempt]);
  useEffect(() => saveResults(storage, results), [results]);
  useEffect(() => saveFriends(storage, friends), [friends]);
  useEffect(() => saveStudentName(storage, studentName), [studentName]);

  // The Timer counts up while the Exam Screen is open.
  const inExam = attempt !== null;
  useEffect(() => {
    if (!inExam) return;
    const timer = window.setInterval(
      () => setAttempt((a) => (a ? { ...a, secondsElapsed: a.secondsElapsed + 1 } : a)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [inExam]);

  const start = (paper: PracticePaper) => {
    setAttempt({
      version: 1,
      id: `attempt-${Date.now()}`,
      paper,
      startedAt: new Date().toISOString(),
      currentIndex: 0,
      answers: {},
      markedForReview: [],
      secondsElapsed: 0,
    });
    window.scrollTo(0, 0);
  };

  const submit = () => {
    if (!attempt) return;
    const result: Result = {
      version: 1,
      id: attempt.id.replace(/^attempt-/, "result-"),
      paper: attempt.paper,
      answers: attempt.answers,
      selfMarks: {},
      secondsElapsed: attempt.secondsElapsed,
      submittedAt: new Date().toISOString(),
    };
    setResults([result, ...results]);
    setAttempt(null);
    setExamDialog(null);
    setTab("results");
    setOpenResultId(result.id);
    window.scrollTo(0, 0);
  };

  const discard = () => {
    setAttempt(null);
    setExamDialog(null);
    setTab("practice");
    toast.show("Attempt discarded.");
  };

  const share = async (result: Result, name: string) => {
    const subject = subjectOf(result);
    const score = scoreOf(result);
    const code = friendCodeFor(result, name);
    const message = [
      "My Uttar Scorecard",
      `Class ${subject.schoolClass} • ${subject.name} (${subject.code})`,
      `Score ${score.score}/${score.maximum} • Accuracy ${score.accuracy === null ? "—" : `${score.accuracy}%`} • Time ${clock(result.secondsElapsed)}`,
      `Friend Code: ${code}`,
    ].join("\n");
    toast.show((await copy(message)) ? "Friend Code copied. Paste it to your friends." : `Copy your Friend Code: ${code}`);
  };

  const askToShare = (result: Result) => {
    if (studentName.trim()) void share(result, studentName);
    else setSharing(result);
  };

  const openResult = results.find((r) => r.id === openResultId) ?? null;
  const subject = attempt ? subjects.find((s) => s.id === attempt.paper.subjectId) : undefined;
  const unanswered = attempt ? attempt.paper.questions.filter((q) => !isAnswered(attempt, q)).length : 0;

  return (
    <>
      <TopBar
        tab={tab}
        onTab={(next) => {
          setTab(next);
          if (next === "results") setOpenResultId(null);
        }}
        onAbout={() => setAboutOpen(true)}
        exam={
          attempt
            ? {
                timer: clock(attempt.secondsElapsed),
                timeAllowed: subject ? duration(subject.durationMinutes) : "",
                onPalette: () => setExamDialog("palette"),
                onExit: () => setExamDialog("exit"),
                onSubmit: () => setExamDialog("submit"),
              }
            : null
        }
      />
      <main className="app-main" data-exam={attempt ? "" : undefined}>
        {attempt ? (
          <ExamScreen
            attempt={attempt}
            onChange={setAttempt}
            onSubmit={() => setExamDialog("submit")}
            paletteOpen={examDialog === "palette"}
            onPaletteClose={() => setExamDialog(null)}
          />
        ) : (
          <>
            <section id={panelId("practice")} role="tabpanel" aria-labelledby={tabId("practice")} hidden={tab !== "practice"}>
              <PracticeTab onStart={start} />
            </section>
            <section
              id={panelId("notes")}
              className="panel"
              role="tabpanel"
              aria-labelledby={tabId("notes")}
              hidden={tab !== "notes"}
            >
              <h2 className="panel-title">Notes</h2>
              <p>Checked Chapter Notes are coming soon.</p>
              <p>Notes for Language Subjects are written in their own language:</p>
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
            </section>
            <section id={panelId("results")} role="tabpanel" aria-labelledby={tabId("results")} hidden={tab !== "results"}>
              {openResult ? (
                <Scorecard
                  result={openResult}
                  studentName={studentName}
                  onSelfMark={(questionId, marks) =>
                    setResults(results.map((r) => (r.id === openResult.id ? withSelfMark(r, questionId, marks) : r)))
                  }
                  onShare={() => askToShare(openResult)}
                  onBack={() => setOpenResultId(null)}
                />
              ) : (
                <ResultsTab
                  results={results}
                  friends={friends}
                  studentName={studentName}
                  onOpen={setOpenResultId}
                  onShare={askToShare}
                  onDelete={(id) => {
                    setResults(results.filter((r) => r.id !== id));
                    toast.show("Result deleted.");
                  }}
                  onStudentName={setStudentName}
                  onAddFriend={(friend) => {
                    setFriends([friend, ...friends]);
                    toast.show(`Added ${friend.name}'s score (${friend.score} / ${friend.maximum}).`);
                  }}
                  onRemoveFriend={(id) => setFriends(friends.filter((f) => f.id !== id))}
                  onStartPractice={() => setTab("practice")}
                />
              )}
            </section>
          </>
        )}
      </main>

      <Dialog
        open={examDialog === "exit"}
        title="Leave this Attempt?"
        onClose={() => setExamDialog(null)}
        actions={
          <>
            <button type="button" className="button-quiet" onClick={() => setExamDialog("discard")}>
              Discard Attempt
            </button>
            <button type="button" className="button-quiet" onClick={() => setExamDialog("submit")}>
              Submit
            </button>
            <button type="button" className="button-primary" onClick={() => setExamDialog(null)}>
              Resume
            </button>
          </>
        }
      >
        <p>Your answers are kept on this device. Resume now, submit for your Scorecard, or discard this Attempt.</p>
      </Dialog>
      <ConfirmDialog
        open={examDialog === "discard"}
        title="Discard this Attempt?"
        message={<p>Your answers will be lost and nothing from this Attempt is kept.</p>}
        confirmLabel="Discard Attempt"
        cancelLabel="Keep Attempt"
        danger
        onCancel={() => setExamDialog(null)}
        onConfirm={discard}
      />
      <ConfirmDialog
        open={examDialog === "submit"}
        title="Submit your Attempt?"
        message={
          attempt && (
            <p>
              You have answered {attempt.paper.questions.length - unanswered} of {plural(attempt.paper.questions.length, "Question")}.
              {unanswered > 0 && ` ${plural(unanswered, "Question")} ${unanswered === 1 ? "is" : "are"} unanswered and will score 0.`}
              {attempt.paper.questions.some((q) => !isObjective(q)) && " You'll mark your written answers on the Scorecard."}
            </p>
          )
        }
        confirmLabel="Submit"
        cancelLabel="Keep answering"
        onCancel={() => setExamDialog(null)}
        onConfirm={submit}
      />
      <NameDialog
        result={sharing}
        initial={studentName}
        onCancel={() => setSharing(null)}
        onShare={(name) => {
          setStudentName(name);
          if (sharing) void share(sharing, name);
          setSharing(null);
        }}
      />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <Toast message={toast.message} />
    </>
  );
}

/** Asked the first time a Student shares: the name for their Friend Code. */
function NameDialog({
  result,
  initial,
  onCancel,
  onShare,
}: {
  result: Result | null;
  initial: string;
  onCancel: () => void;
  onShare: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <Dialog
      open={result !== null}
      title="Your name for Friend Codes"
      onClose={onCancel}
      actions={
        <>
          <button type="button" className="button-quiet" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="button-primary" onClick={() => onShare(name.trim())}>
            Copy Friend Code
          </button>
        </>
      }
    >
      <p>Friends see the first 6 letters of it in your Friend Code. It stays on this device otherwise.</p>
      <label className="field">
        <span className="field-label">Your name</span>
        <input className="input" value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
    </Dialog>
  );
}
