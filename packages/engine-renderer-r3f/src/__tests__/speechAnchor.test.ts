import { describe, expect, it } from "vitest";
import { createSpeechAnchor } from "../speech/speechAnchor";

const view = (x: number) => ({ x, y: 0, columns: 100, rows: 100 }), over = () => ({ at: [50, 20] as const, width: 80 });

describe("the text waits for the camera and stays with whoever speaks", () => {
  it("does not come out while the camera is on its way", () => {
    const step = createSpeechAnchor();
    for (let i = 0; i < 10; i++) expect(step("hello", [150, 40], view(i * 10), over, i * 50)!.out).toBe(false);
    expect(step("hello", [150, 40], view(100), over, 800)!.out).toBe(false);
    expect(step("hello", [150, 40], view(100), over, 1100)!.out).toBe(true);
  });
  it("comes out at once if the camera was already there", () => {
    const step = createSpeechAnchor();
    step(null, [50, 40], view(0), over, 0);
    step(null, [50, 40], view(0), over, 400);
    expect(step("hello", [50, 40], view(0), over, 416)!.out).toBe(true);
  });
  it("once out, it goes with its origin and not with the picture", () => {
    const step = createSpeechAnchor();
    step("hello", [60, 40], view(0), over, 0);
    expect(step("hello", [60, 40], view(0), over, 300)).toEqual({ at: [50, 20], width: 80, out: true });
    expect(step("hello", [60, 40], view(30), () => ({ at: [70, 30], width: 40 }), 316)!.at).toEqual([50, 20]);
    expect(step("hello", [75, 40], view(30), over, 332)!.at).toEqual([65, 20]);
  });
  it("does not wait for ever", () => {
    const step = createSpeechAnchor(); let out = false;
    for (let i = 0; i < 60; i++) out = step("hello", [150, 40], view(i * 3), over, i * 50)!.out;
    expect(out).toBe(true);
  });
});
