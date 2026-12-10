// A Question's Diagram (CONTEXT.md: Diagram, Diagram Spec), drawn by Uttar
// from its Diagram Spec. The SVG is written by the drawing functions in
// @uttar/content from checked numbers and names only, so it is safe to put
// into the page.

import {
  describeCircuit,
  describeHeights,
  describeRay,
  describeTangents,
  describeTriangle,
  drawCircuit,
  drawHeights,
  drawRay,
  drawTangents,
  drawTriangle,
  type DiagramKind,
  type DiagramSpec,
} from "@uttar/content";
import { useMemo } from "react";

type Drawing = { svg: string; description: string };

/** How to draw each kind of Diagram, with its description for screen readers. A new kind is one entry here. */
const DRAWINGS: { [K in DiagramKind]: (spec: Extract<DiagramSpec, { kind: K }>) => Drawing } = {
  circuit: (spec) => ({ svg: drawCircuit(spec), description: describeCircuit(spec) }),
  ray: (spec) => ({ svg: drawRay(spec), description: describeRay(spec) }),
  triangle: (spec) => ({ svg: drawTriangle(spec), description: describeTriangle(spec) }),
  heights: (spec) => ({ svg: drawHeights(spec), description: describeHeights(spec) }),
  tangents: (spec) => ({ svg: drawTangents(spec), description: describeTangents(spec) }),
};

/**
 * The kinds of Diagram this copy of the app can draw; sent with every AI
 * Practice Paper request (docs/adr/0005).
 */
export const DRAWABLE_DIAGRAMS = Object.keys(DRAWINGS) as DiagramKind[];

const draw = (diagram: DiagramSpec): Drawing => (DRAWINGS[diagram.kind] as (spec: DiagramSpec) => Drawing)(diagram);

export function QuestionDiagram({ diagram }: { diagram: DiagramSpec }) {
  const { svg, description } = useMemo(() => draw(diagram), [diagram]);
  return (
    <figure className="question-diagram">
      <div role="img" aria-label={description} dangerouslySetInnerHTML={{ __html: svg }} />
    </figure>
  );
}
