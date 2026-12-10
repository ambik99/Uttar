// Draws a circuit Diagram Spec as SVG (CONTEXT.md: Diagram, docs/adr/0005), in
// the style of NCERT Class 10 Science Chapter 11: the resistors along the top
// wire (series blocks left to right, parallel branches one above the other) and
// the battery, plug key and ammeter along the bottom wire. Every word in the
// drawing is written here from the Diagram Spec's numbers and checked names, so
// the markup is safe to put into the page. Lines and text use currentColor, so
// the drawing follows the light and dark themes.

import type { CircuitSpec } from "./diagrams.ts";

const CELL = 70; // one resistor with its leads
const ZIGZAG = 40;
const BRANCH_GAP = 64; // between parallel branches
const BUS = 20; // wire before and after parallel branches
const MARGIN = 30;
const LANE = 52; // room for the voltmeter above or below its resistor
const PART_GAP = 70; // between the battery, key and ammeter

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";
/** "R12" → "R₁₂" */
const resistorLabel = (name: string) => name.replace(/\d/g, (d) => SUBSCRIPT[Number(d)]!);
const number = (value: number) => String(Math.round(value * 100) / 100);

interface Placed {
  name: string;
  x: number; // centre
  y: number;
  /** The branch's place in its block: the voltmeter goes above the first and below the others. */
  branch: number;
}

