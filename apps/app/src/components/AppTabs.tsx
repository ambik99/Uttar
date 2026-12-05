import { useRef, type KeyboardEvent, type ReactNode } from "react";

// The Practice, Notes and Results tabs (not to be confused with a Practice
// Paper's Sections). One list for every screen size: on a
// desktop it sits in the top bar, on a phone the stylesheet pins it to the
// bottom of the screen as a tab bar.

export type AppTab = "practice" | "notes" | "results";

export const APP_TABS: { id: AppTab; label: string; icon: ReactNode }[] = [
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

// The ids that tie each tab to its panel.
export const tabId = (tab: AppTab) => `tab-${tab}`;
export const panelId = (tab: AppTab) => `panel-${tab}`;

interface Props {
  tab: AppTab;
  onTab: (tab: AppTab) => void;
}

export function AppTabs({ tab, onTab }: Props) {
  const list = useRef<HTMLDivElement>(null);

  // Arrow keys, Home and End move between the tabs, as in any tab list.
  const onKeyDown = (event: KeyboardEvent) => {
    const index = APP_TABS.findIndex((t) => t.id === tab);
    const last = APP_TABS.length - 1;
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = APP_TABS[(next + APP_TABS.length) % APP_TABS.length];
    if (!target) return;
    onTab(target.id);
    list.current?.querySelector<HTMLElement>(`#${tabId(target.id)}`)?.focus();
  };

  return (
    <div ref={list} className="app-tabs" role="tablist" aria-label="Main" onKeyDown={onKeyDown}>
      {APP_TABS.map(({ id, label, icon }) => (
        <button
          key={id}
          type="button"
          id={tabId(id)}
          className="app-tab"
          role="tab"
          aria-selected={tab === id}
          aria-controls={panelId(id)}
          tabIndex={tab === id ? 0 : -1}
          onClick={() => onTab(id)}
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
