// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sanitizeSvg } from "./sanitizeSvg.ts";

const svg = (inner: string, attributes = "") =>
  `<svg viewBox="0 0 100 50" xmlns="http://www.w3.org/2000/svg"${attributes}>${inner}</svg>`;

describe("sanitizeSvg", () => {
  it("keeps a plain labelled drawing", () => {
    const clean = sanitizeSvg(svg('<line x1="0" y1="0" x2="10" y2="10" stroke="#000"/><text x="5" y="5">F &amp; C</text>'));
    expect(clean).toContain("<line");
    expect(clean).toContain('stroke="#000"');
    expect(clean).toContain("F &amp; C");
    expect(clean).toContain('viewBox="0 0 100 50"');
  });

  it("removes script elements", () => {
    const clean = sanitizeSvg(svg('<script>alert(1)</script><circle r="3"/>'));
    expect(clean).not.toMatch(/script/i);
    expect(clean).toContain("<circle");
  });

  it("removes foreignObject, whatever its case", () => {
    const clean = sanitizeSvg(svg('<foreignObject><div>hi</div></foreignObject><foreignobject><p>x</p></foreignobject>'));
    expect(clean).not.toMatch(/foreignobject/i);
    expect(clean).not.toContain("<div");
  });

  it("removes every on* attribute, on the svg itself too", () => {
    const clean = sanitizeSvg(svg('<rect width="5" onclick="alert(1)" OnMouseOver="x()"/>', ' onload="alert(1)"'));
    expect(clean).not.toMatch(/\son\w+=/i);
    expect(clean).toContain('width="5"');
  });

  it("removes javascript: links, even disguised with case and spaces", () => {
    const clean = sanitizeSvg(
      svg('<a href="javascript:alert(1)"><text>a</text></a><a xlink:href=" JaVa\tScript:alert(1)"><text>b</text></a><a href="#c"><text>c</text></a>'),
    );
    expect(clean).not.toMatch(/javascript/i);
    expect(clean).toContain('href="#c"');
  });

  it("removes animations that could set a link, and other embedding elements", () => {
    const clean = sanitizeSvg(
      svg('<a><animate attributeName="href" to="javascript:alert(1)"/><set attributeName="href" to="x"/><text>a</text></a><iframe src="x"></iframe><style>*{}</style>'),
    );
    expect(clean).not.toMatch(/<(animate|set|iframe|style)\b/i);
  });

  it("returns nothing for text that isn't an SVG", () => {
    expect(sanitizeSvg("")).toBe("");
    expect(sanitizeSvg("<p>not a drawing</p>")).toBe("");
  });
});
