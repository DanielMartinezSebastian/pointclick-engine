import { beforeEach, describe, expect, it, vi } from "vitest";
import type { GameVec3, PlayerWalkingState } from "@pointclick-engine/engine-core";

const harness = vi.hoisted(() => ({
  frame: undefined as undefined | ((state: unknown, delta: number) => void),
  live: { scene: {}, playerWalkingState: null as PlayerWalkingState | null, playerPosition: [0, -1.35, 0] as GameVec3,
    updateWalkProgress: vi.fn(), setPlayerWalkingState: vi.fn() },
  emit: vi.fn(),
}));
vi.mock("react", () => ({ useRef: (current: unknown) => ({ current }), useEffect: (effect: () => void) => { effect(); } }));
vi.mock("@react-three/fiber", () => ({ useFrame: (frame: typeof harness.frame) => { harness.frame = frame; } }));
vi.mock("../game", () => ({ useEffect: (effect: () => void) => { effect(); }, useFrame: (frame: typeof harness.frame) => { harness.frame = frame; } }));
vi.mock("@pointclick-engine/engine-core", () => ({
  useSceneStore: Object.assign((select: (state: typeof harness.live) => unknown) => select(harness.live), { getState: () => harness.live }),
  getGameRuntime: () => ({ on: () => () => {}, emit: harness.emit }),
}));
import { usePlayerWalkAnimation } from "../hooks/usePlayerWalkAnimation";

const walk: PlayerWalkingState = { pathPoints: [[0, -1.35, 0], [1, -1.35, 0]], targetPosition: [1, -1.35, 0], isActive: true, progress: 0 };
beforeEach(() => { vi.clearAllMocks(); harness.live.playerWalkingState = walk; harness.live.playerPosition = [0, -1.35, 0]; });
describe("paseo durante una carga de texturas", () => {
  it("no completa ni teletransporta el paseo antiguo si el core ya lo canceló", () => {
    const complete = vi.fn();
    usePlayerWalkAnimation(harness.live.playerPosition, walk, undefined, complete);
    // El componente todavía conserva sus props y efectos antiguos, pero el cambio de sala ya ocurrió.
    harness.live.playerWalkingState = null;
    harness.live.playerPosition = [10, -1.35, 30];
    harness.frame!({}, 10);
    expect(complete).not.toHaveBeenCalled();
    expect(harness.live.updateWalkProgress).not.toHaveBeenCalled();
    expect(harness.live.setPlayerWalkingState).not.toHaveBeenCalled();
  });
  it("sigue completando los paseos activos", () => {
    const complete = vi.fn();
    usePlayerWalkAnimation(harness.live.playerPosition, walk, undefined, complete);
    harness.frame!({}, 10);
    expect(complete).toHaveBeenCalledOnce();
    expect(harness.live.updateWalkProgress).toHaveBeenCalledWith(1);
    expect(harness.live.setPlayerWalkingState).toHaveBeenCalledWith(null);
  });
});
