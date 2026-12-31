// The furniture of an editor, for a page of one's own: its bar, its panels at both sides and the tools to paint. The sprite lab is made with it.
export { MenuBar } from "./MenuBar";
export { createLayout, sidesOf, useLayout, useRoom, Workspace, type Layout, type LayoutStore, type Panel, type Side, type Spot, type WorkspaceWords } from "./Workspace";
export { ToolBar, TOOLS, useBrush, withLive, type Brush, type Paintable, type Tool } from "./painting";
export { STYLE } from "./style";
export { pressed, runCommand, type Args, type Command } from "../editor/command";
export { wrongSettings, SECTIONS, FIELDS } from "../editor/fields";
export { applyPixels, fromText, isHex, painted, pixelsOf, toText, viewOf, type Paint, type Pixels, type TextPicture } from "../paint/paint";
export { done, failed, type Result } from "../result";
