// Draws a circuit Diagram Spec as SVG (CONTEXT.md: Diagram, docs/adr/0005), in
// the style of NCERT Class 10 Science Chapter 11: the resistors along the top
// wire (series blocks left to right, parallel branches one above the other) and
// the battery, plug key and ammeter along the bottom wire. Every word in the
// drawing is written here from the Diagram Spec's numbers and checked names, so
// the markup is safe to put into the page. Lines and text use currentColor, so
// the drawing follows the light and dark themes.

import type { CircuitSpec } from "./diagrams.ts";

// Layout, in SVG units. A circuit is at most 4 resistors wide (CircuitSpec), so
// it is at most about 400 units wide and stays readable on a 360 px phone.
const MARGIN = 30;
const TOP_ROOM = 20; // above the top wire, for the first resistor's label
const CELL = 70; // one resistor with its leads
const ZIGZAG = 40;
const ZIGZAG_HEIGHT = 7;
const BRANCH_GAP = 64; // between parallel branches
const BUS = 20; // wire before and after parallel branches
const LANE = 52; // room for the voltmeter above or below its resistor
const LABEL_ABOVE = 14; // a resistor's name above its wire
const LABEL_BELOW = 24; // its value below
const BOTTOM_GAP = 56; // from the lowest branch to the bottom wire
const PART_GAP = 70; // between the battery, key and ammeter
const METER_RADIUS = 13;
const KEY_RADIUS = 10;
const PLATE = { long: 16, short: 8, gap: 6 }; // the battery's plates, half-heights and half the gap
const BOTTOM_ROOM = 54; // below the bottom wire, for the battery's voltage
const TEXT_MIDDLE = 5; // lowers a letter to the middle of its meter

const SUBSCRIPT = "₀₁₂₃₄₅₆₇₈₉";
/** "R12" → "R₁₂" */
const resistorLabel = (name: string) => name.replace(/\d/g, (d) => SUBSCRIPT[Number(d)]!);
const formatNumber = (value: number) => String(Math.round(value * 100) / 100);

/** A resistor's value as drawn ("4 Ω") or described ("4 Ω"); `unknown` when the Student must find it. */
function resistorValue(spec: CircuitSpec, name: string, unknown: string): string {
  const ohms = spec.resistors.find((r) => r.name === name)?.ohms ?? null;
  return ohms === null ? unknown : `${formatNumber(ohms)} Ω`;
}

interface PlacedResistor {
  name: string;
  x: number; // centre
  y: number;
  /** Its branch's place in its block: the voltmeter goes above the first branch and below the others. */
  branch: number;
}

