/// <reference lib="dom" />
// Makes a Diagram's SVG safe to put in the page (CONTEXT.md: Diagram). Diagrams
// are sanitised when they are generated and again here, before they are shown.
// Ported from the old app's index.html, with the element check made case-blind (SVG
// keeps "foreignObject" in camel case) and links checked with spaces removed.
//
// Kept out of index.ts because it needs the DOM: the app imports it as
// "@uttar/content/sanitizeSvg"; the notes script can pass in another DOMParser.

const BLOCKED_ELEMENTS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "link",
  "meta",
  "base",
  "style",
  // An animation can set an href to javascript: after sanitising.
  "animate",
  "animatemotion",
  "animatetransform",
  "set",
  "handler",
  "listener",
]);

const UNSAFE_LINK = /^(javascript:|vbscript:|data:text\/html)/;

function isUnsafeAttribute(name: string, value: string): boolean {
  if (name.toLowerCase().startsWith("on")) return true;
  // Browsers ignore spaces, tabs and control characters inside a link's scheme.
  const squeezed = value.replace(/[\s\u0000-\u001f]+/g, "").toLowerCase();
  return UNSAFE_LINK.test(squeezed);
}

type Parser = Pick<DOMParser, "parseFromString">;

/** The SVG with unsafe elements and attributes removed, or "" if it holds no SVG. */
export function sanitizeSvg(raw: string, parser: Parser = new DOMParser()): string {
  if (!raw || typeof raw !== "string") return "";
  try {
    const svg = parser.parseFromString(raw, "text/html").querySelector("svg");
    if (!svg) return "";
    for (const element of [...svg.querySelectorAll("*")]) {
      if (BLOCKED_ELEMENTS.has(element.localName.toLowerCase())) element.remove();
    }
    for (const element of [svg, ...svg.querySelectorAll("*")]) {
      for (const attribute of [...element.attributes]) {
        if (isUnsafeAttribute(attribute.name, attribute.value)) element.removeAttribute(attribute.name);
      }
    }
    return svg.outerHTML;
  } catch {
    return "";
  }
}
