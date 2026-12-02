// Anatomy figures, the page side: `mount(root, scene, hooks)` moves a built figure (its picture on
// the stage, its <name>.json as `scene`) and reports taps and events. No React, no Node, no sound.
// The build side (the kit, the parts, the stage and the writer) is `plantasia.space-design/anatomy/build`;
// the React mount is `plantasia.space-design/react/anatomy`.
//
// The kit is a variation of Anatomy (MIT, © 2026 Ryan); see LICENSE-anatomy beside this file.
export { mount } from "./runtime";
export type * from "./types";
