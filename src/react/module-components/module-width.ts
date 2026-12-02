import * as React from "react"

/**
 * True inside a ModulePanel that has a `width`. Its tiles without a width of their own then share
 * the room the module's other parts leave instead of taking their content's width, so a longer name
 * or more digits inside never widen the module. Internal: set by ModulePanel, read by ModulePanelTile.
 */
export const ModuleWidthFixed = React.createContext(false)
