import type { RootState } from "@react-three/fiber";
import { describe, expect, it, vi } from "vitest";
import { paintGame } from "../viewport/GameCanvasControl";

const stateWith = (priorities: number[]) => {
  const render = vi.fn(), own = priorities.map(() => vi.fn()), store = { getState: () => state }, state = { gl: { render }, scene: 1, camera: 2, internal: { priority: priorities.filter((p) => p > 0).length, subscribers: priorities.map((priority, i) => ({ priority, ref: { current: own[i] }, store })) } } as unknown as RootState;
  return { state, render, own };
};
describe("painting out of turn", () => {
  it("paints the scene when nobody else does", () => { const { state, render, own } = stateWith([0, -10]); paintGame(state); expect(render).toHaveBeenCalledWith(1, 2); own.forEach((each) => expect(each).not.toHaveBeenCalled()); });
  it("lets whoever has taken over paint, and only them", () => { const { state, render, own } = stateWith([0, 1]); paintGame(state); expect(render).not.toHaveBeenCalled(); expect(own[0]).not.toHaveBeenCalled(); expect(own[1]).toHaveBeenCalledWith(state, 0); });
});
