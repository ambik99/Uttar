// Small display helpers shared by the Exam Screen, Scorecard and Results.

import type { Language, Subject } from "@uttar/content";

/** Seconds as mm:ss, or h:mm:ss past an hour. */
export function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function duration(minutes: number): string {
  if (minutes % 60 === 0) return minutes === 60 ? "1 hour" : `${minutes / 60} hours`;
  return `${minutes} minutes`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

/** The lang attribute for a Language Subject's own script, so the right font and line height apply. */
export function langOf(subject: Subject): string | undefined {
  return langFor(subject.language ?? "english");
}

/** The lang attribute for text written in a language; none for English, the page's own. */
export function langFor(language: Language): string | undefined {
  return { hindi: "hi", sanskrit: "sa", bengali: "bn", english: undefined }[language];
}

/** The letters beside a Question's four options. */
export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Topic Links (CONTEXT.md): web searches, not endorsed pages. */
export function topicLinks(subject: Subject, topic: string): { name: string; url: string }[] {
  const google = (site: string) =>
    `https://www.google.com/search?q=${encodeURIComponent(`site:${site} ${subject.name} ${topic}`)}`;
  return [
    { name: "Search NCERT", url: google("ncert.nic.in") },
    { name: "Search DIKSHA", url: google("diksha.gov.in") },
    {
      name: "Search Khan Academy",
      url: `https://www.khanacademy.org/search?page_search_query=${encodeURIComponent(
        `CBSE Class ${subject.schoolClass} ${subject.name} ${topic}`,
      )}`,
    },
  ];
}
