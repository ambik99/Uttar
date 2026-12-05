import { useState } from "react";
import { subjects } from "@uttar/content";
import { AboutDialog } from "./components/AboutDialog.tsx";
import { TopBar } from "./components/TopBar.tsx";
import type { Section } from "./components/SectionTabs.tsx";

// The app shell: the top bar with the Practice, Notes and Results tabs (a
// bottom tab bar on phones), and one panel per tab. The panels are
// placeholders until their tickets fill them in.
export function App() {
  const [section, setSection] = useState<Section>("practice");
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <>
      <TopBar section={section} onSection={setSection} onAbout={() => setAboutOpen(true)} />
      <main className="app-main">
        <section
          id="panel-practice"
          className="panel"
          role="tabpanel"
          aria-labelledby="tab-practice"
          hidden={section !== "practice"}
        >
          <h2 className="panel-title">Practice</h2>
          <p>Practice Papers for {subjects.length} CBSE Subjects are coming soon.</p>
        </section>
        <section
          id="panel-notes"
          className="panel"
          role="tabpanel"
          aria-labelledby="tab-notes"
          hidden={section !== "notes"}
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
        <section
          id="panel-results"
          className="panel"
          role="tabpanel"
          aria-labelledby="tab-results"
          hidden={section !== "results"}
        >
          <h2 className="panel-title">Results</h2>
          <p>Your Results will be listed here once you submit a Practice Paper. They stay on this device.</p>
        </section>
      </main>
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </>
  );
}
