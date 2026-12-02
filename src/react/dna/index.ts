// The six entangled-world DNA figures, as React components.
//
// This is the ordinary way to render a figure. For an animation loop that redraws
// without a React render each frame, use the plain build/draw functions from
// `plantasia.space-design/dna` instead — same geometry, no component in the way.

export { DnaWorld, type DnaWorldProps } from "./dna-world"
export { DnaGeography, type DnaGeographyProps } from "./geography"
export { DnaFlora, type DnaFloraProps } from "./flora"
export { DnaFauna, type DnaFaunaProps } from "./fauna"
export { DnaSociety, type DnaSocietyProps } from "./society"
export { DnaHistory, type DnaHistoryProps } from "./history"
