// A Question's Diagram (CONTEXT.md: Diagram, Diagram Spec), drawn by Uttar
// from its Diagram Spec. The SVG is written by drawCircuit from checked numbers
// and names only, so it is safe to put into the page.

import { describeCircuit, drawCircuit, type DiagramSpec } from "@uttar/content";
import { useMemo } from "react";

/** The kinds of Diagram this copy of the app can draw; sent with every AI Practice Paper request. */
export const DRAWABLE_DIAGRAMS = ["circuit"] as const satisfies readonly DiagramSpec["kind"][];

export function QuestionDiagram({ diagram }: { diagram: DiagramSpec }) {
  const svg = useMemo(() => drawCircuit(diagram), [diagram]);
  return (
    <figure className="question-diagram">
      <div role="img" aria-label={describeCircuit(diagram)} dangerouslySetInnerHTML={{ __html: svg }} />
    </figure>
  );
}
