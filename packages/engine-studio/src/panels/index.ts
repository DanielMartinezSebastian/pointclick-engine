// The furniture of an editor, for a page of one's own: its bar, its panels at both sides and the tools to paint. The sprite lab is made with it.
export { MenuBar } from "./MenuBar";
export { createLayout, sidesOf, useLayout, useRoom, Workspace, type Layout, type LayoutStore, type Panel, type Side, type Spot, type WorkspaceWords } from "./Workspace";
export { arrowMoves, BrushSettings, Chosen, LayerList, ToolBar, TOOLS, useBrush, useEasel, withLive, type Brush, type Paintable, type Tool } from "./painting";
export { STYLE } from "./style";
export { pressed, runCommand, type Args, type Command } from "../editor/command";
export { wrongSettings, SECTIONS, FIELDS } from "../editor/fields";
export { pixelCommands } from "../editor/pixelCommands";
export { createEasel, type Board, type Easel, type EaselState } from "../paint/easel";
export { applyLayers, asLayers, countPainted, frameCleared, layerOf, paintedOn, type Layers, type PaintLayer } from "../paint/layers";
export type { Selection } from "../paint/select";
export { toAseprite } from "../stage/toAseprite";
export { applyPixels, fromText, isHex, painted, pixelsOf, toText, viewOf, type Paint, type Pixels, type TextPicture } from "../paint/paint";
export { done, failed, type Result } from "../result";
