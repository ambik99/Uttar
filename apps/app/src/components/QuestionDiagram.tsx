// A Question's Diagram (CONTEXT.md: Diagram, Diagram Spec), drawn by Uttar
// from its Diagram Spec. The SVG is written by the drawing functions in
// @uttar/content from checked numbers and names only, so it is safe to put
// into the page.

import { describeCircuit, drawCircuit, type DiagramKind, type DiagramSpec } from "@uttar/content";
import { useMemo } from "react";

/**
 * The kinds of Diagram this copy of the app can draw; sent with every AI
 * Practice Paper request (docs/adr/0005). Add a kind here only with its case below.
 */
export const DRAWABLE_DIAGRAMS: readonly DiagramKind[] = ["circuit"];

/** The drawing and its description for screen readers. */
function draw(diagram: DiagramSpec): { svg: string; description: string } {
  switch (diagram.kind) {
    case "circuit":
      return { svg: drawCircuit(diagram), description: describeCircuit(diagram) };
  }
}

export function QuestionDiagram({ diagram }: { diagram: DiagramSpec }) {
  const { svg, description } = useMemo(() => draw(diagram), [diagram]);
  return (
    <figure className="question-diagram">
      <div role="img" aria-label={description} dangerouslySetInnerHTML={{ __html: svg }} />
    </figure>
  );
}
