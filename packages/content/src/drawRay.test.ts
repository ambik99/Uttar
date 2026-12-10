// @vitest-environment jsdom
// Drawing a ray diagram's Diagram Spec (CONTEXT.md: Diagram): what a Student sees.

import { describe, expect, it } from "vitest";
import type { RaySpec } from "./diagrams.ts";
import { describeRay, drawRay } from "./drawRay.ts";
import { sanitizeSvg } from "./sanitizeSvg.ts";

/** A concave mirror, f = -15 cm, with a 4 cm object beyond C at 40 cm: a real, inverted, smaller image at 24 cm. */
const beyondC: RaySpec = {
  kind: "ray",
  element: "concave-mirror",
  focalLength: -15,
  objectDistance: -40,
  objectHeight: 4,
  imageDistance: -24,
  showImage: true,
};

const FONT = 13;
const CHAR = 7.2;

function drawn(spec: RaySpec) {
  const markup = drawRay(spec);
  const svg = new DOMParser().parseFromString(markup, "image/svg+xml").documentElement;
  const textNodes = [...svg.querySelectorAll("text")];
  const text = (content: string) => {
    const found = textNodes.find((t) => t.textContent === content);
    if (!found) throw new Error(`No text "${content}" in the drawing: ${textNodes.map((t) => t.textContent).join(", ")}`);
    return { x: Number(found.getAttribute("x")), y: Number(found.getAttribute("y")) };
  };
  /** A part's straight line, from its path "Mx yLx y". */
  const line = (part: string) => {
    const d = svg.querySelector(`[data-part="${part}"]`)?.getAttribute("d");
    if (!d) return null;
    const [x1, y1, x2, y2] = d.match(/-?[\d.]+/g)!.map(Number);
    return { x1: x1!, y1: y1!, x2: x2!, y2: y2!, dashed: svg.querySelector(`[data-part="${part}"]`)!.hasAttribute("stroke-dasharray") };
  };
  const rays = [...svg.querySelectorAll('[data-part^="ray"]')].map((ray) => ray.getAttribute("d")!);
  const axisY = line("axis")!.y1;
  const [, , width, height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
  /** Each label's rough box, from its anchor, length and the font size. */
  const boxes = textNodes.map((t) => {
    const x = Number(t.getAttribute("x"));
    const w = t.textContent!.length * CHAR;
    const anchor = t.getAttribute("text-anchor") ?? "start";
    const left = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
    const bottom = Number(t.getAttribute("y")) + 3;
    return { label: t.textContent!, left, right: left + w, top: bottom - FONT, bottom };
  });
  return { markup, svg, texts: textNodes.map((t) => t.textContent), text, line, rays, axisY, width: width!, height: height!, boxes };
}

describe("drawRay", () => {
  it("draws each of the four elements with its own points on the principal axis", () => {
    expect(drawn(beyondC).texts).toEqual(expect.arrayContaining(["P", "F", "C"]));
    const convexMirror = drawn({ ...beyondC, element: "convex-mirror", focalLength: 15, imageDistance: 10.91 });
    expect(convexMirror.texts).toEqual(expect.arrayContaining(["P", "F", "C"]));
    // A convex mirror's F and C are behind it.
    expect(convexMirror.text("F").x).toBeGreaterThan(convexMirror.text("P").x);
    for (const lens of [
      { ...beyondC, element: "convex-lens", focalLength: 15, imageDistance: 24 },
      { ...beyondC, element: "concave-lens", focalLength: -15, imageDistance: -10.91 },
    ] as RaySpec[]) {
      const { texts, text } = drawn(lens);
      expect(texts).toEqual(expect.arrayContaining(["O", "F₁", "F₂", "2F₁", "2F₂"]));
      expect(text("F₁").x).toBeLessThan(text("F₂").x);
      expect(text("2F₁").x).toBeLessThan(text("F₁").x);
    }
  });

  it("puts a real image of an object beyond C between F and C, inverted and drawn solid", () => {
    const { line, text, axisY } = drawn(beyondC);
    const image = line("image")!;
    const object = line("object")!;
    expect(image.dashed).toBe(false);
    expect(image.x1).toBeGreaterThan(text("C").x);
    expect(image.x1).toBeLessThan(text("F").x);
    expect(object.x1).toBeLessThan(text("C").x);
    // Inverted: its tip is below the axis, and smaller than the object.
    expect(image.y2).toBeGreaterThan(axisY);
    expect(image.y2 - axisY).toBeLessThan(axisY - object.y2);
  });

  it("traces both rays through the image's tip", () => {
    for (const spec of [beyondC, { ...beyondC, element: "convex-lens", focalLength: 15, imageDistance: 24 }] as RaySpec[]) {
      const { line, svg } = drawn(spec);
      const tip = { x: line("image")!.x2, y: line("image")!.y2 };
      for (const ray of svg.querySelectorAll('[data-part="ray-out"]')) {
        const [x1, y1, x2, y2] = ray.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
        // The tip is on the line from (x1, y1) to (x2, y2).
        const cross = (x2! - x1!) * (tip.y - y1!) - (y2! - y1!) * (tip.x - x1!);
        expect(Math.abs(cross) / Math.hypot(x2! - x1!, y2! - y1!)).toBeLessThan(0.5);
      }
    }
  });

  it("sends the rays out parallel when the object is at F, with no image and nothing undefined", () => {
    const atF = drawn({ ...beyondC, objectDistance: -15, imageDistance: null });
    expect(atF.line("image")).toBeNull();
    expect(atF.markup).not.toMatch(/NaN|Infinity/);
    const out = [...atF.svg.querySelectorAll('[data-part="ray-out"]')].map((ray) => {
      const [x1, y1, x2, y2] = ray.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
      return (y2! - y1!) / (x2! - x1!);
    });
    expect(out).toHaveLength(2);
    expect(out[0]).toBeCloseTo(out[1]!, 3);
  });

  it("never draws a ray straight up, with the object at F or at C", () => {
    for (const u of [-15, -30]) {
      const { svg } = drawn({ ...beyondC, objectDistance: u, imageDistance: null });
      for (const ray of svg.querySelectorAll('[data-part="ray-in"]')) {
        const [x1, , x2] = ray.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number);
        expect(Math.abs(x2! - x1!)).toBeGreaterThan(5);
      }
    }
  });

  it("draws a virtual image dashed, upright and behind the mirror, with dashed rays back to it", () => {
    // The object between F and P: u = -10, f = -15, so v = +30, m = 3.
    const { line, text, axisY, svg } = drawn({ ...beyondC, objectDistance: -10, imageDistance: 30 });
    const image = line("image")!;
    expect(image.dashed).toBe(true);
    expect(image.x1).toBeGreaterThan(text("P").x);
    expect(image.y2).toBeLessThan(axisY);
    expect(svg.querySelectorAll('[data-part="ray-back"][stroke-dasharray]')).toHaveLength(2);
  });

  it("leaves a very far or very large image off the drawing, with its distance in words", () => {
    // u = -16, f = -15: v = -240 cm, 15 times the object's height.
    const { line, texts, markup } = drawn({ ...beyondC, objectDistance: -16, imageDistance: -240 });
    expect(line("image")).toBeNull();
    expect(texts).toContain("Image: 240 cm from P, off the drawing");
    expect(markup).not.toMatch(/NaN|Infinity/);
  });

  it("labels the distances, an unknown one as ?, and hides F and C when the focal length is unknown", () => {
    expect(drawn(beyondC).texts).toEqual(expect.arrayContaining(["40 cm", "24 cm", "4 cm", "Focal length: 15 cm"]));
    const findV = drawn({ ...beyondC, imageDistance: null });
    expect(findV.texts).toContain("40 cm");
    expect(findV.texts).toContain("?");
    expect(findV.texts).not.toContain("24 cm");
    const findF = drawn({ ...beyondC, focalLength: null });
    expect(findF.texts).toContain("Focal length: ?");
    expect(findF.texts).not.toContain("F");
    expect(findF.texts).not.toContain("C");
  });

  it("shows no rays or image when the Question doesn't give the image away", () => {
    const { rays, line } = drawn({ ...beyondC, imageDistance: null, showImage: false });
    expect(rays).toEqual([]);
    expect(line("image")).toBeNull();
    expect(line("object")).not.toBeNull();
  });

  const hardCases: [string, RaySpec][] = [
    ["beyond C", beyondC],
    ["at C", { ...beyondC, objectDistance: -30, imageDistance: -30 }],
    ["at F", { ...beyondC, objectDistance: -15, imageDistance: null }],
    ["near P", { ...beyondC, objectDistance: -3, imageDistance: 3.75 }],
    ["far image", { ...beyondC, objectDistance: -16, imageDistance: -240 }],
    ["far object", { ...beyondC, objectDistance: -90, imageDistance: -18 }],
    ["convex mirror", { ...beyondC, element: "convex-mirror", focalLength: 15, imageDistance: 10.91 }],
    ["convex lens, virtual", { ...beyondC, element: "convex-lens", focalLength: 10, objectDistance: -5, imageDistance: -10 }],
    ["convex lens near O", { ...beyondC, element: "convex-lens", focalLength: 10, objectDistance: -2, imageDistance: -2.5 }],
    ["concave lens", { ...beyondC, element: "concave-lens", focalLength: -15, objectDistance: -90, imageDistance: -12.86 }],
  ];

  it.each(hardCases)("keeps every label inside the picture and clear of the others: %s", (_, spec) => {
    const { boxes, width, height } = drawn(spec);
    for (const box of boxes) {
      expect(box.left, box.label).toBeGreaterThanOrEqual(0);
      expect(box.right, box.label).toBeLessThanOrEqual(width);
      expect(box.top, box.label).toBeGreaterThanOrEqual(0);
      expect(box.bottom, box.label).toBeLessThanOrEqual(height);
    }
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        expect(overlap, `${a.label} and ${b.label}`).toBe(false);
      }
    }
  });

  it("follows the page's text colour, with no background, and survives sanitising", () => {
    const markup = drawRay(beyondC);
    expect(markup).toContain("currentColor");
    expect(markup).not.toMatch(/#fff|white|<rect[^>]*fill="(?!none)/i);
    expect(markup).not.toContain("<marker");
    expect(sanitizeSvg(markup)).toMatch(/^<svg/);
  });
});

