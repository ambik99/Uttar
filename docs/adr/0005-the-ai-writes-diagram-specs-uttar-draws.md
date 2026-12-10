# The AI writes Diagram Specs; Uttar draws the Diagrams

Board papers in Science and Mathematics often hang a Question on a drawing: a circuit, a ray diagram, a triangle. AI Practice Papers were text only. Models can't draw these reliably: in the Chapter Notes trial (#8) the model's Diagrams were empty boxes with a line of text, and image generators garble labels and break the physics. We decided that the AI never draws. For a Question that needs a Diagram it writes a Diagram Spec, which kind of Diagram and its values, and Uttar checks the Diagram Spec and draws it as SVG in the app (#25).

## How it works

- **Diagram Specs** are Zod schemas in `packages/content/src/diagrams.ts`, one per kind of Diagram; a Question has an optional `diagram`. A Diagram Spec holds only numbers, booleans and short names from a fixed pattern (R1, R2, …), so nothing the model writes is put into the page as text or markup. The first kind is a circuit (#26): a battery, resistors in series and parallel, an ammeter, a voltmeter and a plug key. The second is a ray diagram (#28): one mirror or lens, an object on the principal axis and, when the Question gives it away, the image and two standard rays. Its distances carry New Cartesian signs, and its schema checks them against the sign convention and the mirror or lens formula.
- **Drawing** is a pure function per kind (`drawCircuit.ts`, `drawRay.ts`) that returns SVG in the style of the NCERT textbook, in `currentColor` so it follows the light and dark themes, with a description for screen readers. The app shows it with the Question on the Exam Screen and on the Scorecard.
- **Asking**: each kind of Diagram belongs to certain Chapters (`DIAGRAM_CHAPTERS`). The Worker adds a kind's fields to the prompt and response schema only when the paper covers one of its Chapters, so other papers don't pay for the extra output. Each kind is one entry in a map keyed by its kind, in the Worker (`DIAGRAMS` in `worker/src/paper.ts`: its prompt, schema and reader) and in the app (`DRAWINGS` in `QuestionDiagram.tsx`: its drawing and description), so a new kind touches only those maps and its own files.
- **Checking**: the model writes the Diagram Spec in Gemini's flat shape, under a field named after its kind, with placeholders for unknown and none (-1 and "" for a circuit); the Worker turns it into a Diagram Spec and checks it. A Diagram Spec that can't be drawn as asked fails the paper like any other bad answer, so the usual retry applies. A ray diagram is the exception to writing unknowns as placeholders: in the #28 trial the model wrote the answer into the spec instead, giving it away. So the model writes the whole setup, which the mirror or lens formula checks, and names the distance the Question asks for; the Worker hides that one and any value whose number the Question doesn't state, and gives the Question no Diagram if too little is left to draw.

## Older copies of the app

The app checks every paper against the Practice Paper schema, whose Questions are strict, so a copy of the app from before Diagrams would refuse a paper with one. The app therefore sends the kinds of Diagram it can draw (`diagramKinds` in the paper request), and the Worker gives a Question a Diagram only of a kind the app asked for. Older copies send none and keep getting text-only papers until they update. A later kind (ray diagrams) is likewise never sent to a copy that can only draw circuits.

## Considered Options

- **The model writes SVG**: rejected. In the notes trial it drew empty boxes; even a good drawing could disagree with the numbers in its own Question, and the SVG would need sanitising on every paper.
- **An image model (Workers AI or Gemini images)**: rejected. Raster pictures garble labels and can't be trusted to follow physics or geometry, and they cost more per paper.
- **A library of fixed drawings**: rejected. A fixed drawing can't carry the values each new Question needs.

## Consequences

- Every Diagram is correct by construction and matches its Question's numbers; whether the Question's answer matches the Diagram still depends on the model.
- Each new kind of Diagram is a schema, a drawing function and a prompt section: ray diagrams and geometry follow (#25).
- The Offline Question Bank has no Diagrams yet.
