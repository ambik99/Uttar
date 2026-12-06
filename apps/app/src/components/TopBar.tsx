import { AppTabs, type AppTab } from "./AppTabs.tsx";

// The top bar: the उ icon and name, the tabs (moved to the bottom of the
// screen on phones by the stylesheet), the theme toggle, Get the App and
// About. During an Attempt the tabs, Get the App and About give way to the
// Timer, the Question Palette button, Exit and Submit. The bar itself stays,
// so the theme toggle that theme.js set up is never re-created, and nor is
// Get the App, which get-app.js sets up once (and hides once Uttar is
// installed); during an Attempt the stylesheet hides it.

export interface ExamControls {
  timer: string;
  timeAllowed: string;
  onPalette: () => void;
  onExit: () => void;
  onSubmit: () => void;
}

interface Props {
  tab: AppTab;
  onTab: (tab: AppTab) => void;
  onAbout: () => void;
  exam: ExamControls | null;
}

export function TopBar({ tab, onTab, onAbout, exam }: Props) {
  return (
    <header className="top-bar" data-exam={exam ? "" : undefined}>
      <div className="top-bar-inner">
        <h1 className="brand">
          <img className="brand-icon" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="28" height="28" />
          <span className="brand-name">Uttar</span>
        </h1>
        {exam ? (
          <p className="timer" aria-label={`Time taken ${exam.timer}`}>
            <span className="timer-value">{exam.timer}</span>
            <span className="timer-allowed"> of {exam.timeAllowed}</span>
          </p>
        ) : (
          <AppTabs tab={tab} onTab={onTab} />
        )}
        <div className="top-bar-actions">
          {/* theme.js turns this into the light and dark theme toggle. It is
              set up once, so it must stay in the first render, empty. */}
          <button type="button" data-theme-toggle></button>
          {/* get-app.js gives this its behaviour, so it too stays in every render. */}
          <button type="button" className="top-button get-app-button" data-get-app>
            Get the App
          </button>
          {exam ? (
            <>
              <button type="button" className="top-button palette-toggle" onClick={exam.onPalette}>
                Palette
              </button>
              <button type="button" className="top-button" onClick={exam.onExit}>
                Exit
              </button>
              <button type="button" className="button-quiet top-submit" onClick={exam.onSubmit}>
                Submit
              </button>
            </>
          ) : (
            <button type="button" className="top-button" onClick={onAbout}>
              About
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
