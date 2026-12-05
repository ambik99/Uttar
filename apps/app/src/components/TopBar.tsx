import { AppTabs, type AppTab } from "./AppTabs.tsx";

// The top bar: the उ icon and name, the tabs (moved to the bottom of the
// screen on phones by the stylesheet), the theme toggle and About.

interface Props {
  tab: AppTab;
  onTab: (tab: AppTab) => void;
  onAbout: () => void;
}

export function TopBar({ tab, onTab, onAbout }: Props) {
  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <h1 className="brand">
          <img className="brand-icon" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="28" height="28" />
          Uttar
        </h1>
        <AppTabs tab={tab} onTab={onTab} />
        <div className="top-bar-actions">
          {/* theme.js turns this into the light and dark theme toggle. It is
              set up once, so it must stay in the first render, empty. */}
          <button type="button" data-theme-toggle></button>
          <button type="button" className="about-button" onClick={onAbout}>
            About
          </button>
        </div>
      </div>
    </header>
  );
}
