import { useRef, type KeyboardEvent, type ReactNode } from "react";

// The Practice, Notes and Results tabs. One list for every screen size: on a
// desktop it sits in the top bar, on a phone the stylesheet pins it to the
// bottom of the screen as a tab bar.

export type Section = "practice" | "notes" | "results";

const SECTIONS: { id: Section; label: string; icon: ReactNode }[] = [
  {
    id: "practice",
    label: "Practice",
    icon: (
      <>
        <path d="M7 3h7l5 5v13H7z" />
        <path d="M14 3v5h5" />
        <path d="M10 13h6M10 17h4" />
      </>
    ),
  },
  {
    id: "notes",
    label: "Notes",
    icon: (
      <>
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
        <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" />
      </>
    ),
  },
  {
    id: "results",
    label: "Results",
    icon: (
      <>
        <path d="M4 20h16" />
        <path d="M7 16v-5M12 16V6M17 16v-8" />
      </>
    ),
  },
];

interface Props {
  section: Section;
  onSection: (section: Section) => void;
}

export function SectionTabs({ section, onSection }: Props) {
  const list = useRef<HTMLDivElement>(null);

  // Arrow keys, Home and End move between the tabs, as in any tab list.
  const onKeyDown = (event: KeyboardEvent) => {
    const index = SECTIONS.findIndex((s) => s.id === section);
    const last = SECTIONS.length - 1;
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = SECTIONS[(next + SECTIONS.length) % SECTIONS.length];
    if (!target) return;
    onSection(target.id);
    list.current?.querySelector<HTMLElement>(`#tab-${target.id}`)?.focus();
  };

  return (
    <div ref={list} className="section-tabs" role="tablist" aria-label="Sections" onKeyDown={onKeyDown}>
      {SECTIONS.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          id={`tab-${id}`}
          className="section-tab"
          role="tab"
          aria-selected={section === id}
          aria-controls={`panel-${id}`}
          tabIndex={section === id ? 0 : -1}
          onClick={() => onSection(id)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {icon}
          </svg>
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