describe("describeRay", () => {
  it("says what the drawing shows, for screen readers, with only the values the Question gives", () => {
    expect(describeRay(beyondC)).toBe(
      "Ray diagram: a concave mirror of focal length 15 cm, with an object 4 cm tall 40 cm in front of it. The reflected rays meet in a real, inverted image 24 cm in front of the mirror.",
    );
    expect(describeRay({ ...beyondC, imageDistance: null, showImage: false })).toBe(
      "Ray diagram: a concave mirror of focal length 15 cm, with an object 4 cm tall 40 cm in front of it.",
    );
    expect(describeRay({ ...beyondC, element: "convex-lens", focalLength: null, objectHeight: null, objectDistance: -5, imageDistance: -10 })).toBe(
      "Ray diagram: a convex lens of unknown focal length, with an object 5 cm in front of it. The refracted rays appear to come from a virtual, upright image 10 cm from the lens, on the object's side.",
    );
    expect(describeRay({ ...beyondC, objectDistance: -15, imageDistance: null })).toBe(
      "Ray diagram: a concave mirror of focal length 15 cm, with an object 4 cm tall 15 cm in front of it. The reflected rays come out parallel: the image is at infinity.",
    );
  });
});

describe("a given image distance", () => {
  it("draws the image even when showImage is false", () => {
    const markup = drawRay({ ...beyondC, showImage: false });
    expect(markup).toContain('data-part="image"');
    expect(describeRay({ ...beyondC, showImage: false })).toContain("24 cm in front of the mirror");
  });
});
