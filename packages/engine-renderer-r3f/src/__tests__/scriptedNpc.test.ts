import { beforeEach, expect, it, vi } from "vitest";
import type { GameSceneNpc, GameVec3 } from "@pointclick-engine/engine-core";
const h = vi.hoisted(() => ({
  frame: undefined as undefined | ((state: unknown, dt: number) => void),
  walks: {} as Record<string, { position: GameVec3; seq: number; done: boolean }>,
  state: { sceneId: "s", playerPosition: [100, 0, 100], scene: { ground: { y: 0 }, walls: [], interactions: [] }, setNpcPosition: vi.fn() },
  arrive: vi.fn(), plan: vi.fn(),
}));
vi.mock("react", () => ({ useRef: (current: unknown) => ({ current }), useEffect: (effect: () => void) => { effect(); }, useState: (value: unknown) => [value, vi.fn()] }));
vi.mock("@react-three/fiber", () => ({ useFrame: (frame: typeof h.frame) => { h.frame = frame; } }));
vi.mock("@pointclick-engine/engine-core", () => ({
  getConditionContext: () => ({}), getDialogState: () => ({ visible: false }),
  getSceneAnimationState: () => ({ walks: h.walks, arrive: h.arrive }),
  useSceneStore: Object.assign((select: (state: typeof h.state) => unknown) => select(h.state), { getState: () => h.state }),
}));
vi.mock("../sprite/npcPath", () => ({ planNpcPath: h.plan }));
import { useNpcFollow } from "../sprite/useNpcFollow";
const npc: GameSceneNpc = { id: "guard", name: "guard.name", characterId: "guard", position: [0, 0, 0], moveSpeed: 2 };
beforeEach(() => {
  vi.clearAllMocks(); h.walks = {};
  h.plan.mockImplementation((_scene, _context, _from, target) => [target]);
  h.arrive.mockImplementation((id, seq) => { if (h.walks[id]?.seq === seq) h.walks[id]!.done = true; });
});
it("un NPC sin follow permanece quieto hasta recibir una orden; no busca al jugador", () => {
  const set = vi.fn();
  useNpcFollow(npc, { current: { position: { set } } } as never);
  h.frame!({}, 1);
  expect(set).toHaveBeenLastCalledWith(0, 0, 0);
  expect(h.plan).not.toHaveBeenCalled();
});
it("camina por guion, notifica llegada y queda allí sin convertirse en acompañante", () => {
  const set = vi.fn();
  useNpcFollow(npc, { current: { position: { set } } } as never);
  h.walks.guard = { position: [10, 0, 0], seq: 1, done: false };
  h.frame!({}, 1);
  expect(set).toHaveBeenLastCalledWith(0.2, 0, 0);
  for (let i = 0; i < 100; i++) h.frame!({}, 0.1);
  expect(h.arrive).toHaveBeenCalledWith("guard", 1);
  h.frame!({}, 1);
  expect(set.mock.lastCall![0]).toBeCloseTo(10);
  expect(set.mock.lastCall!.slice(1)).toEqual([0, 0]);
});