/** The SVG markup for a circuit. */
export function drawCircuit(spec: CircuitSpec): string {
  const ohms = new Map(spec.resistors.map((r) => [r.name, r.ohms]));
  const voltmeterBranch = spec.blocks
    .flatMap((block) => block.branches.map((branch, i) => ({ branch, i })))
    .find(({ branch }) => spec.voltmeterAcross !== null && branch.includes(spec.voltmeterAcross))?.i;
  const above = voltmeterBranch === 0;
  const below = voltmeterBranch !== undefined && voltmeterBranch > 0;

  const top = MARGIN + 20 + (above ? LANE : 0);
  const lines: string[] = [];
  const parts: string[] = [];
  const texts: string[] = [];
  /** A straight wire. */
  const wire = (x1: number, y1: number, x2: number, y2: number) => {
    if (x1 !== x2 || y1 !== y2) lines.push(`M${x1} ${y1}L${x2} ${y2}`);
  };
  const text = (x: number, y: number, content: string) =>
    texts.push(`<text x="${x}" y="${y}" text-anchor="middle">${content}</text>`);

  // The network along the top wire.
  const placed: Placed[] = [];
  let x = MARGIN;
  let lowest = top;
  for (const block of spec.blocks) {
    const parallel = block.branches.length > 1;
    const pad = parallel ? BUS : 0;
    const width = pad * 2 + Math.max(...block.branches.map((b) => b.length)) * CELL;
    block.branches.forEach((branch, i) => {
      const y = top + i * BRANCH_GAP;
      lowest = Math.max(lowest, y);
      let at = x + pad;
      if (pad) wire(x, y, at, y);
      for (const name of branch) {
        placed.push({ name, x: at + CELL / 2, y, branch: i });
        at += CELL;
      }
      wire(at, y, x + width, y);
    });
    if (parallel) {
      wire(x, top, x, lowest);
      wire(x + width, top, x + width, top + (block.branches.length - 1) * BRANCH_GAP);
    }
    x += width;
  }
  const networkEnd = x;

  for (const r of placed) {
    const left = r.x - ZIGZAG / 2;
    wire(r.x - CELL / 2, r.y, left, r.y);
    wire(r.x + ZIGZAG / 2, r.y, r.x + CELL / 2, r.y);
    const peaks = [0, 1, 2, 3, 4, 5].map((k) => `${left + (k + 0.5) * (ZIGZAG / 6)} ${r.y + (k % 2 ? 7 : -7)}`);
    parts.push(`<polyline points="${left} ${r.y} ${peaks.join(" ")} ${left + ZIGZAG} ${r.y}"/>`);
    text(r.x, r.y - 14, resistorLabel(r.name));
    const value = ohms.get(r.name);
    text(r.x, r.y + 24, value === null || value === undefined ? "?" : `${number(value)} Ω`);
  }

  // The voltmeter, on leads from both ends of its resistor.
  const across = placed.find((r) => r.name === spec.voltmeterAcross);
  if (across) {
    const vy = across.branch === 0 ? across.y - LANE : across.y + LANE;
    const l = across.x - CELL / 2;
    const r = across.x + CELL / 2;
    lines.push(`M${l} ${across.y}V${vy}H${across.x - 13}`, `M${across.x + 13} ${vy}H${r}V${across.y}`);
    parts.push(`<circle cx="${across.x}" cy="${vy}" r="13"/>`);
    text(across.x, vy + 5, "V");
  }

  // The bottom wire: battery, plug key, ammeter.
  const bottomParts = ["battery", ...(spec.key ? ["key"] : []), ...(spec.ammeter ? ["ammeter"] : [])];
  const right = Math.max(networkEnd, MARGIN + (bottomParts.length + 1) * PART_GAP);
  if (right > networkEnd) wire(networkEnd, top, right, top);
  const bottom = lowest + 56 + (below ? LANE : 0);
  wire(MARGIN, top, MARGIN, bottom);
  wire(right, top, right, bottom);
  const step = (right - MARGIN) / (bottomParts.length + 1);
  let from = MARGIN;
  bottomParts.forEach((part, i) => {
    const cx = MARGIN + step * (i + 1);
    const half = part === "battery" ? 6 : part === "key" ? 10 : 13;
    wire(from, bottom, cx - half, bottom);
    from = cx + half;
    if (part === "battery") {
      // The long plate is the positive terminal.
      parts.push(`<path d="M${cx - 6} ${bottom - 16}V${bottom + 16}M${cx + 6} ${bottom - 8}V${bottom + 8}" stroke-width="3"/>`);
      text(cx, bottom + 34, spec.batteryVolts === null ? "?" : `${number(spec.batteryVolts)} V`);
    } else if (part === "key") {
      parts.push(`<circle cx="${cx}" cy="${bottom}" r="10"/><circle cx="${cx}" cy="${bottom}" r="2.5" fill="currentColor"/>`);
      text(cx, bottom - 16, "K");
    } else {
      parts.push(`<circle cx="${cx}" cy="${bottom}" r="13"/>`);
      text(cx, bottom + 5, "A");
    }
  });
  wire(from, bottom, right, bottom);

  const width = right + MARGIN;
  const height = bottom + 34 + 20;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-size="14">`,
    `<path d="${lines.join("")}"/>`,
    ...parts,
    `<g fill="currentColor" stroke="none">${texts.join("")}</g>`,
    "</svg>",
  ].join("");
}

const list = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** What the drawing shows, in words, for screen readers. */
export function describeCircuit(spec: CircuitSpec): string {
  const ohms = new Map(spec.resistors.map((r) => [r.name, r.ohms]));
  const resistor = (name: string) => {
    const value = ohms.get(name);
    return `${resistorLabel(name)} (${value === null || value === undefined ? "unknown" : `${number(value)} Ω`})`;
  };
  const supply = [
    spec.batteryVolts === null ? "a battery (unknown voltage)" : `a ${number(spec.batteryVolts)} V battery`,
    ...(spec.key ? ["a plug key"] : []),
    ...(spec.ammeter ? ["an ammeter"] : []),
  ];
  const blocks = spec.blocks.map((block) => {
    if (block.branches.length === 1) return list(block.branches[0]!.map(resistor));
    const branches = block.branches.map((b) => (b.length === 1 ? resistor(b[0]!) : `${list(b.map(resistor))} in series`));
    return `${list(branches)} in parallel`;
  });
  const voltmeter = spec.voltmeterAcross ? `; a voltmeter across ${resistorLabel(spec.voltmeterAcross)}` : "";
  return `Circuit diagram: ${list(supply)} in series with ${blocks.join(", then ")}${voltmeter}.`;
}
