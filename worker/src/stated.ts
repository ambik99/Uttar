// Diagrams show only what the Question states (docs/adr/0005). In the
// ray-diagram trial (#28) the model wrote the answer into its Diagram Spec, so
// a Diagram gives the model's true values for drawing and checking, and a
// value is labelled with its number only if the Question's own words state it.

/** The lengths and angles a Question states, as numbers: "10√3 m" is 17.32, "30°" an angle. */
export function statedValues(text: string): { lengths: number[]; angles: number[] } {
  // A hint such as "(use √3 = 1.73)" or "taking π = 22/7" states nothing about the Diagram.
  let rest = text.replace(/√\s*\d+\s*=\s*\d+(?:\.\d+)?/g, " ").replace(/π\s*=\s*[\d./]+/g, " ");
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

const same = (a: number, b: number) => Math.abs(Math.abs(a) - Math.abs(b)) <= 0.01 * Math.abs(b) + 0.01;

/**
 * Each value's label once checked against the Question: a number the Question
 * doesn't state becomes "?" (a right angle, "none", as its square shows it).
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
  return values.map((v) => {
    if (v.show !== "value" || v.value === null || says(v)) return v.show;
    return v.angle && same(v.value, 90) ? "none" : "?";
  });
}
