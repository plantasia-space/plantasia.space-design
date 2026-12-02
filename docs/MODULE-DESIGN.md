# Module design: the drawer, the panel, the knobs

How a module card is drawn in a Studio's drawer, whatever the module makes: a sound, a visual, a
world's surface. Every Studio that draws modules (`BottomDock` + `ModuleChain` of `ModulePanel`)
follows these laws, so the cards of one Studio read like the cards of another.

The parts live in `plantasia.space-design/react/module-components`. An app keeps only what is about
its own modules: which control is a module's primary, what its screen draws. The Orbiters app's
`src/audio/modules/MODULE_DESIGN_LAWS.md` holds the sound modules' own laws (screen rails, what each
screen place holds) and their per-module lists, and points here for the rest.

## 1. The drawer's sizes

| | Value | Constant |
|---|---|---|
| Module height | 240–400 px, one height for every module in the drawer | `DRAWER_MIN_HEIGHT`, `DRAWER_MAX_HEIGHT` |
| Stops | Compact 240 · Medium 328 · Full 368 | `DRAWER_STOPS` |
| Chain padding | 16 px (8 above, 8 below the modules) | `CHAIN_INSET` |
| Dock body | module height + chain padding: 256–416, stops 256 / 344 / 384 | `DOCK_MIN_SIZE`, `DOCK_MAX_SIZE`, `DOCK_STOPS`, `dockSizeFor` |
| Opens at | Compact, until the person sizes it | `DEFAULT_DOCK_SIZE` |
| Narrowest module | 240 px; wider when its controls need it | `MODULE_MIN_WIDTH` |

A host reads these constants; it never keeps its own copy. On a screen too short for both stage and
drawer (a phone on its side), the drawer keeps its minimum and the host's toggle hides it.

## 2. A screen column beside the controls

- A module with a screen draws it as a column left of its sections (`screenSide="left"`), the
  drawer's full height, its width 1.5 × that height (`SIDE_RATIO`): 311 × 208, 443 × 296 and
  503 × 336 at Compact, Medium and Full. `ModulePanel` sizes it; no module sets its own width.
- The panel is as wide as the screen plus its sections. The screen never squeezes the controls and
  is never cut back to them.
- The screen has no frame line. Its fill alone sets it apart.

## 3. Sections in rows and columns

- **Order.** Sections keep their logical order and fill columns first: read down a column, then
  across.
- **Stacking.** A column holds one section, or as many neighbouring sections as fit the controls
  height (208, 296 and 336 px at Compact, Medium and Full). The panel takes the narrowest packing
  that keeps the order. The height decides; no stop is special.
- **Output** is always last in the reading order. It may sit under the section before it, never
  above or before anything.
- **Folded sections** (the 34 px vertical-title strips) never stack.
- **Rows are divided like columns**: stacked sections touch with the same 2 px divider as columns.
  Each grows to fill its share of the column, its controls in its middle.
- **Grow vs stack: stack wins.** A `grow` module is packed at its Compact sizes; if a stack fits,
  it stacks.
- Placed by one CSS grid in `ModulePanel`, so no section is rebuilt when the packing changes.

## 4. Knob sizes

| Role | Size | Which control |
|---|---|---|
| Primary (`hero`) | 88 px | At most one per module: its main value, the one its screen's number shows. |
| Secondary (`knob`) | 64 px | Every other control in the sections. |
| Trim (`knob-s`) | 38 px | The Output section and named fine trims. |

- **38 px is the floor.** Nothing is smaller.
- **The same sizes at every stop.** Sizes follow the role, never the drawer. `grow` grows envelopes
  and tables, not knobs.
- A module whose sections are equal (a set of levels, an editor, a table) has no primary.

## How a law is made

1. **Measure** every module the law touches, at each stop, in the browser. Never estimate one stop
   from another.
2. **Mock on real panels**: change the live panel in the page and screenshot before and after.
3. **Approve one law at a time**, write it here with its numbers, then build it in `ModulePanel`.