/** The SVG markup for a circuit. */
export function drawCircuit(spec: CircuitSpec): string {
  const voltmeterBranch = spec.blocks
    .flatMap((block) => block.branches.map((branch, i) => ({ branch, i })))
    .find(({ branch }) => spec.voltmeterAcross !== null && branch.includes(spec.voltmeterAcross))?.i;

  const top = MARGIN + TOP_ROOM + (voltmeterBranch === 0 ? LANE : 0);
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
  const placed: PlacedResistor[] = [];
  let x = MARGIN;
  let lowest = top;
  for (const block of spec.blocks) {
    const parallel = block.branches.length > 1;
    const pad = parallel ? BUS : 0;
    const width = pad * 2 + Math.max(...block.branches.map((b) => b.length)) * CELL;
    // A voltmeter below a branch pushes the branches under it down by a lane.
    const hasVoltmeterBelow = (i: number) => i > 0 && spec.voltmeterAcross !== null && block.branches[i]!.includes(spec.voltmeterAcross);
    let y = top;
    block.branches.forEach((branch, i) => {
      let at = x + pad;
      if (pad) wire(x, y, at, y);
      for (const name of branch) {
        placed.push({ name, x: at + CELL / 2, y, branch: i });
        at += CELL;
      }
      wire(at, y, x + width, y);
      lowest = Math.max(lowest, y + (hasVoltmeterBelow(i) ? LANE : 0));
      if (i < block.branches.length - 1) y += BRANCH_GAP + (hasVoltmeterBelow(i) ? LANE : 0);
    });
    if (parallel) {
      wire(x, top, x, y);
      wire(x + width, top, x + width, y);
    }
    x += width;
  }
  const networkEnd = x;

  for (const resistor of placed) {
    const left = resistor.x - ZIGZAG / 2;
    wire(resistor.x - CELL / 2, resistor.y, left, resistor.y);
    wire(resistor.x + ZIGZAG / 2, resistor.y, resistor.x + CELL / 2, resistor.y);
    const peaks = [0, 1, 2, 3, 4, 5].map(
      (k) => `${left + (k + 0.5) * (ZIGZAG / 6)} ${resistor.y + (k % 2 ? ZIGZAG_HEIGHT : -ZIGZAG_HEIGHT)}`,
    );
    parts.push(`<polyline points="${left} ${resistor.y} ${peaks.join(" ")} ${left + ZIGZAG} ${resistor.y}"/>`);
    text(resistor.x, resistor.y - LABEL_ABOVE, resistorLabel(resistor.name));
    text(resistor.x, resistor.y + LABEL_BELOW, resistorValue(spec, resistor.name, "?"));
  }

  // The voltmeter, on leads from both ends of its resistor.
  const across = placed.find((resistor) => resistor.name === spec.voltmeterAcross);
  if (across) {
    const vy = across.branch === 0 ? across.y - LANE : across.y + LANE;
    const leftEnd = across.x - CELL / 2;
    const rightEnd = across.x + CELL / 2;
    lines.push(
      `M${leftEnd} ${across.y}V${vy}H${across.x - METER_RADIUS}`,
      `M${across.x + METER_RADIUS} ${vy}H${rightEnd}V${across.y}`,
    );
    parts.push(`<circle cx="${across.x}" cy="${vy}" r="${METER_RADIUS}"/>`);
    text(across.x, vy + TEXT_MIDDLE, "V");
  }

  // The bottom wire: battery, plug key, ammeter.
  const bottomParts = ["battery", ...(spec.key ? ["key"] : []), ...(spec.ammeter ? ["ammeter"] : [])];
  const right = Math.max(networkEnd, MARGIN + (bottomParts.length + 1) * PART_GAP);
  if (right > networkEnd) wire(networkEnd, top, right, top);
  const bottom = lowest + BOTTOM_GAP;
  wire(MARGIN, top, MARGIN, bottom);
  wire(right, top, right, bottom);
  const step = (right - MARGIN) / (bottomParts.length + 1);
  let from = MARGIN;
  bottomParts.forEach((part, i) => {
    const cx = MARGIN + step * (i + 1);
    const half = part === "battery" ? PLATE.gap : part === "key" ? KEY_RADIUS : METER_RADIUS;
    wire(from, bottom, cx - half, bottom);
    from = cx + half;
    if (part === "battery") {
      // The long plate is the positive terminal.
      parts.push(
        `<path d="M${cx - PLATE.gap} ${bottom - PLATE.long}V${bottom + PLATE.long}M${cx + PLATE.gap} ${bottom - PLATE.short}V${bottom + PLATE.short}" stroke-width="3"/>`,
      );
      text(cx, bottom + PLATE.long + 18, spec.batteryVolts === null ? "?" : `${formatNumber(spec.batteryVolts)} V`);
    } else if (part === "key") {
      parts.push(`<circle cx="${cx}" cy="${bottom}" r="${KEY_RADIUS}"/><circle cx="${cx}" cy="${bottom}" r="2.5" fill="currentColor"/>`);
      text(cx, bottom - KEY_RADIUS - 6, "K");
    } else {
      parts.push(`<circle cx="${cx}" cy="${bottom}" r="${METER_RADIUS}"/>`);
      text(cx, bottom + TEXT_MIDDLE, "A");
    }
  });
  wire(from, bottom, right, bottom);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${right + MARGIN} ${bottom + BOTTOM_ROOM}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-size="14">`,
    `<path d="${lines.join("")}"/>`,
    ...parts,
    `<g fill="currentColor" stroke="none">${texts.join("")}</g>`,
    "</svg>",
  ].join("");
}

/** "a", "a and b", "a, b and c" */
const joinWithAnd = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

/** What the drawing shows, in words, for screen readers. */
export function describeCircuit(spec: CircuitSpec): string {
  const resistor = (name: string) => `${resistorLabel(name)} (${resistorValue(spec, name, "unknown")})`;
  const supply = [
    spec.batteryVolts === null ? "a battery (unknown voltage)" : `a ${formatNumber(spec.batteryVolts)} V battery`,
    ...(spec.key ? ["a plug key"] : []),
    ...(spec.ammeter ? ["an ammeter"] : []),
  ];
  const blocks = spec.blocks.map((block) => {
    if (block.branches.length === 1) return joinWithAnd(block.branches[0]!.map(resistor));
    const branches = block.branches.map((b) => (b.length === 1 ? resistor(b[0]!) : `${joinWithAnd(b.map(resistor))} in series`));
    return `${joinWithAnd(branches)} in parallel`;
  });
  const voltmeter = spec.voltmeterAcross ? `; a voltmeter across ${resistorLabel(spec.voltmeterAcross)}` : "";
  return `Circuit diagram: ${joinWithAnd(supply)} in series with ${blocks.join(", then ")}${voltmeter}.`;
}
