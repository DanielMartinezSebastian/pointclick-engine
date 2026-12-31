// The studio that goes over a game: `useStudioFromUrl(() => import("@pointclick-engine/engine-studio"))`.
export { getStage, Page, Scene } from "./panels/Studio";
export { createStage, type Drawer, type Drawn, type Opened, type Piece, type PieceChange, type Align, type Stage, type StageHost, type StageState, type StudioFile } from "./stage/stage";
export type { History, PieceLook, Step } from "./stage/history";
export { gridOf, nativeView, rectAt, trimmed, type Grid, type NativeView } from "./stage/native";
export { createDrawer } from "./stage/drawer";
export { roomLightAt } from "./stage/roomLight";
export { setDecodersUrl } from "./pixel/loadModel";
export { folderOf, openZip, packZip, spritesCode, spritesOf, type Packed } from "./stage/pack";
export { createStudioApi, type StudioApi } from "./api";
export { commandsOf, runCommand, type Command, type Desk } from "./editor/commands";
export { createKeeper, type Keeper, type Kept } from "./editor/keeper";
export { createDrafts, type Draft, type Drafts } from "./editor/drafts";
export type { EditorApi } from "./editor/api";
export { measure, measureLayers, watchPerformance, type Costs, type Report } from "./perf/meter";
export type { Figures } from "./perf/figures";
export type { Result } from "./result";
