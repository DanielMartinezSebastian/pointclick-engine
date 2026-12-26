import { create } from "./createStore";
import type { GameVec3, NpcFacing } from "../types";

/** Presentación de NPCs dirigidos por el reloj del runtime, también fuera de pantalla. */
export interface NpcMotionState {
  position: GameVec3;
  facing: NpcFacing;
  moving: boolean;
  animation?: { name: string; seq: number };
}
export const npcMotionKey = (sceneId: string, id: string) => JSON.stringify([sceneId, id]);
export const useNpcMotionStore = create<{
  actors: Record<string, NpcMotionState>;
  setActor: (sceneId: string, id: string, actor: NpcMotionState) => void;
  removeActor: (sceneId: string, id: string) => void;
  reset: () => void;
}>((set, get) => ({
  actors: {},
  setActor: (sceneId, id, actor) => set({ actors: { ...get().actors, [npcMotionKey(sceneId, id)]: actor } }),
  removeActor: (sceneId, id) => {
    const actors = { ...get().actors }; delete actors[npcMotionKey(sceneId, id)]; set({ actors });
  },
  reset: () => set({ actors: {} }),
}));
