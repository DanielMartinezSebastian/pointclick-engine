import { describe, expect, it } from "vitest";

import { isSecondaryNow, touchGestureButton, TOUCH_BUTTONS_DEFAULTS } from "../adapters/touchButtons";
import { pixelWindowLayout, pixelWindowOffset } from "../viewport/pixelWindow";

const tap = { heldMs: 120, movedPx: 2, fingers: 1, latched: false };

describe("touchButtons", () => {
  it("un toque corto es el botón izquierdo", () => {
    expect(touchGestureButton(tap)).toBe(0);
    expect(isSecondaryNow(tap)).toBe(false);
  });
  it("la pulsación larga y el segundo dedo son el derecho", () => {
    expect(isSecondaryNow({ ...tap, heldMs: TOUCH_BUTTONS_DEFAULTS.longPressMs })).toBe(true);
    expect(touchGestureButton({ ...tap, fingers: 2 })).toBe(2);
    expect(touchGestureButton({ ...tap, fingers: 2 }, { ...TOUCH_BUTTONS_DEFAULTS, twoFingerSecondary: false })).toBe(0);
  });
  it("con el derecho fijado, el toque corto es el derecho", () => {
    expect(touchGestureButton({ ...tap, latched: true })).toBe(2);
  });
  it("si el dedo se desplaza no hay clic, aunque sea largo", () => {
    expect(touchGestureButton({ ...tap, movedPx: 40 })).toBeNull();
    expect(isSecondaryNow({ ...tap, movedPx: 40, heldMs: 2000 })).toBe(false);
  });
});

describe("pixelWindow", () => {
  it("zoom 0 encaja el fotograma entero con escala uniforme", () => {
    const l = pixelWindowLayout([320, 200], [390, 600], 0);
    expect(l.scale).toBeCloseTo(390 / 320);
    expect(l.viewWidth).toBe(320);
  });
  it("zoom 1 llena el alto y recorta a los lados, sin pasar del ancho mínimo", () => {
    expect(pixelWindowLayout([320, 200], [390, 600], 1).scale).toBeCloseTo(3);
    const limited = pixelWindowLayout([320, 200], [390, 600], 1, 200);
    expect(limited.viewWidth).toBeCloseTo(200);
    expect(limited.scale).toBeCloseTo(390 / 200);
  });
  it("en apaisado no recorta (la sala ya llena el alto)", () => {
    const l = pixelWindowLayout([320, 200], [800, 360], 1);
    expect(l.viewWidth).toBe(320);
    expect(l.scale).toBeCloseTo(1.8);
  });
  it("la ventana sigue al objetivo y se pega a los bordes", () => {
    expect(pixelWindowOffset(160, 100, 320, 0)).toBe(110);
    expect(pixelWindowOffset(10, 100, 320, 110)).toBe(0);
    expect(pixelWindowOffset(315, 100, 320, 0)).toBe(220);
    // Dentro de la zona muerta no se mueve.
    expect(pixelWindowOffset(170, 100, 320, 110, 20)).toBe(110);
    expect(pixelWindowOffset(190, 100, 320, 110, 20)).toBe(120);
  });
});
