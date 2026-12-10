// Diagrams show only what the Question states (docs/adr/0005). In the
// ray-diagram trial (#28) the model wrote the answer into its Diagram Spec, so
// a Diagram gives the model's true values for drawing and checking, and a
// value is labelled with its number only if the Question's own words state it.

/** The lengths and angles a Question states, as numbers: "10√3 m" is 17.32, "30°" an angle. */
export function statedValues(text: string): { lengths: number[]; angles: number[] } {
  // A hint such as "(use √3 = 1.73)" or "taking π = 22/7" states nothing about the Diagram.
  // "50 root 3", "50sqrt(3)" and "50\sqrt{3}" are how the model often writes 50√3.
  let rest = text.replace(/(?<![a-z])\\?(?:root|sqrt)\s*[({]?\s*(\d+)\s*[)}]?/gi, "√$1");
  rest = rest.replace(/√\s*\d+\s*=\s*\d+(?:\.\d+)?/g, " ").replace(/π\s*=\s*[\d./]+/g, " ");
  const angles: number[] = [];
  rest = rest.replace(/(\d+(?:\.\d+)?)\s*(?:°|º|degrees?\b)/gi, (_, n: string) => {
    angles.push(Number(n));
    return " ";
  });
  const lengths: number[] = [];
  rest = rest.replace(/(\d+(?:\.\d+)?)?\s*√\s*(\d+)/g, (_, n: string | undefined, root: string) => {
    lengths.push(Number(n ?? 1) * Math.sqrt(Number(root)));
    return " ";
  });
  for (const match of rest.matchAll(/\d+(?:\.\d+)?/g)) lengths.push(Number(match[0]));
  return { lengths, angles };
}

/** A value a Diagram may label: its true value, its label, whether it's an angle, and other numbers that state it (a power for a focal length). */
export interface Labelled {
  value: number | null;
  show: string;
  angle?: boolean;
  alternatives?: number[];
}

/** Text with "theta" written θ, every minus sign "-", and no spaces around + and -, so "x − 2" finds "x-2". */
const tidy = (text: string) =>
  text
    .replace(/\btheta\b/gi, "θ")
    .replace(/[−–]/g, "-")
    .replace(/\s*([+-])\s*/g, "$1");

const same = (a: number, b: number) => Math.abs(Math.abs(a) - Math.abs(b)) <= 0.01 * Math.abs(b) + 0.01;

/**
 * Each value's label once checked against the Question: a number the Question
 * doesn't state becomes "?" (a right angle, "none", as its square shows it),
 * and so does a name for an unknown ("x", "x + 2") the Question doesn't use.
 * A number stated once vouches for one value only, so with the height and the
 * distance equal at 45°, "10 m" stated once labels neither.
 */
export function labelsStated(question: string, values: Labelled[]): string[] {
  const stated = statedValues(question);
  const shown = values.filter((v) => v.show === "value" && v.value !== null);
  const says = (v: Labelled) => {
    const pool = v.angle ? stated.angles : stated.lengths;
    const numbers = [v.value!, ...(v.alternatives ?? [])];
    const matches = (n: number) => numbers.some((m) => same(n, m));
    const sharing = shown.filter((other) => Boolean(other.angle) === Boolean(v.angle) && [other.value!, ...(other.alternatives ?? [])].some(matches));
    return pool.filter(matches).length >= sharing.length;
  };
  const words = tidy(question);
  const names = (show: string) => {
    const at = words.indexOf(tidy(show));
    // "x" isn't named by "2x" or "exactly": the letters and digits on either side must end there.
    for (let from = at; from !== -1; from = words.indexOf(tidy(show), from + 1)) {
      const before = words[from - 1] ?? " ";
      const after = words[from + tidy(show).length] ?? " ";
      if (!/[\p{L}\d]/u.test(before) && !/[\p{L}\d]/u.test(after)) return true;
    }
    return false;
  };
  return values.map((v) => {
    if (v.show === "?" || v.show === "none") return v.show;
    if (v.show !== "value") return names(v.show) ? v.show : "?";
    if (v.value === null || says(v)) return v.show;
    return v.angle && same(v.value, 90) ? "none" : "?";
  });
}

/**
 * The points a Question names: single capital letters and segments such as
 * "AB". A lone "A" or "I" is skipped, as it is mostly a word.
 */
export function pointsNamed(text: string): Set<string> {
  const names = new Set<string>();
  for (const [token] of text.matchAll(/\b[A-Z]{1,3}\b/g)) {
    if (token === "A" || token === "I") continue;
    for (const letter of token) names.add(letter);
  }
  return names;
}
