// Anatomy figures on a React page: `AnatomyFigure` for a built scene (a picture per theme, its data,
// and the shared runtime), `useAnatomyModule` for a figure built as one module (`svg` + `mount`).
// The page owns the words and any sound; the figure reports taps and events.

export { AnatomyFigure, type AnatomyFigureProps, type FigureAnchors } from "./anatomy-figure"
export { useAnatomyModule, loadAnatomyModule, type AnatomyModule } from "./use-anatomy-module"
export type { FigureEvent, FigureScene, FigureTap, Mounted } from "../../anatomy/types"
