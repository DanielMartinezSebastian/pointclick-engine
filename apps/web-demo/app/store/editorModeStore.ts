import { create } from "zustand";

/**
 * editorModeStore: state shared across the debug/editor mode.
 *
 * - `interactionMode`: `game` lets the player move with clicks, inspect targets and pick items up. `edit` blocks every interaction of the mouse with
 *   elements of the game, so that walls/items/targets can be edited without race conditions or collisions.
 * - `cameraMode`: `fixed` uses the orthographic camera that follows; `free` lets the controls orbit/zoom/pan (and blocks interactions too).
 * - `wallOpacityMode`: `wireframe` (default) or `opaque` (solid walls in debug).
 * - `wallAllowBelowGround`: if it is `false` (default), the editor keeps the base of any wall on `ground.y`. Change it to `true` only when a wall
 *   should go through the floor on purpose.
 * - `showPlayerCollider`: draws a wireframe over the body of the character, to inspect the size and position of its CuboidCollider.
 * - `activePanels`: the open tabs of the top bar.
 * - `panelPositions`: position (x, y) of each panel, for dragging.
 *
 * It uses no persist middleware, to keep it simple: the position of the panels lasts as long as the browser session.
 */

export type EditorTabId =
  | "scene"
  | "walls"
  | "ground"
  | "items"
  | "targets"
  | "transitions"
  | "speech";

export type InteractionMode = "game" | "edit";
/**
 * - `fixed`: camera follows the player as in normal gameplay.
 * - `free`: OrbitControls active — user can rotate / pan / zoom the world.
 *   While in this mode, pointer events on movable scene elements (walls,
 *   resize handles, items) are suppressed so the camera drag never picks
 *   anything up by accident.
 * - `locked`: camera frozen at its current pose. No OrbitControls, no
 *   follow. Movable scene elements ARE interactive — this is the mode to
 *   use after orbiting somewhere comfortable when you want to start editing
 *   from that angle.
 */
export type CameraMode = "fixed" | "free" | "locked";
export type WallOpacityMode = "wireframe" | "opaque";

export type PanelPosition = { x: number; y: number };

type EditorModeStore = {
  interactionMode: InteractionMode;
  cameraMode: CameraMode;
  wallOpacityMode: WallOpacityMode;
  wallAllowBelowGround: boolean;
  showPlayerCollider: boolean;
  activePanels: Set<EditorTabId>;
  panelPositions: Record<EditorTabId, PanelPosition | undefined>;

  setInteractionMode: (mode: InteractionMode) => void;
  toggleInteractionMode: () => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleCameraMode: () => void;
  setWallOpacityMode: (mode: WallOpacityMode) => void;
  toggleWallOpacity: () => void;
  setWallAllowBelowGround: (allow: boolean) => void;
  toggleWallAllowBelowGround: () => void;
  setShowPlayerCollider: (show: boolean) => void;
  toggleShowPlayerCollider: () => void;

  togglePanel: (id: EditorTabId) => void;
  openPanel: (id: EditorTabId) => void;
  closePanel: (id: EditorTabId) => void;
  setPanelPosition: (id: EditorTabId, position: PanelPosition) => void;
};

export const useEditorModeStore = create<EditorModeStore>((set) => ({
  interactionMode: "game",
  cameraMode: "fixed",
  wallOpacityMode: "wireframe",
  wallAllowBelowGround: false,
  showPlayerCollider: false,
  activePanels: new Set<EditorTabId>(),
  panelPositions: {
    scene: undefined,
    walls: undefined,
    ground: undefined,
    items: undefined,
    targets: undefined,
    transitions: undefined,
    speech: undefined,
  },

  setInteractionMode: (mode) => set({ interactionMode: mode }),
  toggleInteractionMode: () =>
    set((s) => ({ interactionMode: s.interactionMode === "game" ? "edit" : "game" })),
  setCameraMode: (mode) => set({ cameraMode: mode }),
  toggleCameraMode: () =>
    set((s) => {
      // Cycle: fixed → free → locked → fixed.
      const next: CameraMode =
        s.cameraMode === "fixed"
          ? "free"
          : s.cameraMode === "free"
            ? "locked"
            : "fixed";
      return { cameraMode: next };
    }),
  setWallOpacityMode: (mode) => set({ wallOpacityMode: mode }),
  toggleWallOpacity: () =>
    set((s) => ({
      wallOpacityMode: s.wallOpacityMode === "wireframe" ? "opaque" : "wireframe",
    })),
  setWallAllowBelowGround: (allow) => set({ wallAllowBelowGround: allow }),
  toggleWallAllowBelowGround: () =>
    set((s) => ({ wallAllowBelowGround: !s.wallAllowBelowGround })),
  setShowPlayerCollider: (show) => set({ showPlayerCollider: show }),
  toggleShowPlayerCollider: () =>
    set((s) => ({ showPlayerCollider: !s.showPlayerCollider })),

  togglePanel: (id) =>
    set((s) => {
      const next = new Set(s.activePanels);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { activePanels: next };
    }),
  openPanel: (id) =>
    set((s) => {
      if (s.activePanels.has(id)) return s;
      const next = new Set(s.activePanels);
      next.add(id);
      return { activePanels: next };
    }),
  closePanel: (id) =>
    set((s) => {
      if (!s.activePanels.has(id)) return s;
      const next = new Set(s.activePanels);
      next.delete(id);
      return { activePanels: next };
    }),
  setPanelPosition: (id, position) =>
    set((s) => ({ panelPositions: { ...s.panelPositions, [id]: position } })),
}));

/**
 * Whether the interactions of the game (click to move, picking items up, inspecting targets) should be disabled.
 *
 * They are whenever the user has gone into edit mode, or into the free/locked camera mode: all three could race with the pathfinding or the
 * collisions of the runtime.
 */
export const selectGameInteractionsDisabled = (
  state: EditorModeStore,
): boolean =>
  state.interactionMode === "edit" || state.cameraMode !== "fixed";

/**
 * Whether the movable elements of the scene (walls, resize handles, placed items) should ignore pointer events.
 *
 * Only in the `free` camera mode (OrbitControls active), so that dragging the camera does not select/move a wall on passing over it. In `locked` mode
 * the camera is frozen and the elements can be edited.
 */
export const selectSceneEditingBlocked = (
  state: EditorModeStore,
): boolean => state.cameraMode === "free";
