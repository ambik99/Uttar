import { SectionTabs, type Section } from "./SectionTabs.tsx";

// The top bar: the उ icon and name, the section tabs (moved to the bottom of
// the screen on phones by the stylesheet), the theme toggle and About.

interface Props {
  section: Section;
  onSection: (section: Section) => void;
  onAbout: () => void;
}

export function TopBar({ section, onSection, onAbout }: Props) {
  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <h1 className="brand">
          <img className="brand-icon" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="28" height="28" />
          Uttar
        </h1>
        <SectionTabs section={section} onSection={onSection} />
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
