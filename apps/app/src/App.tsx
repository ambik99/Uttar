import { useState, type ReactNode } from "react";
import { subjects } from "@uttar/content";
import { AboutDialog } from "./components/AboutDialog.tsx";
import { panelId, tabId, type AppTab } from "./components/AppTabs.tsx";
import { TopBar } from "./components/TopBar.tsx";

// The app shell: the top bar with the Practice, Notes and Results tabs (a
// bottom tab bar on phones), and one panel per tab. The panels are
// placeholders until their tickets fill them in.

const PANELS: Record<AppTab, { title: string; body: ReactNode }> = {
  practice: {
    title: "Practice",
    body: <p>Practice Papers for {subjects.length} CBSE Subjects are coming soon.</p>,
  },
  notes: {
    title: "Notes",
    body: (
      <>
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
      </>
    ),
  },
  results: {
    title: "Results",
    body: <p>Your Results will be listed here once you submit a Practice Paper. They stay on this device.</p>,
  },
};

export function App() {
  const [tab, setTab] = useState<AppTab>("practice");
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <>
      <TopBar tab={tab} onTab={setTab} onAbout={() => setAboutOpen(true)} />
      <main className="app-main">
        {(Object.keys(PANELS) as AppTab[]).map((id) => (
          <section
            key={id}
            id={panelId(id)}
            className="panel"
            role="tabpanel"
            aria-labelledby={tabId(id)}
            hidden={tab !== id}
          >
            <h2 className="panel-title">{PANELS[id].title}</h2>
            {PANELS[id].body}
          </section>
        ))}
      </main>
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </>
  );
}
