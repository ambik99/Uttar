// Reads a Diagram's SVG for tests (needs the jsdom environment): its labels,
// where they are, their rough boxes, and its parts.

import { expect } from "vitest";
import { CHAR, FONT } from "../svgParts.ts";

export function drawn(markup: string) {
  const svg = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
  const textNodes = [...svg.querySelectorAll("text")];
  const text = (content: string) => {
    const found = textNodes.find((t) => t.textContent === content);
    if (!found) throw new Error(`No text "${content}" in the drawing: ${textNodes.map((t) => t.textContent).join(", ")}`);
    return { x: Number(found.getAttribute("x")), y: Number(found.getAttribute("y")) };
  };
  const [left, top, width, height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  /** Each label's rough box, from its anchor, length and the font size. */
  const boxes = textNodes.map((t) => {
    const x = Number(t.getAttribute("x"));
    const w = t.textContent!.length * CHAR;
    const anchor = t.getAttribute("text-anchor") ?? "start";
    const left = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
    const bottom = Number(t.getAttribute("y")) + 3;
    return { label: t.textContent!, left, right: left + w, top: bottom - FONT, bottom };
  });
  const parts = (name: string) => [...svg.querySelectorAll(`[data-part="${name}"]`)];
  return { markup, svg, texts: textNodes.map((t) => t.textContent), text, parts, left: left!, top: top!, width: width!, height: height!, boxes };
}

/** Every label inside the viewBox and clear of every other, and no undefined numbers. */
export function expectTidyLabels(markup: string) {
  const { boxes, left, top, width, height } = drawn(markup);
  expect(markup).not.toMatch(/NaN|Infinity/);
  for (const box of boxes) {
    expect(box.left, box.label).toBeGreaterThanOrEqual(left);
    expect(box.right, box.label).toBeLessThanOrEqual(left + width);
    expect(box.top, box.label).toBeGreaterThanOrEqual(top);
    expect(box.bottom, box.label).toBeLessThanOrEqual(top + height);
  }
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) {
      const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      expect(overlap, `${a.label} and ${b.label}`).toBe(false);
    }
  }
}
